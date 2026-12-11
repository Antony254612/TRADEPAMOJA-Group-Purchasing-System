
from django.urls import path

from .views import (
    SupplierOrderApprovalView,
    SupplierIncomingOrdersView,
    SupplierOrderExpenseListView,
    SupplierOrderExpenseDetailView,
    TraderAllocationListView,
    TraderAllocationDetailView,
)

urlpatterns = [
    path(
        'orders/<int:pk>/expenses/',
        SupplierOrderExpenseListView.as_view(),
        name='supplier-order-expenses'
    ),

    path(
        'orders/<int:pk>/expenses/<int:expense_id>/',
        SupplierOrderExpenseDetailView.as_view(),
        name='supplier-order-expense-detail'
    ),

    path(
        'orders/<int:pk>/approve/',
        SupplierOrderApprovalView.as_view(),
        name='supplier-order-approval'
    ),

    path(
        'supplier-orders/',
        SupplierIncomingOrdersView.as_view(),
        name='supplier-incoming-orders'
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
