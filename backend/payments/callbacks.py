
import logging
from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.utils import timezone

from .models import Payment, MPesaCallback
from .daraja import DarajaError


logger = logging.getLogger(__name__)


def normalize_mpesa_phone(phone):
    """Normalize a Kenyan phone number for comparison."""

    phone = str(phone).strip()

    if phone.startswith('+'):
        phone = phone[1:]

    if phone.startswith('0'):
        phone = '254' + phone[1:]

    return phone


def get_callback_metadata(callback):
    """Convert Daraja callback metadata into a dictionary."""

    metadata = callback.get('CallbackMetadata') or {}

    if not isinstance(metadata, dict):
        return {}

    items = metadata.get('Item', [])

    if not isinstance(items, list):
        return {}

    return {
        item.get('Name'): item.get('Value')
        for item in items
        if isinstance(item, dict) and item.get('Name')
    }


def flag_payment_for_reconciliation(payment_id, description):
    """Flag a pending payment for investigation."""

    Payment.objects.filter(
        pk=payment_id,
        status=Payment.Status.PENDING
    ).update(
        reconciliation_required=True,
        result_description=description,
        updated_at=timezone.now()
    )


def update_callback_record(callback_record, status_value, error=''):
    """Update the stored callback's processing state."""

    callback_record.status = status_value
    callback_record.last_error = error

    if status_value == MPesaCallback.Status.PROCESSED:
        callback_record.processed_at = timezone.now()

    callback_record.save(update_fields=[
        'status',
        'last_error',
        'processed_at',
    ])


