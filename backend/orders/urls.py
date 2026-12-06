from django.urls import path

from .views import (
    SupplierOrderApprovalView,
    TraderAllocationListView,
    TraderAllocationDetailView,
)

urlpatterns = [
    path(
        'orders/<int:pk>/approve/',
        SupplierOrderApprovalView.as_view(),
        name='supplier-order-approval'
    ),

    path(
        'my-allocations/',
        TraderAllocationListView.as_view(),
        name='trader-allocation-list'
    ),

    path(
        'my-allocations/<int:pk>/',
        TraderAllocationDetailView.as_view(),
        name='trader-allocation-detail'
    ),
]