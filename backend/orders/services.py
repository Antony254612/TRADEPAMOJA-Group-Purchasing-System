
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.core.exceptions import ValidationError

from purchasing.models import GroupMembership, MembershipItem

from .models import (
    Order,
    OrderItem,
    ProcurementExpense,
    OrderAllocation,
    OrderAllocationItem,
)


CENT = Decimal('0.01')
ZERO = Decimal('0.00')


def money(value):
    """Convert a value to a two-decimal monetary amount."""
    return Decimal(str(value)).quantize(
        CENT,
        rounding=ROUND_HALF_UP
    )


@transaction.atomic
def generate_order_allocations(order_id):
    """
    Generate product-level financial allocations for every active trader.

    Shared procurement expenses are distributed proportionally
    to each trader's product cost.

    Existing allocations are preserved. Repeated calls return existing
    allocations only when they still match the expected calculations.
    """

    # Lock the order while allocations are being generated.
    order = (
        Order.objects
        .select_for_update()
        .select_related('purchasing_group')
        .get(id=order_id)
    )

    if order.status != Order.Status.CONFIRMED:
        raise ValidationError(
            "Only confirmed orders can have allocations generated."
        )

    group = order.purchasing_group

    # Lock active memberships.
    memberships = list(
        GroupMembership.objects
        .select_for_update()
        .filter(
            purchasing_group=group,
            status=GroupMembership.Status.ACTIVE
        )
        .order_by('id')
    )

    if not memberships:
        raise ValidationError(
            "This purchasing group has no active members."
        )

    membership_ids = [membership.id for membership in memberships]

    # Lock all selected product quantities.
    membership_items = list(
        MembershipItem.objects
        .select_for_update()
        .filter(membership_id__in=membership_ids)
        .select_related(
            'membership',
            'group_product__product'
        )
        .order_by('membership_id', 'id')
    )

    items_by_membership = {
        membership.id: []
        for membership in memberships
    }

    for item in membership_items:
        items_by_membership[item.membership_id].append(item)

    for membership in memberships:
        if not items_by_membership[membership.id]:
            raise ValidationError(
                f"Trader {membership.trader.username} has no selected products."
            )

    # Lock and retrieve the supplier's order lines.
    order_items = list(
        OrderItem.objects
        .select_for_update()
        .filter(order=order)
        .select_related('group_product__product')
        .order_by('id')
    )

    if not order_items:
        raise ValidationError(
            "This order has no product items."
        )

    order_items_by_group_product = {}

    for order_item in order_items:

        if order_item.group_product.purchasing_group_id != group.id:
            raise ValidationError(
                "An order item belongs to a different purchasing group."
            )

        if order_item.quantity <= 0:
            raise ValidationError(
                "Order item quantities must be greater than zero."
            )

        expected_line_total = money(
            Decimal(order_item.quantity)
            * order_item.agreed_unit_price
        )

        if money(order_item.line_total) != expected_line_total:
            raise ValidationError(
                f"Order line total is incorrect for "
                f"{order_item.group_product.product.name}."
            )

        order_items_by_group_product[
            order_item.group_product_id
        ] = order_item

    # Confirm that the order total matches its product lines.
    calculated_order_total = money(
        sum(
            (money(item.line_total) for item in order_items),
            ZERO
        )
    )

    if calculated_order_total != money(order.total_amount):
        raise ValidationError(
            "The order total does not match its product line totals."
        )

    # Calculate each trader's actual product costs.
    expected_allocations = []

    group_product_quantities = {
        group_product_id: 0
        for group_product_id in order_items_by_group_product
    }

    for membership in memberships:

        expected_items = []
        membership_product_cost = ZERO

        for membership_item in items_by_membership[membership.id]:

            group_product = membership_item.group_product

            if group_product.purchasing_group_id != group.id:
                raise ValidationError(
                    "A trader selected a product from another purchasing group."
                )

            if membership_item.quantity <= 0:
                raise ValidationError(
                    "Membership item quantities must be greater than zero."
                )

            order_item = order_items_by_group_product.get(
                group_product.id
            )

            if order_item is None:
                raise ValidationError(
                    f"No supplier order item exists for "
                    f"{group_product.product.name}."
                )

            quantity = membership_item.quantity

            product_cost = money(
                Decimal(quantity) * order_item.agreed_unit_price
            )

            membership_product_cost += product_cost

            group_product_quantities[group_product.id] += quantity

            expected_items.append({
                'order_item': order_item,
                'quantity': quantity,
                'agreed_unit_price': money(
                    order_item.agreed_unit_price
                ),
                'product_cost': product_cost,
            })

        expected_allocations.append({
            'membership': membership,
            'product_cost': money(membership_product_cost),
            'shared_expense': ZERO,
            'total_amount_due': ZERO,
            'items': expected_items,
        })

    # Ensure every supplier order quantity is fully accounted for.
    for order_item in order_items:

        allocated_quantity = group_product_quantities.get(
            order_item.group_product_id,
            0
        )

        if allocated_quantity != order_item.quantity:
            raise ValidationError(
                f"Quantity mismatch for "
                f"{order_item.group_product.product.name}. "
                f"Supplier order: {order_item.quantity}; "
                f"active traders: {allocated_quantity}."
            )

    total_product_cost = money(
        sum(
            (
                allocation['product_cost']
                for allocation in expected_allocations
            ),
            ZERO
        )
    )

    if total_product_cost != money(order.total_amount):
        raise ValidationError(
            "Trader product costs do not match the supplier order total."
        )

    if total_product_cost <= ZERO:
        raise ValidationError(
            "Total product cost must be greater than zero."
        )

    # Lock and calculate shared procurement expenses.
    expenses = list(
        ProcurementExpense.objects
        .select_for_update()
        .filter(order=order)
        .order_by('id')
    )

    total_expenses = money(
        sum(
            (expense.amount for expense in expenses),
            ZERO
        )
    )

    if total_expenses < ZERO:
        raise ValidationError(
            "Procurement expenses cannot have a negative total."
        )

    # Distribute expenses proportionally to each trader's product cost.
    last_positive_index = max(
        index
        for index, allocation in enumerate(expected_allocations)
        if allocation['product_cost'] > ZERO
    )

    assigned_expenses = ZERO

    for index, allocation in enumerate(expected_allocations):

        product_cost = allocation['product_cost']

        if product_cost == ZERO:
            shared_expense = ZERO

        elif index == last_positive_index:
            # Assign any rounding remainder to the final positive allocation.
            shared_expense = money(
                total_expenses - assigned_expenses
            )

        else:
            share = product_cost / total_product_cost

            shared_expense = money(
                total_expenses * share
            )

            assigned_expenses += shared_expense

        allocation['shared_expense'] = shared_expense

        allocation['total_amount_due'] = money(
            product_cost + shared_expense
        )

    # Check whether allocations already exist.
    existing_allocations = list(
        OrderAllocation.objects
        .select_for_update()
        .filter(order=order)
        .prefetch_related('items')
        .order_by('id')
    )

    if existing_allocations:

        existing_by_membership = {
            allocation.membership_id: allocation
            for allocation in existing_allocations
        }

        if len(existing_allocations) != len(expected_allocations):
            raise ValidationError(
                "Allocations already exist but do not match the "
                "current active memberships. Existing records were preserved."
            )

        for expected in expected_allocations:

            membership_id = expected['membership'].id

            existing = existing_by_membership.get(membership_id)

            if existing is None:
                raise ValidationError(
                    "Existing allocations do not match active memberships. "
                    "No existing records were changed."
                )

            if (
                money(existing.product_cost) != expected['product_cost']
                or money(existing.shared_expense) != expected['shared_expense']
                or money(existing.total_amount_due) != expected['total_amount_due']
            ):
                raise ValidationError(
                    "An existing allocation differs from the expected "
                    "calculation. No existing records were changed."
                )

            existing_items = {
                item.order_item_id: item
                for item in existing.items.all()
            }

            if len(existing_items) != len(expected['items']):
                raise ValidationError(
                    "Existing product allocations are incomplete. "
                    "No existing records were changed."
                )

            for expected_item in expected['items']:

                order_item_id = expected_item['order_item'].id

                existing_item = existing_items.get(order_item_id)

                if existing_item is None:
                    raise ValidationError(
                        "An expected product allocation is missing. "
                        "No existing records were changed."
                    )

                if (
                    existing_item.quantity != expected_item['quantity']
                    or money(existing_item.agreed_unit_price)
                    != expected_item['agreed_unit_price']
                    or money(existing_item.product_cost)
                    != expected_item['product_cost']
                ):
                    raise ValidationError(
                        "An existing product allocation differs from "
                        "the expected calculation. No existing records "
                        "were changed."
                    )

        # Existing allocations are complete and correct.
        # Return them without creating duplicates.
        return existing_allocations

    # Create new trader allocations.
    created_allocations = []

    for expected in expected_allocations:

        allocation = OrderAllocation.objects.create(
            order=order,
            membership=expected['membership'],
            product_cost=expected['product_cost'],
            shared_expense=expected['shared_expense'],
            total_amount_due=expected['total_amount_due'],
        )

        allocation_items = []

        for expected_item in expected['items']:

            allocation_items.append(
                OrderAllocationItem(
                    allocation=allocation,
                    order_item=expected_item['order_item'],
                    quantity=expected_item['quantity'],
                    agreed_unit_price=expected_item['agreed_unit_price'],
                    product_cost=expected_item['product_cost'],
                )
            )

        OrderAllocationItem.objects.bulk_create(allocation_items)

        created_allocations.append(allocation)

    return created_allocations
