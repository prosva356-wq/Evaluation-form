from django.urls import path
from .views import (
    EvaluationCycleListCreateView,
    EvaluationCycleDetailView,
    CycleGenerateAssignmentsView,
    CycleCalculateResultsView,
    CyclePublishResultsView,
    CycleCloseView,
    CycleScopeDetailView,
    CycleAssignmentCreateView,
    AcademicPeriodListView,
    EvaluationTypeListView,
)

urlpatterns = [
    path('cycles/', EvaluationCycleListCreateView.as_view(), name='cycle-list-create'),
    path('cycles/<int:pk>/', EvaluationCycleDetailView.as_view(), name='cycle-detail'),
    path('cycles/<int:pk>/generate-assignments/', CycleGenerateAssignmentsView.as_view(), name='cycle-generate-assignments'),
    path('cycles/<int:pk>/calculate-results/', CycleCalculateResultsView.as_view(), name='cycle-calculate-results'),
    path('cycles/<int:pk>/publish-results/', CyclePublishResultsView.as_view(), name='cycle-publish-results'),
    path('cycles/<int:pk>/close/', CycleCloseView.as_view(), name='cycle-close'),
    path('cycles/<int:cycle_pk>/scopes/<int:scope_pk>/', CycleScopeDetailView.as_view(), name='cycle-scope-detail'),
    path('cycles/<int:pk>/assignments/', CycleAssignmentCreateView.as_view(), name='cycle-create-assignment'),
    path('academic-periods/', AcademicPeriodListView.as_view(), name='academic-period-list'),
    path('evaluation-types/', EvaluationTypeListView.as_view(), name='evaluation-type-list'),
]
