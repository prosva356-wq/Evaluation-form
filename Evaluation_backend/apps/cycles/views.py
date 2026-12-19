from django.db.models import Count, Q
from django.utils import timezone
from django.db import transaction
from rest_framework import generics, serializers, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import NotFound, PermissionDenied
from drf_spectacular.utils import extend_schema

from .models import (
    AcademicPeriod,
    EvaluationType,
    EvaluationCycle,
    CycleScope,
    CycleForm,
    CycleStatus
)
from .serializers import (
    AcademicPeriodSerializer,
    EvaluationTypeSerializer,
    EvaluationCycleSerializer,
    CreateEvaluationCycleSerializer
)
from apps.evaluations.services.oracle_procs import OracleEvaluationProcs
from apps.evaluations.models import Evaluation, EvaluationAssignment, EvaluationStatus
from apps.results.models import EvaluationResult
from apps.accounts.models import User
from apps.organization.models import OrgUnit, UserOrgMembership
from apps.audit.models import AuditLog

def is_admin(user):
    from apps.common.permissions import is_university_admin
    return is_university_admin(user)

def _set_cycle_counts(cycle):
    cycle._assignments_count = EvaluationAssignment.objects.filter(cycle_id=cycle.id).count()
    cycle._results_count = EvaluationResult.objects.filter(cycle_id=cycle.id).count()
    cycle._submissions_count = Evaluation.objects.filter(
        assignment__cycle_id=cycle.id,
        status__in=[EvaluationStatus.SUBMITTED, EvaluationStatus.ACKNOWLEDGED],
    ).count()

def _scope_user_ids(scope):
    if scope.org_unit_id is None and scope.position_id is None:
        return User.objects.values_list('id', flat=True)

    memberships = UserOrgMembership.objects.all()
    if scope.org_unit_id is not None:
        unit_ids = {scope.org_unit_id}
        if scope.include_sub_units:
            children_by_parent = {}
            for unit_id, parent_id in OrgUnit.objects.values_list('id', 'parent_id'):
                if parent_id is not None:
                    children_by_parent.setdefault(parent_id, []).append(unit_id)

            pending = [scope.org_unit_id]
            while pending:
                parent_id = pending.pop()
                for child_id in children_by_parent.get(parent_id, []):
                    if child_id not in unit_ids:
                        unit_ids.add(child_id)
                        pending.append(child_id)

        memberships = memberships.filter(org_unit_id__in=unit_ids)

    if scope.position_id is not None:
        memberships = memberships.filter(position_id=scope.position_id)

    return memberships.values_list('user_id', flat=True).distinct()

def _write_audit_log(request, action, entity_type, entity_id, old_values, new_values):
    AuditLog.objects.create(
        actor=request.user,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        ip_address=request.META.get('REMOTE_ADDR'),
        user_agent=request.META.get('HTTP_USER_AGENT', '')[:500] or None,
        old_values=old_values,
        new_values=new_values,
        created_at=timezone.now(),
    )

class EvaluationCycleListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: EvaluationCycleSerializer(many=True)})
    def get(self, request):
        qs = EvaluationCycle.objects.select_related('evaluation_type', 'period', 'created_by').prefetch_related(
            'scopes__org_unit',
            'scopes__position',
            'cycle_forms__form'
        ).order_by('-created_at', '-id')

        status_param = request.query_params.get('status')
        if status_param and status_param != 'ALL':
            qs = qs.filter(status=status_param)

        cycles = list(qs)
        # Bounded batch counts to avoid N+1
        asg_counts = dict(EvaluationAssignment.objects.values('cycle_id').annotate(c=Count('id')).values_list('cycle_id', 'c'))
        res_counts = dict(EvaluationResult.objects.values('cycle_id').annotate(c=Count('id')).values_list('cycle_id', 'c'))
        submission_counts = dict(
            Evaluation.objects.filter(
                status__in=[EvaluationStatus.SUBMITTED, EvaluationStatus.ACKNOWLEDGED]
            ).values('assignment__cycle_id').annotate(c=Count('id')).values_list('assignment__cycle_id', 'c')
        )

        for c in cycles:
            c._assignments_count = asg_counts.get(c.id, 0)
            c._results_count = res_counts.get(c.id, 0)
            c._submissions_count = submission_counts.get(c.id, 0)

        serializer = EvaluationCycleSerializer(cycles, many=True)
        return Response(serializer.data)

    @extend_schema(request=CreateEvaluationCycleSerializer, responses={201: EvaluationCycleSerializer})
    def post(self, request):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can create evaluation cycles")

        serializer = CreateEvaluationCycleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cycle = serializer.save(created_by=request.user)

        full_cycle = EvaluationCycle.objects.select_related(
            'evaluation_type', 'period', 'created_by'
        ).prefetch_related('cycle_forms__form').get(pk=cycle.id)
        _set_cycle_counts(full_cycle)
        return Response(EvaluationCycleSerializer(full_cycle).data, status=status.HTTP_201_CREATED)

class EvaluationCycleDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: EvaluationCycleSerializer})
    def get(self, request, pk):
        try:
            cycle = EvaluationCycle.objects.select_related('evaluation_type', 'period', 'created_by').prefetch_related(
                'scopes__org_unit',
                'scopes__position',
                'cycle_forms__form'
            ).get(pk=pk)
        except EvaluationCycle.DoesNotExist:
            raise NotFound("Evaluation cycle not found")

        _set_cycle_counts(cycle)
        return Response(EvaluationCycleSerializer(cycle).data)

    def put(self, request, pk):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can update evaluation cycles")
        try:
            cycle = EvaluationCycle.objects.get(pk=pk)
        except EvaluationCycle.DoesNotExist:
            raise NotFound("Evaluation cycle not found")

        serializer = CreateEvaluationCycleSerializer(cycle, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        full_cycle = EvaluationCycle.objects.select_related(
            'evaluation_type', 'period', 'created_by'
        ).prefetch_related('cycle_forms__form').get(pk=cycle.id)
        _set_cycle_counts(full_cycle)
        return Response(EvaluationCycleSerializer(full_cycle).data)

    def delete(self, request, pk):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can delete evaluation cycles")

        with transaction.atomic():
            try:
                cycle = EvaluationCycle.objects.select_for_update().get(pk=pk)
            except EvaluationCycle.DoesNotExist:
                raise NotFound("Evaluation cycle not found")

            assignments_count = EvaluationAssignment.objects.filter(cycle_id=cycle.id).count()
            results_count = EvaluationResult.objects.filter(cycle_id=cycle.id).count()
            submissions_count = Evaluation.objects.filter(
                assignment__cycle_id=cycle.id,
                status__in=[EvaluationStatus.SUBMITTED, EvaluationStatus.ACKNOWLEDGED],
            ).count()

            if assignments_count or results_count:
                return Response(
                    {
                        "detail": "Cannot delete: cycle has assignments or results. Archive instead.",
                        "assignments_count": assignments_count,
                        "results_count": results_count,
                        "submissions_count": submissions_count,
                    },
                    status=status.HTTP_409_CONFLICT,
                )
            if submissions_count:
                return Response(
                    {"detail": "Cannot delete: cycle has submitted evaluations. Archive instead."},
                    status=status.HTTP_409_CONFLICT,
                )
            if cycle.status not in (CycleStatus.DRAFT, CycleStatus.OPEN):
                return Response(
                    {"detail": "Only DRAFT or OPEN cycles without data can be deleted. Archive instead."},
                    status=status.HTTP_409_CONFLICT,
                )

            old_values = {
                "code": cycle.code,
                "name": cycle.name,
                "status": cycle.status,
                "scope_ids": list(CycleScope.objects.filter(cycle_id=cycle.id).values_list('id', flat=True)),
                "cycle_form_ids": list(CycleForm.objects.filter(cycle_id=cycle.id).values_list('id', flat=True)),
            }
            CycleScope.objects.filter(cycle_id=cycle.id).delete()
            CycleForm.objects.filter(cycle_id=cycle.id).delete()
            cycle.delete()
            _write_audit_log(
                request,
                "DELETE_EVALUATION_CYCLE",
                "EVALUATION_CYCLE",
                pk,
                old_values,
                {"deleted": True},
            )

        return Response({"success": True, "message": "Evaluation cycle deleted successfully"})

class CycleGenerateAssignmentsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can generate assignments")

        try:
            cycle = EvaluationCycle.objects.get(pk=pk)
        except EvaluationCycle.DoesNotExist:
            raise NotFound("Cycle not found")

        # Invoke Oracle PL/SQL function
        created_count = OracleEvaluationProcs.generate_assignments(cycle.id)

        # Update cycle status to OPEN if currently DRAFT
        if cycle.status == CycleStatus.DRAFT:
            cycle.status = CycleStatus.OPEN
            cycle.updated_at = timezone.now()
            cycle.save(update_fields=['status', 'updated_at'])

        return Response({
            "success": True,
            "message": f"Successfully generated {created_count} evaluation assignments via Oracle PKG_EVALUATION.",
            "assignments_generated": created_count,
            "cycle_status": cycle.status
        })

class CycleCalculateResultsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can calculate results")

        try:
            cycle = EvaluationCycle.objects.get(pk=pk)
        except EvaluationCycle.DoesNotExist:
            raise NotFound("Cycle not found")

        # Invoke Oracle PL/SQL procedure
        OracleEvaluationProcs.calculate_results(cycle.id)

        # Refresh results count
        res_count = EvaluationResult.objects.filter(cycle_id=cycle.id).count()

        return Response({
            "success": True,
            "message": f"Scoring engine calculated results for cycle {cycle.name} via PKG_EVALUATION.",
            "results_count": res_count,
            "cycle_status": cycle.status
        })

class CyclePublishResultsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can publish results")

        try:
            cycle = EvaluationCycle.objects.get(pk=pk)
        except EvaluationCycle.DoesNotExist:
            raise NotFound("Cycle not found")

        # Invoke Oracle PL/SQL procedure
        OracleEvaluationProcs.publish_results(cycle.id)

        cycle.refresh_from_db()
        return Response({
            "success": True,
            "message": f"Results for cycle {cycle.name} have been published successfully.",
            "cycle_status": cycle.status
        })

class CycleCloseView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can close evaluation cycles")

        with transaction.atomic():
            try:
                cycle = EvaluationCycle.objects.select_for_update().get(pk=pk)
            except EvaluationCycle.DoesNotExist:
                raise NotFound("Cycle not found")

            old_status = cycle.status
            cycle.status = CycleStatus.CLOSED
            cycle.updated_at = timezone.now()
            cycle.save(update_fields=['status', 'updated_at'])
            if old_status != CycleStatus.CLOSED:
                _write_audit_log(
                    request,
                    "ARCHIVE_EVALUATION_CYCLE",
                    "EVALUATION_CYCLE",
                    cycle.id,
                    {"status": old_status},
                    {"status": CycleStatus.CLOSED},
                )

        return Response({
            "success": True,
            "message": f"Cycle {cycle.name} has been closed/archived successfully.",
            "cycle_status": cycle.status
        })

class CycleScopeDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, cycle_pk, scope_pk):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can remove cycle scopes")

        with transaction.atomic():
            try:
                cycle = EvaluationCycle.objects.select_for_update().get(pk=cycle_pk)
            except EvaluationCycle.DoesNotExist:
                raise NotFound("Evaluation cycle not found")

            try:
                scope = CycleScope.objects.select_for_update().select_related(
                    'org_unit', 'position'
                ).get(pk=scope_pk, cycle_id=cycle.id)
            except CycleScope.DoesNotExist:
                raise NotFound("Cycle scope not found")

            affected_user_ids = _scope_user_ids(scope)
            affected_assignments = EvaluationAssignment.objects.filter(cycle_id=cycle.id).filter(
                Q(evaluatee_id__in=affected_user_ids) | Q(evaluator_id__in=affected_user_ids)
            )
            has_submissions = Evaluation.objects.filter(
                assignment__cycle_id=cycle.id,
                status__in=[EvaluationStatus.SUBMITTED, EvaluationStatus.ACKNOWLEDGED],
            ).filter(
                Q(assignment__evaluatee_id__in=affected_user_ids)
                | Q(assignment__evaluator_id__in=affected_user_ids)
            ).exists()
            has_results = EvaluationResult.objects.filter(
                cycle_id=cycle.id,
                evaluatee_id__in=affected_user_ids,
            ).exists()

            if affected_assignments.exists() or has_submissions or has_results:
                return Response(
                    {"detail": "Cannot remove scope: affected users have assignments, submissions, or results."},
                    status=status.HTTP_409_CONFLICT,
                )

            old_values = {
                "cycle_id": cycle.id,
                "org_unit_id": scope.org_unit_id,
                "org_unit_name": scope.org_unit.name if scope.org_unit else None,
                "position_id": scope.position_id,
                "position_title": scope.position.title if scope.position else None,
                "include_sub_units": scope.include_sub_units,
            }
            scope_id = scope.id
            scope.delete()
            _write_audit_log(
                request,
                "DELETE_CYCLE_SCOPE",
                "CYCLE_SCOPE",
                scope_id,
                old_values,
                {"removed": True},
            )

        return Response({"success": True, "message": "Cycle scope removed successfully."})

class CycleAssignmentCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin(request.user):
            raise PermissionDenied("Only administrators can create cycle assignments")

        try:
            cycle = EvaluationCycle.objects.get(pk=pk)
        except EvaluationCycle.DoesNotExist:
            raise NotFound("Cycle not found")

        evaluator_id = request.data.get('evaluator_id')
        evaluatee_id = request.data.get('evaluatee_id')
        relationship_type = request.data.get('relationship_type') or 'PEER'
        form_id = request.data.get('form_id')

        bound_forms = CycleForm.objects.filter(cycle=cycle).select_related('form')
        if form_id:
            bound = bound_forms.filter(form_id=form_id).first()
        else:
            bound = bound_forms.first()
        if not bound:
            raise serializers.ValidationError({"form_id": "This cycle has no attached form."})

        try:
            evaluator = User.objects.get(pk=evaluator_id)
            evaluatee = User.objects.get(pk=evaluatee_id)
        except (User.DoesNotExist, TypeError, ValueError):
            raise NotFound("Evaluator or evaluatee not found")

        due_date = cycle.evaluator_deadline or cycle.end_date
        with transaction.atomic():
            assignment, created = EvaluationAssignment.objects.get_or_create(
                cycle=cycle,
                form=bound.form,
                evaluator=evaluator,
                evaluatee=evaluatee,
                relationship_type=relationship_type,
                defaults={
                    'assigned_by': request.user,
                    'assignment_source': 'MANUAL',
                    'due_date': due_date,
                },
            )
            if not hasattr(assignment, 'evaluation'):
                Evaluation.objects.create(
                    assignment=assignment,
                    status=EvaluationStatus.DRAFT,
                )

        return Response({
            "success": True,
            "created": created,
            "assignment_id": assignment.id,
            "assignments_count": EvaluationAssignment.objects.filter(cycle=cycle).count(),
        }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

class AcademicPeriodListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    queryset = AcademicPeriod.objects.all().order_by('-start_date')
    serializer_class = AcademicPeriodSerializer
    pagination_class = None

class EvaluationTypeListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    queryset = EvaluationType.objects.all().order_by('name')
    serializer_class = EvaluationTypeSerializer
    pagination_class = None
