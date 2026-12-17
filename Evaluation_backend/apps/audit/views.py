from django.utils import timezone
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied, NotFound
from drf_spectacular.utils import extend_schema

from .models import SystemSetting, AuditLog
from .serializers import SystemSettingSerializer, AuditLogSerializer
from apps.common.permissions import is_university_admin

class SystemSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        settings = SystemSetting.objects.select_related('updated_by').all().order_by('setting_key')
        return Response(SystemSettingSerializer(settings, many=True).data)

    def patch(self, request):
        if not is_university_admin(request.user):
            raise PermissionDenied("Only administrators can modify system settings")

        key = request.data.get('setting_key')
        new_val = request.data.get('setting_value')

        try:
            setting = SystemSetting.objects.get(setting_key=key)
        except SystemSetting.DoesNotExist:
            raise NotFound(f"Setting {key} not found")

        now = timezone.now()
        old_val = setting.setting_value
        setting.setting_value = str(new_val)
        setting.updated_by = request.user
        setting.updated_at = now
        setting.save()

        # Log audit entry
        AuditLog.objects.create(
            actor=request.user,
            action="UPDATE_SETTING",
            entity_type="SYSTEM_SETTING",
            entity_id=setting.id,
            ip_address=request.META.get('REMOTE_ADDR'),
            old_values={"setting_key": key, "value": old_val},
            new_values={"setting_key": key, "value": str(new_val)},
            created_at=now
        )

        return Response(SystemSettingSerializer(setting).data)

class AuditLogsListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_university_admin(request.user):
            raise PermissionDenied("Only administrators can view audit logs")

        logs = AuditLog.objects.select_related('actor').all()[:100]
        return Response(AuditLogSerializer(logs, many=True).data)
