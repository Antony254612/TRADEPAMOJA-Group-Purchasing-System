
import base64
import logging
from datetime import timedelta
from decimal import Decimal

import requests

from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from orders.models import OrderAllocation, Order
from .models import Payment, MPesaCallback
from .daraja import (
    get_access_token,
    get_daraja_base_url,
    query_stk_push,
    DarajaError,
    DarajaUncertainError
)
from .callbacks import process_mpesa_callback


logger = logging.getLogger(__name__)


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


def retry_pending_mpesa_callbacks(checkout_request_id):
    """
    Retry stored M-Pesa callbacks when their scheduled retry time arrives.

    Uses exponential backoff to avoid repeatedly querying Daraja
    when its verification service is temporarily unavailable.

    Every callback must still pass independent Daraja verification.
    """

    now = timezone.now()

    pending_callback_ids = list(
        MPesaCallback.objects.filter(
            checkout_request_id=checkout_request_id,
            status__in=[
                MPesaCallback.Status.UNMATCHED,
                MPesaCallback.Status.RECEIVED
            ],
            next_attempt_at__lte=now
        )
        .order_by('received_at', 'id')
        .values_list('id', flat=True)
    )

    for callback_id in pending_callback_ids:

        # Claim the callback and schedule its next attempt.
        # This prevents another worker from immediately
        # processing the same callback.

        with transaction.atomic():

            callback_record = (
                MPesaCallback.objects
                .select_for_update()
                .filter(
                    id=callback_id,
                    status__in=[
                        MPesaCallback.Status.UNMATCHED,
                        MPesaCallback.Status.RECEIVED
                    ],
                    next_attempt_at__lte=timezone.now()
                )
                .first()
            )

            if callback_record is None:
                continue

            callback_record.attempt_count += 1

            # 1, 2, 4, 8, then 15 minutes maximum.
            delay_minutes = min(
                2 ** (callback_record.attempt_count - 1),
                15
            )

            callback_record.next_attempt_at = (
                timezone.now() + timedelta(minutes=delay_minutes)
            )

            callback_record.save(
                update_fields=[
                    'attempt_count',
                    'next_attempt_at'
                ]
            )

        # Verify the callback independently through Daraja.

        try:

            result = process_mpesa_callback(
                callback_record,
                query_function=query_stk_push
            )

            logger.info(
                'Retried M-Pesa callback %s. '
                'Attempt: %s. Result: %s',
                callback_record.id,
                callback_record.attempt_count,
                result.get('message')
            )

        except Exception as exc:

            logger.exception(
                'Unexpected error while retrying M-Pesa callback %s.',
                callback_record.id
            )

            MPesaCallback.objects.filter(
                pk=callback_record.id,
                status__in=[
                    MPesaCallback.Status.RECEIVED,
                    MPesaCallback.Status.UNMATCHED
                ]
            ).update(
                last_error=(
                    'Unexpected verification error: '
                    f'{str(exc)}'
                )
            )

            Payment.objects.filter(
                checkout_request_id=checkout_request_id,
                status=Payment.Status.PENDING
            ).update(
                reconciliation_required=True,
                result_description=(
                    'A previously received M-Pesa callback could not '
                    'be processed automatically. Payment requires '
                    'reconciliation.'
                ),
                updated_at=timezone.now()
            )


