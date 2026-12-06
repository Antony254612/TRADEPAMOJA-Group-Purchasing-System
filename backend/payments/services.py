
from decimal import Decimal

from django.db.models import Sum

from orders.models import OrderAllocation
from .models import Payment


def get_trader_payment_summary(order_id, trader_id):

    allocation = OrderAllocation.objects.filter(
        order_id=order_id,
        membership__trader_id=trader_id
    ).first()

    if allocation is None:
        return {
            'allocation_id': None,
            'amount_due': Decimal('0.00'),
            'amount_paid': Decimal('0.00'),
            'balance': Decimal('0.00'),
            'status': 'NO_ALLOCATION'
        }

    payment_total = Payment.objects.filter(
        allocation=allocation,
        trader_id=trader_id,
        status=Payment.Status.COMPLETED
    ).aggregate(
        total=Sum('amount')
    )['total'] or Decimal('0.00')

    amount_due = allocation.total_amount_due
    amount_paid = payment_total

    balance = max(
        amount_due - amount_paid,
        Decimal('0.00')
    )

    if amount_paid <= Decimal('0.00'):
        status = 'UNPAID'

    elif amount_paid < amount_due:
        status = 'PARTIALLY_PAID'

    else:
        status = 'PAID'

    return {
        'allocation_id': allocation.id,
        'amount_due': amount_due,
        'amount_paid': amount_paid,
        'balance': balance,
        'status': status
    }
