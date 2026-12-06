
from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import Order


class SupplierOrderApprovalView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        # Only supplier accounts can approve orders.
        if request.user.role != 'SUPPLIER':
            raise PermissionDenied(
                'Only suppliers can approve orders.'
            )

        # Lock the order while processing approval.
        order = get_object_or_404(
            Order.objects.select_for_update().select_related(
                'supplier'
            ),
            pk=pk
        )

        # Verify that this supplier owns the order.
        if order.supplier.user_id != request.user.id:
            raise PermissionDenied(
                'You are not authorized to approve this order.'
            )

        # Only pending orders can be approved.
        if order.status != Order.Status.PENDING:
            raise ValidationError(
                'Only pending orders can be approved.'
            )

        notes = request.data.get('notes', '')

        if not isinstance(notes, str):
            raise ValidationError({
                'notes': 'Supplier notes must be text.'
            })

        # Use the existing model approval method.
        order.approve(notes=notes)

        return Response(
            {
                'message': 'Order approved successfully.',
                'order_id': order.id,
                'group_id': order.purchasing_group_id,
                'supplier': order.supplier.business_name,
                'status': order.status,
                'supplier_approved_at': (
                    order.supplier_approved_at.isoformat()
                ),
                'supplier_notes': order.supplier_notes,
                'total_amount': str(order.total_amount),
            },
            status=status.HTTP_200_OK
        )
from django.shortcuts import render

# Create your views here.