def initiate_mpesa_stk_push(
    allocation_id,
    trader,
    amount,
    phone_number
):
    """
    Initiate an M-Pesa STK Push for a trader's allocation.

    Payments remain PENDING until verified through the
    Daraja callback and transaction query.

    Uncertain requests are flagged for reconciliation and
    raise DarajaUncertainError containing the payment ID.

    Early callbacks are retried after the STK Push identifiers
    have been saved.
    """

    amount = Decimal(str(amount))

    if amount <= Decimal('0.00') or amount != amount.to_integral_value():
        raise DarajaError(
            'M-Pesa payment amounts must be positive whole numbers.'
        )

    shortcode = getattr(settings, 'MPESA_SHORTCODE', None)
    passkey = getattr(settings, 'MPESA_PASSKEY', None)
    callback_url = getattr(settings, 'MPESA_CALLBACK_URL', None)

    if not shortcode or not passkey:
        raise DarajaError(
            'M-Pesa shortcode or passkey is not configured.'
        )

    if (
        not callback_url
        or not callback_url.startswith('https://')
    ):
        raise DarajaError(
            'A publicly accessible HTTPS M-Pesa callback URL is required.'
        )

    # Obtain the access token before creating the payment.
    access_token = get_access_token()

    # Reserve the requested amount while checking the balance.
    with transaction.atomic():

        allocation = (
            OrderAllocation.objects
            .select_for_update()
            .select_related('order', 'membership')
            .filter(
                pk=allocation_id,
                membership__trader=trader
            )
            .first()
        )

        if allocation is None:
            raise DarajaError(
                'Allocation not found or you are not authorized to pay it.'
            )

        if allocation.order.status != Order.Status.CONFIRMED:
            raise DarajaError(
                'Payments can only be made against supplier-approved orders.'
            )

        # Enforce reconciliation protection inside the locked
        # allocation transaction. This is the authoritative check.
        reconciliation_payment_exists = Payment.objects.filter(
            allocation=allocation,
            trader=trader,
            status=Payment.Status.PENDING,
            reconciliation_required=True
        ).exists()

        if reconciliation_payment_exists:
            raise DarajaError(
                'An earlier M-Pesa payment requires reconciliation. '
                'Please wait until its status has been verified '
                'before initiating another payment.'
            )

        completed_total = Payment.objects.filter(
            allocation=allocation,
            status=Payment.Status.COMPLETED
        ).aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0.00')

        pending_total = Payment.objects.filter(
            allocation=allocation,
            status=Payment.Status.PENDING
        ).aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0.00')

        remaining_balance = (
            allocation.total_amount_due
            - completed_total
            - pending_total
        )

        if amount > remaining_balance:
            raise DarajaError(
                f'Amount exceeds the available balance of '
                f'KES {remaining_balance:.2f}.'
            )

        payment = Payment.objects.create(
            order=allocation.order,
            allocation=allocation,
            trader=trader,
            amount=amount,
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.PENDING,
            phone_number=phone_number,
            reconciliation_required=False
        )

    timestamp = timezone.localtime().strftime('%Y%m%d%H%M%S')

    password_string = f'{shortcode}{passkey}{timestamp}'

    password = base64.b64encode(
        password_string.encode('utf-8')
    ).decode('utf-8')

    payload = {
        'BusinessShortCode': shortcode,
        'Password': password,
        'Timestamp': timestamp,
        'TransactionType': 'CustomerPayBillOnline',
        'Amount': int(amount),
        'PartyA': phone_number,
        'PartyB': shortcode,
        'PhoneNumber': phone_number,
        'CallBackURL': callback_url,
        'AccountReference': f'TP{payment.id}',
        'TransactionDesc': 'TradePamoja'
    }

    headers = {
        'Authorization': f'Bearer {access_token}',
        'Content-Type': 'application/json'
    }

    url = (
        f'{get_daraja_base_url()}'
        '/mpesa/stkpush/v1/processrequest'
    )

    try:

        response = requests.post(
            url,
            json=payload,
            headers=headers,
            timeout=30
        )

    except requests.exceptions.RequestException as exc:

        logger.exception(
            'Uncertain STK Push response for payment %s.',
            payment.id
        )

        Payment.objects.filter(pk=payment.id).update(
            reconciliation_required=True,
            result_description=(
                'STK Push response could not be confirmed. '
                'The request may have reached Safaricom. '
                'Payment requires reconciliation.'
            ),
            updated_at=timezone.now()
        )

        raise DarajaUncertainError(
            'The STK Push response could not be confirmed. '
            'Do not retry until this payment has been checked.',
            payment.id
        ) from exc

    if response.status_code >= 500:

        logger.error(
            'Daraja STK Push server error. Payment ID: %s, '
            'HTTP status: %s, response: %s',
            payment.id,
            response.status_code,
            response.text[:1000]
        )

        Payment.objects.filter(pk=payment.id).update(
            reconciliation_required=True,
            result_description=(
                f'Daraja returned HTTP {response.status_code}. '
                'Payment requires reconciliation.'
            ),
            updated_at=timezone.now()
        )

        raise DarajaUncertainError(
            f'Daraja returned HTTP {response.status_code}. '
            'Check the server logs before retrying.',
            payment.id
        )

    if not response.ok:

        Payment.objects.filter(pk=payment.id).update(
            status=Payment.Status.FAILED,
            reconciliation_required=False,
            result_description=(
                f'Daraja rejected the request: HTTP {response.status_code}.'
            ),
            updated_at=timezone.now()
        )

        raise DarajaError(
            f'Daraja rejected the STK Push request '
            f'(HTTP {response.status_code}).'
        )

    try:

        data = response.json()

        if not isinstance(data, dict):
            raise ValueError('Unexpected response structure.')

    except ValueError as exc:

        Payment.objects.filter(pk=payment.id).update(
            reconciliation_required=True,
            result_description=(
                'Daraja returned an unreadable response. '
                'Payment requires reconciliation.'
            ),
            updated_at=timezone.now()
        )

        raise DarajaUncertainError(
            'Daraja returned an invalid response. '
            'Check the payment before retrying.',
            payment.id
        ) from exc

    response_code = data.get('ResponseCode')

    # A missing response code does not establish whether
    # Safaricom accepted or rejected the transaction.
    if response_code is None or str(response_code).strip() == '':

        Payment.objects.filter(pk=payment.id).update(
            reconciliation_required=True,
            result_description=(
                'Daraja response did not contain a ResponseCode. '
                'Payment requires reconciliation.'
            ),
            updated_at=timezone.now()
        )

        raise DarajaUncertainError(
            'Daraja returned an incomplete response. '
            'Check the payment before retrying.',
            payment.id
        )

    checkout_request_id = data.get('CheckoutRequestID')
    merchant_request_id = data.get('MerchantRequestID')

    # A definite nonzero response code indicates rejection.
    if str(response_code) != '0':

        description = data.get(
            'errorMessage',
            data.get('ResponseDescription', 'STK Push request rejected.')
        )

        Payment.objects.filter(pk=payment.id).update(
            status=Payment.Status.FAILED,
            reconciliation_required=False,
            result_description=str(description),
            updated_at=timezone.now()
        )

        raise DarajaError(str(description))

    # A successful acceptance response must contain both IDs.
    if not checkout_request_id or not merchant_request_id:

        Payment.objects.filter(pk=payment.id).update(
            reconciliation_required=True,
            result_description=(
                'STK Push response did not contain the expected request IDs. '
                'Payment requires reconciliation.'
            ),
            updated_at=timezone.now()
        )

        raise DarajaUncertainError(
            'STK Push response is incomplete. '
            'Check the payment before retrying.',
            payment.id
        )

    # Save the identifiers before retrying early callbacks.
    payment.checkout_request_id = checkout_request_id
    payment.merchant_request_id = merchant_request_id
    payment.result_description = data.get(
        'ResponseDescription',
        'STK Push request accepted.'
    )
    payment.reconciliation_required = False

    payment.save(update_fields=[
        'checkout_request_id',
        'merchant_request_id',
        'result_description',
        'reconciliation_required',
        'updated_at'
    ])

    # Retry callbacks that arrived before these identifiers
    # were saved against the payment.
    retry_pending_mpesa_callbacks(checkout_request_id)

    # The callback processor may have changed the payment status.
    payment.refresh_from_db()

    return {
        'payment_id': payment.id,
        'checkout_request_id': payment.checkout_request_id,
        'merchant_request_id': payment.merchant_request_id,
        'status': payment.status,
        'reconciliation_required': payment.reconciliation_required,
        'message': (
            'STK Push request accepted. Awaiting customer confirmation.'
            if payment.status == Payment.Status.PENDING
            else 'Payment status updated after callback verification.'
        )
    }
