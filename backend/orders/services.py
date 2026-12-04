
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.core.exceptions import ValidationError

from .models import Order, OrderAllocation


CENT = Decimal('0.01')


def money(value):
    return Decimal(value).quantize(
        CENT,
        rounding=ROUND_HALF_UP
    )


@transaction.atomic
def generate_order_allocations(order_id):

    order = Order.objects.select_for_update().get(id=order_id)

    if order.status != Order.Status.CONFIRMED:
        raise ValidationError(
            "Only confirmed orders can have allocations generated."
        )

    memberships = list(
        order.purchasing_group.memberships.filter(
            status='ACTIVE'
        ).order_by('id')
    )

    if not memberships:
        raise ValidationError(
            "This purchasing group has no active members."
        )

    total_quantity = sum(
        membership.quantity for membership in memberships
    )

    if total_quantity != order.total_quantity:
        raise ValidationError(
            "The order quantity does not match active group commitments."
        )

    if total_quantity <= 0:
        raise ValidationError("Total quantity must be greater than zero.")

    total_expenses = sum(
        (expense.amount for expense in order.expenses.all()),
        Decimal('0.00')
    )

    product_total = money(order.total_amount)
    expense_total = money(total_expenses)

    if money(
        product_total - (
            money(order.total_quantity * order.agreed_unit_price)
        )
    ) != Decimal('0.00'):
        raise ValidationError(
            "Order total does not match quantity multiplied by agreed unit price."
        )

    OrderAllocation.objects.filter(order=order).delete()

    allocations = []
    assigned_product = Decimal('0.00')
    assigned_expenses = Decimal('0.00')

    for index, membership in enumerate(memberships):

        if index == len(memberships) - 1:
            product_cost = product_total - assigned_product
            shared_expense = expense_total - assigned_expenses

        else:
            share = Decimal(membership.quantity) / Decimal(total_quantity)

            product_cost = money(product_total * share)
            shared_expense = money(expense_total * share)

            assigned_product += product_cost
            assigned_expenses += shared_expense

        allocations.append(
            OrderAllocation(
                order=order,
                membership=membership,
                product_cost=product_cost,
                shared_expense=shared_expense,
                total_amount_due=product_cost + shared_expense
            )
        )

    OrderAllocation.objects.bulk_create(allocations)

    return allocations
