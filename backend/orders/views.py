
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import Order, OrderAllocation, ProcurementExpense
from .services import generate_order_allocations
from .allocation_serializers import TraderAllocationSerializer
from .expense_serializers import ProcurementExpenseSerializer
from suppliers.models import SupplierProfile


def get_supplier_order(request, order_id, lock=False):
    if request.user.role != 'SUPPLIER':
        raise PermissionDenied(
            'Only suppliers can manage procurement expenses.'
        )

    orders = Order.objects.filter(
        supplier__user=request.user
    )

    if lock:
        orders = orders.select_for_update()

    return get_object_or_404(orders, pk=order_id)


def ensure_order_expenses_editable(order):
    if order.status != Order.Status.PENDING:
        raise ValidationError(
            'Procurement expenses can only be changed before order approval.'
        )

    if order.allocations.exists():
        raise ValidationError(
            'Procurement expenses cannot be changed after allocations exist.'
        )


class SupplierOrderExpenseListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        order = get_supplier_order(request, pk)
        expenses = order.expenses.all().order_by('id')
        serializer = ProcurementExpenseSerializer(expenses, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

    @transaction.atomic
    def post(self, request, pk):
        order = get_supplier_order(request, pk, lock=True)
        ensure_order_expenses_editable(order)

        serializer = ProcurementExpenseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(order=order)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class SupplierOrderExpenseDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def delete(self, request, pk, expense_id):
        order = get_supplier_order(request, pk, lock=True)
        ensure_order_expenses_editable(order)

        expense = get_object_or_404(
            ProcurementExpense,
            pk=expense_id,
            order=order
        )
        expense.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)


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


class SupplierIncomingOrdersView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):

        if request.user.role != 'SUPPLIER':
            raise PermissionDenied(
                'Only suppliers can view incoming orders.'
            )

        try:
            supplier = request.user.supplier_profile
        except SupplierProfile.DoesNotExist:
            return Response(
                {'error': 'No supplier profile is associated with this account.'},
                status=status.HTTP_404_NOT_FOUND
            )

        orders = (
            Order.objects
            .filter(supplier=supplier)
            .select_related('purchasing_group')
            .prefetch_related(
                'items__group_product__product',
                'expenses'
            )
            .order_by('-created_at')
        )

        results = []

        for order in orders:

            items = []

            for item in order.items.all():

                product = item.group_product.product

                items.append({
                    'product_name': product.name,
                    'quantity': item.quantity,
                    'unit_price': str(item.agreed_unit_price),
                    'line_total': str(item.line_total),
                })

            results.append({
                'id': order.id,
                'group_title': order.purchasing_group.title,
                'total_amount': str(order.total_amount),
                'status': order.status,
                'supplier_approved_at': (
                    order.supplier_approved_at.isoformat()
                    if order.supplier_approved_at else None
                ),
                'supplier_notes': order.supplier_notes,
                'supplier_reference': order.supplier_reference,
                'created_at': order.created_at.isoformat(),
                'updated_at': order.updated_at.isoformat(),
                'items': items,
                'expenses': ProcurementExpenseSerializer(
                    order.expenses.all(),
                    many=True
                ).data,
            })

        return Response(
            results,
            status=status.HTTP_200_OK
        )

