
import base64
import logging
import requests

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone


logger = logging.getLogger(__name__)


class DarajaError(Exception):
    """Raised when communication with Daraja fails."""


class DarajaUncertainError(DarajaError):
    """
    Raised when an STK Push request may have reached Safaricom,
    but its outcome cannot be confirmed.
    """

    def __init__(self, message, payment_id):
        super().__init__(message)
        self.payment_id = payment_id

def get_daraja_base_url():
    """
    Return the appropriate Daraja API base URL.
    """

    environment = getattr(
        settings,
        'MPESA_ENVIRONMENT',
        'sandbox'
    ).lower()

    if environment == 'sandbox':
        return 'https://sandbox.safaricom.co.ke'

    if environment == 'production':
        return 'https://api.safaricom.co.ke'

    raise DarajaError(
        'Invalid M-Pesa environment configuration.'
    )


def get_access_token():
    """
    Generate or retrieve a cached Daraja OAuth access token.
    """

    cached_token = cache.get('daraja_access_token')

    if cached_token:
        return cached_token

    consumer_key = getattr(
        settings,
        'MPESA_CONSUMER_KEY',
        None
    )

    consumer_secret = getattr(
        settings,
        'MPESA_CONSUMER_SECRET',
        None
    )

    if not consumer_key or not consumer_secret:
        raise DarajaError(
            'Daraja Consumer Key or Consumer Secret is missing.'
        )

    url = (
        f'{get_daraja_base_url()}'
        '/oauth/v1/generate'
    )

    try:
        response = requests.get(
            url,
            params={
                'grant_type': 'client_credentials'
            },
            auth=(
                consumer_key,
                consumer_secret
            ),
            timeout=30
        )

        if not response.ok:
            logger.error(
                'Daraja OAuth HTTP error. '
                'HTTP status: %s, response: %s',
                response.status_code,
                response.text[:1000]
            )

            raise DarajaError(
                f'Daraja authentication failed '
                f'(HTTP {response.status_code}).'
            )

        try:
            data = response.json()
        except ValueError as exc:
            logger.error(
                'Daraja OAuth returned invalid JSON. '
                'HTTP status: %s, response: %s',
                response.status_code,
                response.text[:1000]
            )
            raise DarajaError(
                'Daraja returned an unreadable authentication response.'
            ) from exc

        if not isinstance(data, dict):
            raise DarajaError(
                'Daraja returned an invalid authentication response.'
            )

        access_token = data.get('access_token')

        if not access_token:
            logger.error(
                'Daraja OAuth response did not contain an access token.'
            )
            raise DarajaError(
                'Daraja did not return an access token.'
            )

        expires_in = int(
            data.get('expires_in', 3600)
        )

        cache.set(
            'daraja_access_token',
            access_token,
            timeout=max(expires_in - 60, 1)
        )

        return access_token

    except requests.exceptions.RequestException as exc:
        logger.exception(
            'Unable to communicate with Daraja OAuth service.'
        )

        raise DarajaError(
            'Unable to communicate with the Daraja authentication service.'
        ) from exc

    except (ValueError, TypeError) as exc:
        raise DarajaError(
            'Invalid response received from Daraja authentication service.'
        ) from exc


def query_stk_push(checkout_request_id):
    """
    Query Daraja for the result of an existing STK Push request.

    This function returns Daraja's response. The caller must
    inspect ResultCode and must not assume that an accepted
    query request means the payment succeeded.
    """

    shortcode = getattr(
        settings,
        'MPESA_SHORTCODE',
        None
    )

    passkey = getattr(
        settings,
        'MPESA_PASSKEY',
        None
    )

    if not shortcode or not passkey:
        raise DarajaError(
            'M-Pesa shortcode or passkey is not configured.'
        )

    if not checkout_request_id:
        raise DarajaError(
            'CheckoutRequestID is required.'
        )

    access_token = get_access_token()

    timestamp = timezone.localtime().strftime(
        '%Y%m%d%H%M%S'
    )

    password_string = (
        f'{shortcode}{passkey}{timestamp}'
    )

    password = base64.b64encode(
        password_string.encode('utf-8')
    ).decode('utf-8')

    payload = {
        'BusinessShortCode': shortcode,
        'Password': password,
        'Timestamp': timestamp,
        'CheckoutRequestID': checkout_request_id,
    }

    headers = {
        'Authorization': f'Bearer {access_token}',
        'Content-Type': 'application/json',
    }

    url = (
        f'{get_daraja_base_url()}'
        '/mpesa/stkpushquery/v1/query'
    )

    try:
        response = requests.post(
            url,
            json=payload,
            headers=headers,
            timeout=30
        )

    except requests.exceptions.Timeout as exc:
        logger.error(
            'Daraja STK Query timed out. '
            'Checkout Request ID: %s',
            checkout_request_id
        )

        raise DarajaError(
            'Daraja STK Query timed out. Try checking again later.'
        ) from exc

    except requests.exceptions.RequestException as exc:
        logger.exception(
            'Daraja STK Query network error. '
            'Checkout Request ID: %s',
            checkout_request_id
        )

        raise DarajaError(
            'Unable to communicate with Daraja STK Query service.'
        ) from exc

    # Inspect HTTP errors before attempting JSON parsing.
    if not response.ok:
        logger.error(
            'Daraja STK Query HTTP error. '
            'Checkout Request ID: %s, '
            'HTTP status: %s, response: %s',
            checkout_request_id,
            response.status_code,
            response.text[:1000]
        )

        raise DarajaError(
            f'Daraja STK Query returned HTTP '
            f'{response.status_code}. Check server logs.'
        )

    try:
        data = response.json()

    except ValueError as exc:
        logger.error(
            'Daraja STK Query returned invalid JSON. '
            'Checkout Request ID: %s, response: %s',
            checkout_request_id,
            response.text[:1000]
        )

        raise DarajaError(
            'Daraja returned an unreadable STK Query response.'
        ) from exc

    if not isinstance(data, dict):
        logger.error(
            'Daraja STK Query returned an unexpected response type.'
        )

        raise DarajaError(
            'Daraja returned an invalid STK Push query response.'
        )

    response_code = str(
        data.get('ResponseCode', '')
    )

    if response_code != '0':
        description = data.get(
            'errorMessage',
            data.get(
                'ResponseDescription',
                'Daraja rejected the STK Push query.'
            )
        )

        logger.warning(
            'Daraja STK Query rejected. '
            'Checkout Request ID: %s, '
            'ResponseCode: %s, description: %s',
            checkout_request_id,
            response_code,
            str(description)[:500]
        )

        raise DarajaError(
            str(description)
        )

    logger.info(
        'Daraja STK Query request accepted. '
        'Checkout Request ID: %s',
        checkout_request_id
    )

    return data
