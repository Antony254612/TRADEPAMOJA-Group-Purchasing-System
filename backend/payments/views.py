
import hashlib
import json
import logging

from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import MPesaCallback
from .serializers import MPesaPaymentInitiationSerializer
from .services import initiate_mpesa_stk_push
from .daraja import DarajaError, query_stk_push
from .callbacks import process_mpesa_callback


logger = logging.getLogger(__name__)


class MPesaSTKPushView(APIView):
    """
    Allow authenticated traders to initiate M-Pesa STK Push payments.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request):

        serializer = MPesaPaymentInitiationSerializer(
            data=request.data,
            context={'request': request}
        )

        serializer.is_valid(raise_exception=True)

        allocation = serializer.validated_data['allocation']

        try:
            result = initiate_mpesa_stk_push(
                allocation_id=allocation.id,
                trader=request.user,
                amount=serializer.validated_data['amount'],
                phone_number=serializer.validated_data['phone_number']
            )

        except DarajaError as exc:
            logger.warning(
                'STK Push initiation failed for trader %s: %s',
                request.user.id,
                str(exc)
            )

            return Response(
                {'detail': str(exc)},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            result,
            status=status.HTTP_202_ACCEPTED
        )


@csrf_exempt
@require_POST
def mpesa_callback(request):
    """
    Receive and persist Daraja STK Push callbacks.

    Callback verification and payment updates are delegated
    to the reusable callback processor.
    """

    # --------------------------------------------------
    # 1. Validate incoming JSON
    # --------------------------------------------------

    try:
        payload = json.loads(request.body)

    except (ValueError, UnicodeDecodeError):
        logger.warning(
            'Received invalid JSON from M-Pesa callback.'
        )

        return JsonResponse(
            {'message': 'Invalid callback payload.'},
            status=400
        )

    if not isinstance(payload, dict):
        return JsonResponse(
            {'message': 'Invalid callback structure.'},
            status=400
        )

    body = payload.get('Body')

    if not isinstance(body, dict):
        return JsonResponse(
            {'message': 'Invalid callback structure.'},
            status=400
        )

    callback = body.get('stkCallback')

    if not isinstance(callback, dict):
        return JsonResponse(
            {'message': 'Missing STK callback data.'},
            status=400
        )

    checkout_request_id = callback.get('CheckoutRequestID')
    merchant_request_id = callback.get('MerchantRequestID')
    callback_result_code = callback.get('ResultCode')

    if not checkout_request_id or callback_result_code is None:
        return JsonResponse(
            {'message': 'Missing callback identifiers.'},
            status=400
        )

    try:
        int(callback_result_code)

    except (ValueError, TypeError):
        return JsonResponse(
            {'message': 'Invalid callback result code.'},
            status=400
        )

    # --------------------------------------------------
    # 2. Generate a unique fingerprint for the payload
    # --------------------------------------------------

    payload_string = json.dumps(
        payload,
        sort_keys=True,
        separators=(',', ':')
    )

    payload_hash = hashlib.sha256(
        payload_string.encode('utf-8')
    ).hexdigest()

    # --------------------------------------------------
    # 3. Persist the callback before processing it
    # --------------------------------------------------

    try:
        with transaction.atomic():

            callback_record, created = (
                MPesaCallback.objects.get_or_create(
                    payload_hash=payload_hash,
                    defaults={
                        'checkout_request_id': checkout_request_id,
                        'merchant_request_id': merchant_request_id or '',
                        'payload': payload,
                        'status': MPesaCallback.Status.RECEIVED,
                    }
                )
            )

    except IntegrityError:
        # Another request may have inserted the same callback
        # between our initial lookup and database insertion.
        callback_record = MPesaCallback.objects.get(
            payload_hash=payload_hash
        )

        created = False

    if not created:
        logger.info(
            'Duplicate M-Pesa callback received for CheckoutRequestID %s.',
            checkout_request_id
        )
    else:
        logger.info(
            'Persisted M-Pesa callback for CheckoutRequestID %s.',
            checkout_request_id
        )

    # --------------------------------------------------
    # 4. Avoid processing an already completed callback
    # --------------------------------------------------

    if callback_record.status == MPesaCallback.Status.PROCESSED:
        return JsonResponse({
            'message': 'Callback has already been processed.'
        })

    # --------------------------------------------------
    # 5. Process the stored callback
    # --------------------------------------------------

    try:
        result = process_mpesa_callback(
            callback_record,
            query_function=query_stk_push
        )

    except Exception:
        logger.exception(
            'Unexpected error while processing M-Pesa callback %s.',
            callback_record.id
        )

        return JsonResponse(
            {
                'message': (
                    'Callback was received and stored, '
                    'but processing encountered an unexpected error.'
                )
            },
            status=500
        )

    return JsonResponse(
        {'message': result['message']},
        status=result['status_code']
    )
