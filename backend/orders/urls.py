
from django.urls import path

from .views import SupplierOrderApprovalView


urlpatterns = [
    path(
        'orders/<int:pk>/approve/',
        SupplierOrderApprovalView.as_view(),
        name='supplier-order-approval'
    ),
]