def process_mpesa_callback(callback_record, query_function):
    """
    Process a previously stored M-Pesa callback.

    The callback is not trusted on its own. The transaction
    must also be independently verified through Daraja Query.

    query_function is passed in by the caller. This also makes
    the Daraja query easy to mock during tests.
    """

    payload = callback_record.payload

    # --------------------------------------------------
    # 1. Validate callback structure
    # --------------------------------------------------

    if not isinstance(payload, dict):
        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            'Invalid callback payload structure.'
        )

        return {
            'message': 'Invalid callback structure.',
            'status_code': 400,
        }

    body = payload.get('Body') or {}

    if not isinstance(body, dict):
        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            'Invalid callback body.'
        )

        return {
            'message': 'Invalid callback structure.',
            'status_code': 400,
        }

    callback = body.get('stkCallback')

    if not isinstance(callback, dict):
        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            'Missing STK callback data.'
        )

        return {
            'message': 'Missing STK callback data.',
            'status_code': 400,
        }

    checkout_request_id = callback.get('CheckoutRequestID')
    merchant_request_id = callback.get('MerchantRequestID')
    callback_result_code = callback.get('ResultCode')
    result_description = callback.get('ResultDesc', '')

    if not checkout_request_id or callback_result_code is None:
        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            'Missing callback identifiers.'
        )

        return {
            'message': 'Missing callback identifiers.',
            'status_code': 400,
        }

    try:
        callback_result_code = int(callback_result_code)

    except (ValueError, TypeError):
        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            'Invalid callback result code.'
        )

        return {
            'message': 'Invalid callback result code.',
            'status_code': 400,
        }

    # Ensure the stored callback identifiers match its payload.
    if callback_record.checkout_request_id != checkout_request_id:
        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            'Stored checkout identifier does not match the payload.'
        )

        return {
            'message': 'Callback identifier mismatch.',
            'status_code': 400,
        }

    # --------------------------------------------------
    # 2. Find the original payment
    # --------------------------------------------------

    payment = Payment.objects.filter(
        checkout_request_id=checkout_request_id
    ).first()

    if payment is None:
        logger.warning(
            'No payment found for CheckoutRequestID %s.',
            checkout_request_id
        )

        update_callback_record(
            callback_record,
            MPesaCallback.Status.UNMATCHED,
            'Payment has not yet been matched to this callback.'
        )

        return {
            'message': (
                'Callback received and stored. '
                'Payment matching will be retried.'
            ),
            'status_code': 200,
        }

    # Once a payment is found, this callback can be retried.
    callback_record.status = MPesaCallback.Status.RECEIVED
    callback_record.last_error = ''
    callback_record.save(update_fields=[
        'status',
        'last_error',
    ])

    # --------------------------------------------------
    # 3. Validate merchant request identifier
    # --------------------------------------------------

    if (
        payment.merchant_request_id
        and payment.merchant_request_id != merchant_request_id
    ):
        description = (
            'Callback MerchantRequestID did not match the stored payment.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            description
        )

        return {
            'message': 'Request identifier mismatch.',
            'status_code': 400,
        }

    # A completed or refunded payment must not be processed again.
    if payment.status == Payment.Status.COMPLETED:
        update_callback_record(
            callback_record,
            MPesaCallback.Status.PROCESSED
        )

        return {
            'message': 'Payment already processed.',
            'status_code': 200,
        }

    if payment.status == Payment.Status.REFUNDED:
        update_callback_record(
            callback_record,
            MPesaCallback.Status.PROCESSED
        )

        return {
            'message': 'Payment has already been refunded.',
            'status_code': 200,
        }

    # --------------------------------------------------
    # 4. Independently query Daraja
    # --------------------------------------------------

    try:
        query_result = query_function(checkout_request_id)

    except DarajaError:
        logger.exception(
            'Unable to verify payment %s with Daraja.',
            payment.id
        )

        description = (
            'Daraja transaction verification is unavailable. '
            'Payment remains pending and requires reconciliation.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.RECEIVED,
            description
        )

        return {
            'message': (
                'Payment verification is temporarily unavailable. '
                'The payment remains pending.'
            ),
            'status_code': 503,
        }

    # --------------------------------------------------
    # 5. Verify Daraja response identifiers
    # --------------------------------------------------

    if (
        query_result.get('CheckoutRequestID') != checkout_request_id
        or (
            payment.merchant_request_id
            and query_result.get('MerchantRequestID')
            != payment.merchant_request_id
        )
    ):
        description = (
            'Daraja query identifiers did not match the stored payment.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            description
        )

        return {
            'message': 'Daraja transaction identifiers do not match.',
            'status_code': 400,
        }

    # --------------------------------------------------
    # 6. Validate Daraja result code
    # --------------------------------------------------

    try:
        query_result_code = int(query_result['ResultCode'])

    except (KeyError, ValueError, TypeError):
        description = (
            'Daraja returned an incomplete transaction result.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.RECEIVED,
            description
        )

        return {
            'message': (
                'Daraja has not returned a conclusive transaction result. '
                'The payment remains pending.'
            ),
            'status_code': 503,
        }

    # --------------------------------------------------
    # 7. Compare callback and Daraja query results
    # --------------------------------------------------

    if callback_result_code != query_result_code:
        description = (
            'Callback and Daraja query returned inconsistent results.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.RECEIVED,
            description
        )

        return {
            'message': (
                'Payment results are inconsistent. '
                'The payment remains pending for reconciliation.'
            ),
            'status_code': 503,
        }

    # --------------------------------------------------
    # 8. Handle a mutually confirmed failed transaction
    # --------------------------------------------------

    if callback_result_code != 0:

        with transaction.atomic():

            locked_payment = (
                Payment.objects
                .select_for_update()
                .filter(pk=payment.id)
                .first()
            )

            if locked_payment is None:
                update_callback_record(
                    callback_record,
                    MPesaCallback.Status.RECEIVED,
                    'Payment disappeared during processing.'
                )

                return {
                    'message': 'Payment not found.',
                    'status_code': 404,
                }

            if locked_payment.status == Payment.Status.COMPLETED:
                update_callback_record(
                    callback_record,
                    MPesaCallback.Status.PROCESSED
                )

                return {
                    'message': 'Payment already processed.',
                    'status_code': 200,
                }

            if locked_payment.status == Payment.Status.REFUNDED:
                update_callback_record(
                    callback_record,
                    MPesaCallback.Status.PROCESSED
                )

                return {
                    'message': 'Payment has already been refunded.',
                    'status_code': 200,
                }

            locked_payment.status = Payment.Status.FAILED
            locked_payment.reconciliation_required = False

            locked_payment.result_description = str(
                query_result.get(
                    'ResultDesc',
                    result_description
                )
            )

            locked_payment.save(update_fields=[
                'status',
                'reconciliation_required',
                'result_description',
                'updated_at',
            ])

        update_callback_record(
            callback_record,
            MPesaCallback.Status.PROCESSED
        )

        logger.info(
            'Daraja and callback confirmed payment %s as failed.',
            payment.id
        )

        return {
            'message': 'Daraja verified that the payment failed.',
            'status_code': 200,
        }

    # --------------------------------------------------
    # 9. Validate successful callback metadata
    # --------------------------------------------------

    metadata = get_callback_metadata(callback)

    amount_value = metadata.get('Amount')
    receipt_number = metadata.get('MpesaReceiptNumber')
    phone_value = metadata.get('PhoneNumber')

    if (
        amount_value is None
        or not receipt_number
        or phone_value is None
    ):
        description = (
            'Successful callback did not contain all required payment metadata.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            description
        )

        return {
            'message': 'Payment metadata is incomplete.',
            'status_code': 400,
        }

    try:
        callback_amount = Decimal(str(amount_value))

    except (InvalidOperation, ValueError, TypeError):
        description = (
            'Successful callback contained an invalid payment amount.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            description
        )

        return {
            'message': 'Invalid callback amount.',
            'status_code': 400,
        }

    callback_phone = normalize_mpesa_phone(phone_value)
    stored_phone = normalize_mpesa_phone(payment.phone_number)

    if callback_amount != payment.amount:
        description = (
            'Callback payment amount does not match the requested amount.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            description
        )

        return {
            'message': 'Payment amount mismatch.',
            'status_code': 400,
        }

    if callback_phone != stored_phone:
        description = (
            'Callback phone number does not match the requested phone number.'
        )

        flag_payment_for_reconciliation(payment.id, description)

        update_callback_record(
            callback_record,
            MPesaCallback.Status.FAILED,
            description
        )

        return {
            'message': 'Payment phone number mismatch.',
            'status_code': 400,
        }

    # --------------------------------------------------
    # 10. Complete the payment transactionally
    # --------------------------------------------------

    with transaction.atomic():

        locked_payment = (
            Payment.objects
            .select_for_update()
            .filter(pk=payment.id)
            .first()
        )

        if locked_payment is None:
            update_callback_record(
                callback_record,
                MPesaCallback.Status.RECEIVED,
                'Payment not found during final verification.'
            )

            return {
                'message': 'Payment not found.',
                'status_code': 404,
            }

        if locked_payment.status == Payment.Status.COMPLETED:
            update_callback_record(
                callback_record,
                MPesaCallback.Status.PROCESSED
            )

            return {
                'message': 'Payment already processed.',
                'status_code': 200,
            }

        if locked_payment.status == Payment.Status.REFUNDED:
            update_callback_record(
                callback_record,
                MPesaCallback.Status.PROCESSED
            )

            return {
                'message': 'Payment has already been refunded.',
                'status_code': 200,
            }

        # Recheck identifiers after acquiring the database lock.
        if (
            locked_payment.checkout_request_id != checkout_request_id
            or (
                locked_payment.merchant_request_id
                and locked_payment.merchant_request_id != merchant_request_id
            )
        ):
            description = (
                'Payment identifiers changed during callback verification.'
            )

            locked_payment.reconciliation_required = True
            locked_payment.result_description = description

            locked_payment.save(update_fields=[
                'reconciliation_required',
                'result_description',
                'updated_at',
            ])

            update_callback_record(
                callback_record,
                MPesaCallback.Status.FAILED,
                description
            )

            return {
                'message': (
                    'Payment identifiers changed during verification.'
                ),
                'status_code': 400,
            }

        # Prevent the same receipt from being assigned to another payment.
        duplicate_receipt = Payment.objects.filter(
            transaction_reference=str(receipt_number)
        ).exclude(
            pk=locked_payment.pk
        ).exists()

        if duplicate_receipt:
            description = (
                'M-Pesa receipt is already assigned to another payment.'
            )

            locked_payment.reconciliation_required = True
            locked_payment.result_description = description

            locked_payment.save(update_fields=[
                'reconciliation_required',
                'result_description',
                'updated_at',
            ])

            update_callback_record(
                callback_record,
                MPesaCallback.Status.FAILED,
                description
            )

            return {
                'message': 'This M-Pesa receipt has already been used.',
                'status_code': 409,
            }

        locked_payment.status = Payment.Status.COMPLETED
        locked_payment.reconciliation_required = False

        locked_payment.transaction_reference = str(receipt_number)
        locked_payment.result_description = str(result_description)
        locked_payment.paid_at = timezone.now()

        locked_payment.save(update_fields=[
            'status',
            'reconciliation_required',
            'transaction_reference',
            'result_description',
            'paid_at',
            'updated_at',
        ])

        update_callback_record(
            callback_record,
            MPesaCallback.Status.PROCESSED
        )

    logger.info(
        'Payment %s completed after Daraja verification.',
        payment.id
    )

    return {
        'message': 'Payment completed successfully.',
        'status_code': 200,
    }
