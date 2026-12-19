from datetime import date
from unittest.mock import patch

from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from rest_framework.exceptions import ValidationError
from apps.accounts.models import User, Role, UserRole
from apps.audit.models import AuditLog
from apps.cycles.models import EvaluationType, AcademicPeriod, EvaluationCycle, CycleScope
from apps.cycles.serializers import CreateEvaluationCycleSerializer

class EvaluationCycleAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.filter(is_superuser=True).first()
        if not self.admin:
            self.admin = User.objects.create_superuser(
                username='admin_cycles_tester',
                email='admin_cycles_tester@example.com',
                password='Password123!'
            )

        self.regular_user = User.objects.filter(is_superuser=False, is_staff=False).first()
        if not self.regular_user:
            self.regular_user = User.objects.create_user(
                username='regular_cycles_user',
                email='regular_cycles_user@example.com',
                password='Password123!'
            )

        self.eval_type = EvaluationType.objects.first()
        self.period = AcademicPeriod.objects.first()

    def test_list_cycles(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.get('/api/v1/cycles/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIsInstance(res.data, list)

    def test_list_evaluation_types_flat(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.get('/api/v1/evaluation-types/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        # Should be a flat array, not a paginated object
        self.assertIsInstance(res.data, list)
        self.assertGreater(len(res.data), 0)

    def test_list_academic_periods_flat(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.get('/api/v1/academic-periods/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIsInstance(res.data, list)

    def test_create_evaluation_cycle_full(self):
        self.client.force_authenticate(user=self.admin)
        payload = {
            'code': 'TEST-CYCLE-FULL-01',
            'name': 'Staff Annual Review 2026-2027',
            'description': 'Full cycle creation test',
            'evaluation_type_id': self.eval_type.id if self.eval_type else 1,
            'period_id': self.period.id if self.period else None,
            'start_date': '2026-09-01',
            'end_date': '2027-06-30',
            'self_review_deadline': '2026-11-15',
            'evaluator_deadline': '2026-12-01',
            'calibration_deadline': '2026-12-15',
            'result_release_date': '2027-01-05',
            'status': 'DRAFT',
            'is_anonymous': False
        }
        res = self.client.post('/api/v1/cycles/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        cycle_id = res.data['id']
        self.assertEqual(res.data['code'], 'TEST-CYCLE-FULL-01')

        # Retrieve detail
        detail_res = self.client.get(f'/api/v1/cycles/{cycle_id}/')
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data['name'], 'Staff Annual Review 2026-2027')

        # Clean up
        EvaluationCycle.objects.filter(pk=cycle_id).delete()

    def test_create_evaluation_cycle_minimal_with_empty_strings(self):
        self.client.force_authenticate(user=self.admin)
        payload = {
            'code': 'TEST-CYCLE-MIN-02',
            'name': 'Minimal Cycle Test',
            'description': '',
            'evaluation_type_id': self.eval_type.id if self.eval_type else 1,
            'period_id': '',
            'start_date': '2026-09-01',
            'end_date': '2027-06-30',
            'self_review_deadline': '',
            'evaluator_deadline': '',
            'calibration_deadline': '',
            'result_release_date': '',
            'status': 'DRAFT',
            'is_anonymous': False
        }
        res = self.client.post('/api/v1/cycles/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        cycle_id = res.data['id']

        # Clean up
        EvaluationCycle.objects.filter(pk=cycle_id).delete()

    def test_update_and_delete_cycle(self):
        self.client.force_authenticate(user=self.admin)
        # Create
        res = self.client.post('/api/v1/cycles/', {
            'code': 'TEST-CYCLE-UPD-03',
            'name': 'Initial Cycle Name',
            'evaluation_type_id': self.eval_type.id if self.eval_type else 1,
            'start_date': '2026-09-01',
            'end_date': '2027-06-30',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        cycle_id = res.data['id']

        # Update
        upd_res = self.client.put(f'/api/v1/cycles/{cycle_id}/', {
            'name': 'Updated Cycle Name'
        }, format='json')
        self.assertEqual(upd_res.status_code, status.HTTP_200_OK)
        self.assertEqual(upd_res.data['name'], 'Updated Cycle Name')

        # Delete
        del_res = self.client.delete(f'/api/v1/cycles/{cycle_id}/')
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)

    def test_delete_cycle_with_assignments_is_rejected(self):
        self.client.force_authenticate(user=self.admin)
        cycle_res = self.client.post('/api/v1/cycles/', {
            'code': 'TEST-CYCLE-DELETE-BLOCKED',
            'name': 'Cycle with assignments',
            'evaluation_type_id': self.eval_type.id if self.eval_type else 1,
            'start_date': '2026-09-01',
            'end_date': '2027-06-30',
            'status': 'OPEN',
        }, format='json')
        self.assertEqual(cycle_res.status_code, status.HTTP_201_CREATED)
        cycle_id = cycle_res.data['id']

        scenarios = (
            (1, 0, 0, 'Cannot delete: cycle has assignments or results. Archive instead.'),
            (0, 1, 0, 'Cannot delete: cycle has assignments or results. Archive instead.'),
            (0, 0, 1, 'Cannot delete: cycle has submitted evaluations. Archive instead.'),
        )
        for assignment_count, result_count, submission_count, detail in scenarios:
            with patch('apps.cycles.views.EvaluationAssignment.objects.filter') as assignments, \
                 patch('apps.cycles.views.EvaluationResult.objects.filter') as results, \
                 patch('apps.cycles.views.Evaluation.objects.filter') as evaluations:
                assignments.return_value.count.return_value = assignment_count
                results.return_value.count.return_value = result_count
                evaluations.return_value.count.return_value = submission_count
                response = self.client.delete(f'/api/v1/cycles/{cycle_id}/')

            self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
            self.assertEqual(response.data['detail'], detail)
        self.assertTrue(EvaluationCycle.objects.filter(pk=cycle_id).exists())

    def test_delete_cycle_requires_draft_or_open_status(self):
        self.client.force_authenticate(user=self.admin)
        cycle_res = self.client.post('/api/v1/cycles/', {
            'code': 'TEST-CYCLE-DELETE-PUBLISHED',
            'name': 'Published cycle',
            'evaluation_type_id': self.eval_type.id if self.eval_type else 1,
            'start_date': '2026-09-01',
            'end_date': '2027-06-30',
            'status': 'PUBLISHED',
        }, format='json')
        self.assertEqual(cycle_res.status_code, status.HTTP_201_CREATED)
        cycle_id = cycle_res.data['id']

        response = self.client.delete(f'/api/v1/cycles/{cycle_id}/')

        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(EvaluationCycle.objects.filter(pk=cycle_id).exists())

    def test_close_archives_cycle_without_deleting_it(self):
        self.client.force_authenticate(user=self.admin)
        cycle_res = self.client.post('/api/v1/cycles/', {
            'code': 'TEST-CYCLE-ARCHIVED',
            'name': 'Cycle to archive',
            'evaluation_type_id': self.eval_type.id if self.eval_type else 1,
            'start_date': '2026-09-01',
            'end_date': '2027-06-30',
            'status': 'OPEN',
        }, format='json')
        self.assertEqual(cycle_res.status_code, status.HTTP_201_CREATED)
        cycle_id = cycle_res.data['id']

        response = self.client.post(f'/api/v1/cycles/{cycle_id}/close/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['cycle_status'], 'CLOSED')
        self.assertTrue(EvaluationCycle.objects.filter(pk=cycle_id, status='CLOSED').exists())

    def test_cycle_scope_removal_is_blocked_for_assigned_users(self):
        self.client.force_authenticate(user=self.admin)
        cycle = EvaluationCycle.objects.create(
            code='TEST-CYCLE-SCOPE-BLOCKED',
            name='Scoped cycle',
            evaluation_type=self.eval_type,
            start_date=date(2026, 9, 1),
            end_date=date(2027, 6, 30),
            status='OPEN',
            created_by=self.admin,
        )
        scope = CycleScope.objects.create(cycle=cycle, include_sub_units=True)

        for assignment_exists, submission_exists, result_exists in (
            (True, False, False),
            (False, True, False),
            (False, False, True),
        ):
            with patch('apps.cycles.views._scope_user_ids', return_value=[self.regular_user.id]), \
                 patch('apps.cycles.views.EvaluationAssignment.objects.filter') as assignments, \
                 patch('apps.cycles.views.Evaluation.objects.filter') as evaluations, \
                 patch('apps.cycles.views.EvaluationResult.objects.filter') as results:
                assignments.return_value.filter.return_value.exists.return_value = assignment_exists
                evaluations.return_value.filter.return_value.exists.return_value = submission_exists
                results.return_value.exists.return_value = result_exists
                response = self.client.delete(
                    f'/api/v1/cycles/{cycle.id}/scopes/{scope.id}/'
                )

            self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(CycleScope.objects.filter(pk=scope.id).exists())
        self.assertFalse(AuditLog.objects.filter(
            action='DELETE_CYCLE_SCOPE',
            entity_id=scope.id,
        ).exists())

    def test_cycle_scope_removal_is_audited_when_unassigned(self):
        self.client.force_authenticate(user=self.admin)
        cycle = EvaluationCycle.objects.create(
            code='TEST-CYCLE-SCOPE-REMOVED',
            name='Empty scoped cycle',
            evaluation_type=self.eval_type,
            start_date=date(2026, 9, 1),
            end_date=date(2027, 6, 30),
            status='DRAFT',
            created_by=self.admin,
        )
        scope = CycleScope.objects.create(cycle=cycle, include_sub_units=True)

        with patch('apps.cycles.views._scope_user_ids', return_value=[]), \
             patch('apps.cycles.views.EvaluationAssignment.objects.filter') as assignments, \
             patch('apps.cycles.views.Evaluation.objects.filter') as evaluations, \
             patch('apps.cycles.views.EvaluationResult.objects.filter') as results:
            assignments.return_value.filter.return_value.exists.return_value = False
            evaluations.return_value.filter.return_value.exists.return_value = False
            results.return_value.exists.return_value = False
            response = self.client.delete(
                f'/api/v1/cycles/{cycle.id}/scopes/{scope.id}/'
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(CycleScope.objects.filter(pk=scope.id).exists())
        self.assertTrue(AuditLog.objects.filter(
            action='DELETE_CYCLE_SCOPE',
            entity_id=scope.id,
        ).exists())

    def test_cycle_date_validation_rejects_late_evaluator_deadline(self):
        cycle = EvaluationCycle(
            start_date=date(2026, 1, 1),
            end_date=date(2026, 1, 7),
        )
        serializer = CreateEvaluationCycleSerializer(instance=cycle)

        with self.assertRaises(ValidationError) as error:
            serializer.validate({'evaluator_deadline': date(2026, 12, 1)})

        self.assertIn('evaluator_deadline', error.exception.detail)

    def test_cycle_date_validation_rejects_end_before_start(self):
        cycle = EvaluationCycle(
            start_date=date(2026, 9, 1),
            end_date=date(2027, 6, 30),
        )
        serializer = CreateEvaluationCycleSerializer(instance=cycle)

        with self.assertRaises(ValidationError) as error:
            serializer.validate({'end_date': date(2026, 8, 31)})

        self.assertIn('end_date', error.exception.detail)

    def test_cycle_date_validation_requires_ordered_deadlines(self):
        cycle = EvaluationCycle(
            start_date=date(2026, 9, 1),
            end_date=date(2027, 6, 30),
        )
        serializer = CreateEvaluationCycleSerializer(instance=cycle)
        validated = serializer.validate({
            'self_review_deadline': date(2026, 11, 15),
            'evaluator_deadline': date(2026, 12, 1),
            'calibration_deadline': date(2026, 12, 15),
            'result_release_date': date(2027, 1, 5),
        })
        self.assertEqual(validated['result_release_date'], date(2027, 1, 5))

        with self.assertRaises(ValidationError) as error:
            serializer.validate({
                'evaluator_deadline': date(2026, 12, 1),
                'calibration_deadline': date(2026, 11, 30),
            })
        self.assertIn('calibration_deadline', error.exception.detail)

        with self.assertRaises(ValidationError) as error:
            serializer.validate({
                'evaluator_deadline': date(2026, 12, 1),
                'result_release_date': date(2026, 11, 30),
            })
        self.assertIn('result_release_date', error.exception.detail)

    def test_regular_user_cannot_delete_cycles_or_scopes(self):
        self.client.force_authenticate(user=self.regular_user)

        cycle_response = self.client.delete('/api/v1/cycles/999999999/')
        scope_response = self.client.delete('/api/v1/cycles/999999999/scopes/999999999/')

        self.assertEqual(cycle_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(scope_response.status_code, status.HTTP_403_FORBIDDEN)

    def test_manager_cannot_delete_cycles_or_scopes(self):
        manager = User.objects.create_user(
            username='manager_cycles_delete_tester',
            email='manager_cycles_delete_tester@example.com',
            password='Password123!',
        )
        manager_role, _ = Role.objects.get_or_create(
            code='MANAGER',
            defaults={'name': 'Manager'},
        )
        UserRole.objects.create(user=manager, role=manager_role)
        self.client.force_authenticate(user=manager)

        cycle_response = self.client.delete('/api/v1/cycles/999999999/')
        scope_response = self.client.delete('/api/v1/cycles/999999999/scopes/999999999/')

        self.assertEqual(cycle_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(scope_response.status_code, status.HTTP_403_FORBIDDEN)

    def test_permission_denied_for_regular_user(self):
        self.client.force_authenticate(user=self.regular_user)
        res = self.client.post('/api/v1/cycles/', {
            'code': 'HACK-CYCLE',
            'name': 'Unauthorized Cycle'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
