
from decimal import Decimal

from django.db.models import Q, Sum

from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import status

from purchasing.models import PurchasingGroup, GroupMembership
from products.models import Product
from suppliers.models import SupplierProfile
from orders.models import Order, OrderAllocation
from payments.models import Payment


class TraderDashboardView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        user = request.user

        # Only traders can access this dashboard.
        if user.role != 'TRADER':
            return Response(
                {'error': 'Only traders can access this dashboard.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 1. Find groups created by or actively joined by this trader.
        active_memberships = GroupMembership.objects.filter(
            trader=user,
            status=GroupMembership.Status.ACTIVE
        ).values('purchasing_group_id')

        trader_groups = PurchasingGroup.objects.filter(
            Q(created_by=user) |
            Q(id__in=active_memberships)
        ).distinct()

        # Count only OPEN groups.
        active_groups = trader_groups.filter(
            status=PurchasingGroup.Status.OPEN
        ).count()

        # 2. Find orders allocated to this trader.
        trader_allocations = OrderAllocation.objects.filter(
            membership__trader=user
        )

        trader_order_ids = trader_allocations.values_list(
            'order_id',
            flat=True
        ).distinct()

        order_count = trader_order_ids.count()

        # 3. Calculate the trader's total allocated amount.
        allocated_amount = trader_allocations.aggregate(
            total=Sum('total_amount_due')
        )['total'] or Decimal('0.00')

        completed_payments = Payment.objects.filter(
            trader=user,
            order_id__in=trader_order_ids,
            status=Payment.Status.COMPLETED
        ).aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0.00')

        # 4. Calculate outstanding payments.
        pending_amount = max(
            allocated_amount - completed_payments,
            Decimal('0.00')
        )

        return Response({
            'active_groups': active_groups,
            'order_count': order_count,
            'total_purchases_display': (
                f'KES {completed_payments:,.2f}'
            ),
            'pending_payments': (
                f'KES {pending_amount:,.2f}'
            ),
        })


class SupplierDashboardView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        user = request.user

        # Only suppliers can access this dashboard.
        if user.role != 'SUPPLIER':
            return Response(
                {'error': 'Only suppliers can access this dashboard.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Retrieve the authenticated supplier's own profile.
        try:
            supplier = user.supplier_profile
        except SupplierProfile.DoesNotExist:
            return Response(
                {'error': 'No supplier profile is associated with this account.'},
                status=status.HTTP_404_NOT_FOUND
            )

        # 1. Count products belonging to this supplier.
        supplier_products = Product.objects.filter(
            supplier=supplier
        )

        total_products = supplier_products.count()

        available_products = supplier_products.filter(
            is_available=True
        ).count()

        # 2. Count this supplier's active purchasing groups.
        supplier_groups = PurchasingGroup.objects.filter(
            supplier=supplier
        )

        active_groups = supplier_groups.filter(
            status=PurchasingGroup.Status.OPEN
        ).count()

        # 3. Retrieve this supplier's orders.
        supplier_orders = Order.objects.filter(
            supplier=supplier
        )

        incoming_orders = supplier_orders.count()

        pending_approvals = supplier_orders.filter(
            status=Order.Status.PENDING
        ).count()

        # 4. Retrieve the five most recent orders.
        recent_orders_queryset = (
            supplier_orders
            .select_related('purchasing_group')
            .prefetch_related(
                'items__group_product__product'
            )
            .order_by('-created_at')[:5]
        )

        recent_orders = []

        for order in recent_orders_queryset:

            order_items = []

            for item in order.items.all():

                product = item.group_product.product

                order_items.append({
                    'product_name': product.name,
                    'quantity': item.quantity,
                    'unit_price': str(item.agreed_unit_price),
                    'line_total': str(item.line_total),
                })

            recent_orders.append({
                'id': order.id,
                'group_title': order.purchasing_group.title,
                'total_amount': str(order.total_amount),
                'status': order.status,
                'created_at': order.created_at.isoformat(),
                'items': order_items,
            })

        return Response({
            'business_name': supplier.business_name,
            'business_location': supplier.location,
            'is_verified': supplier.is_verified,
            'total_products': total_products,
            'available_products': available_products,
            'active_groups': active_groups,
            'incoming_orders': incoming_orders,
            'pending_approvals': pending_approvals,
            'recent_orders': recent_orders,
        })
