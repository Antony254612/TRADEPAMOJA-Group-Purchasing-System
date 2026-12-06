
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import Order, OrderAllocation
from .services import generate_order_allocations
from .allocation_serializers import TraderAllocationSerializer


class SupplierOrderApprovalView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):

        if request.user.role != 'SUPPLIER':
            raise PermissionDenied(
                'Only suppliers can approve orders.'
            )

        order = get_object_or_404(
            Order.objects.select_for_update().select_related(
                'supplier'
            ),
            pk=pk
        )

        if order.supplier.user_id != request.user.id:
            raise PermissionDenied(
                'You are not authorized to approve this order.'
            )

        if order.status != Order.Status.PENDING:
            raise ValidationError(
                'Only pending orders can be approved.'
            )

        notes = request.data.get('notes', '')

        if not isinstance(notes, str):
            raise ValidationError({
                'notes': 'Supplier notes must be text.'
            })

        order.approve(notes=notes)

        try:
            allocations = generate_order_allocations(order.id)

        except DjangoValidationError as exc:
            raise ValidationError(exc.messages)

        return Response(
            {
                'message': (
                    'Order approved and trader allocations '
                    'generated successfully.'
                ),
                'order_id': order.id,
                'group_id': order.purchasing_group_id,
                'supplier': order.supplier.business_name,
                'status': order.status,
                'supplier_approved_at': (
                    order.supplier_approved_at.isoformat()
                ),
                'supplier_notes': order.supplier_notes,
                'total_amount': str(order.total_amount),
                'allocations_generated': len(allocations),
                'allocations': [
                    {
                        'allocation_id': allocation.id,
                        'trader': allocation.membership.trader.username,
                        'product_cost': str(allocation.product_cost),
                        'shared_expense': str(allocation.shared_expense),
                        'total_amount_due': str(
                            allocation.total_amount_due
                        ),
                    }
                    for allocation in allocations
                ],
            },
            status=status.HTTP_200_OK
        )


class TraderAllocationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):

        if request.user.role != 'TRADER':
            raise PermissionDenied(
                'Only traders can view their allocations.'
            )

        allocations = (
            OrderAllocation.objects
            .filter(membership__trader=request.user)
            .select_related(
                'order',
                'order__purchasing_group',
                'order__supplier',
                'membership'
            )
            .prefetch_related(
                'items__order_item__group_product__product'
            )
            .order_by('-created_at')
        )

        serializer = TraderAllocationSerializer(
            allocations,
            many=True
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )


class TraderAllocationDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):

        if request.user.role != 'TRADER':
            raise PermissionDenied(
                'Only traders can view their allocations.'
            )

        allocation = get_object_or_404(
            OrderAllocation.objects
            .filter(
                pk=pk,
                membership__trader=request.user
            )
            .select_related(
                'order',
                'order__purchasing_group',
                'order__supplier',
                'membership'
            )
            .prefetch_related(
                'items__order_item__group_product__product'
            )
        )

        serializer = TraderAllocationSerializer(allocation)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )
