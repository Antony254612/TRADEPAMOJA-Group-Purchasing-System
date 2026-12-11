
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum

from purchasing.models import (
    PurchasingGroup,
    GroupMembership,
    GroupProduct,
    MembershipItem,
)

from orders.models import Order, OrderItem


@transaction.atomic
def close_group_and_generate_order(group_id):
    """
    Close a purchasing group and generate one proposed supplier order
    from all active trader selections.

    Supports:
    - Newly closing OPEN groups.
    - Recovering CLOSED groups that do not yet have an order.
    - Returning an existing order without creating a duplicate.

    Returns:
        group, order

    The order will be None if there are no active product selections.
    """

    group = PurchasingGroup.objects.select_for_update().select_related(
        'supplier'
    ).get(id=group_id)

    # Prevent duplicate orders if this function is called more than once.
    existing_order = Order.objects.filter(
        purchasing_group=group
    ).first()

    if existing_order:
        return group, existing_order

    # Allow CLOSED groups to be recovered if an order was never generated.
    if group.status not in (
        PurchasingGroup.Status.OPEN,
        PurchasingGroup.Status.CLOSED
    ):
        raise ValueError(
            'This purchasing group cannot be closed or processed.'
        )

    # Close the group if it is still open.
    if group.status == PurchasingGroup.Status.OPEN:
        group.status = PurchasingGroup.Status.CLOSED
        group.save(update_fields=['status', 'updated_at'])

    active_memberships = GroupMembership.objects.filter(
        purchasing_group=group,
        status=GroupMembership.Status.ACTIVE
    )

    if not active_memberships.exists():
        return group, None

    order_products = []

    group_products = GroupProduct.objects.filter(
        purchasing_group=group
    ).select_related('product')

    for group_product in group_products:

        quantity_data = MembershipItem.objects.filter(
            membership__in=active_memberships,
            group_product=group_product
        ).aggregate(
            total_quantity=Sum('quantity')
        )

        total_quantity = quantity_data['total_quantity'] or 0

        if total_quantity <= 0:
            continue

        line_total = (
            Decimal(total_quantity) * group_product.unit_price
        )

        order_products.append({
            'group_product': group_product,
            'quantity': total_quantity,
            'unit_price': group_product.unit_price,
            'line_total': line_total,
        })

    if not order_products:
        return group, None

    total_amount = sum(
        (item['line_total'] for item in order_products),
        Decimal('0.00')
    )

    order = Order.objects.create(
        purchasing_group=group,
        supplier=group.supplier,
        total_amount=total_amount,
        status=Order.Status.PENDING
    )

    OrderItem.objects.bulk_create([
        OrderItem(
            order=order,
            group_product=item['group_product'],
            quantity=item['quantity'],
            agreed_unit_price=item['unit_price'],
            line_total=item['line_total']
        )
        for item in order_products
    ])

    return group, order
