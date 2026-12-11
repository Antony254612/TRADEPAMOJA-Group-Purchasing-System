
import json
from datetime import timedelta
from decimal import Decimal
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from rest_framework.test import APIClient

from accounts.models import User
from suppliers.models import SupplierProfile
from products.models import Product
from purchasing.models import (
    PurchasingGroup,
    GroupProduct,
    GroupMembership,
)
from orders.models import Order, OrderAllocation
from payments.models import Payment, MPesaCallback
from payments.daraja import DarajaError, DarajaUncertainError
from payments.services import (
    initiate_mpesa_stk_push,
    retry_pending_mpesa_callbacks,
)


class MPesaCallbackTests(TestCase):
    """
    Tests for asynchronous M-Pesa callback persistence and processing.

    All Daraja requests are mocked.
    No real Safaricom requests or payments are made.
    """

    def setUp(self):
        self.client = APIClient()

        self.trader = User.objects.create_user(
            username='test_trader',
            email='trader@example.com',
            password='TestPassword123!',
            role=User.Role.TRADER
        )

        self.supplier_user = User.objects.create_user(
            username='test_supplier',
            email='supplier@example.com',
            password='TestPassword123!',
            role=User.Role.SUPPLIER
        )

        self.supplier = SupplierProfile.objects.create(
            user=self.supplier_user,
            business_name='Test Wholesale Business',
            business_description='Test supplier for payments.',
            contact_person='Test Contact',
            phone_number='0712345678',
            business_email='business@example.com',
            location='Kisii, Kenya',
            is_verified=True
        )

        self.product = Product.objects.create(
            supplier=self.supplier,
            name='Test Maize Flour',
            description='Test product',
            category=Product.Category.FOOD,
            unit='Bale',
            minimum_order_quantity=1,
            wholesale_price=Decimal('100.00'),
            is_available=True
        )

        self.group = PurchasingGroup.objects.create(
            created_by=self.trader,
            supplier=self.supplier,
            product=self.product,
            title='Test Purchasing Group',
            description='Group for payment testing.',
            target_quantity=10,
            closing_date=timezone.now() + timedelta(days=7),
            status=PurchasingGroup.Status.CONFIRMED
        )

        self.group_product = GroupProduct.objects.create(
            purchasing_group=self.group,
            product=self.product,
            target_quantity=10,
            unit_price=Decimal('100.00'),
            minimum_order_quantity=1
        )

        self.membership = GroupMembership.objects.create(
            purchasing_group=self.group,
            trader=self.trader,
            quantity=1,
            status=GroupMembership.Status.ACTIVE
        )

        self.order = Order.objects.create(
            purchasing_group=self.group,
            supplier=self.supplier,
            total_amount=Decimal('100.00'),
            status=Order.Status.CONFIRMED,
            supplier_approved_at=timezone.now()
        )

        self.allocation = OrderAllocation.objects.create(
            order=self.order,
            membership=self.membership,
            product_cost=Decimal('100.00'),
            shared_expense=Decimal('0.00'),
            total_amount_due=Decimal('100.00')
        )

        self.checkout_request_id = 'ws_CO_TEST123456'
        self.merchant_request_id = 'merchant_TEST123'

        self.payment = Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('100.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.PENDING,
            phone_number='254712345678',
            checkout_request_id=self.checkout_request_id,
            merchant_request_id=self.merchant_request_id
        )

        self.callback_url = reverse('mpesa-callback')

    # --------------------------------------------------
    # Helpers
    # --------------------------------------------------

    def make_callback_payload(
        self,
        result_code=0,
        amount=100,
        receipt='TESTRECEIPT123',
        phone='254712345678',
        include_metadata=True
    ):
        callback = {
            'MerchantRequestID': self.merchant_request_id,
            'CheckoutRequestID': self.checkout_request_id,
            'ResultCode': result_code,
            'ResultDesc': 'Test transaction result'
        }

        if include_metadata:
            callback['CallbackMetadata'] = {
                'Item': [
                    {'Name': 'Amount', 'Value': amount},
                    {'Name': 'MpesaReceiptNumber', 'Value': receipt},
                    {'Name': 'PhoneNumber', 'Value': phone}
                ]
            }

        return {
            'Body': {
                'stkCallback': callback
            }
        }

    def make_query_result(self, result_code=0):
        return {
            'ResponseCode': '0',
            'ResponseDescription': (
                'The service request has been accepted successfully'
            ),
            'MerchantRequestID': self.merchant_request_id,
            'CheckoutRequestID': self.checkout_request_id,
            'ResultCode': str(result_code),
            'ResultDesc': 'Test transaction result'
        }

    def send_callback(self, payload):
        return self.client.post(
            self.callback_url,
            data=json.dumps(payload),
            content_type='application/json'
        )

    def make_callback_due(self, callback_record):
        callback_record.next_attempt_at = (
            timezone.now() - timedelta(minutes=1)
        )
        callback_record.save(update_fields=['next_attempt_at'])

    def process_callback(self, query_result=None):
        """
        Run the background retry service against the stored callback.
        """
        if query_result is None:
            query_result = self.make_query_result()

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.make_callback_due(callback_record)

        with patch(
            'payments.services.query_stk_push',
            return_value=query_result
        ) as mock_query:
            retry_pending_mpesa_callbacks(
                self.checkout_request_id
            )

        return mock_query

    # --------------------------------------------------
    # Test 1: Callback endpoint persists without processing
    # --------------------------------------------------

    def test_callback_is_persisted_without_synchronous_processing(self):
        response = self.send_callback(
            self.make_callback_payload()
        )

        self.assertEqual(response.status_code, 200)

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.RECEIVED
        )

        self.assertEqual(callback_record.attempt_count, 0)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertIsNone(
            self.payment.transaction_reference
        )

    # --------------------------------------------------
    # Test 2: Successful payment
    # --------------------------------------------------

    def test_successful_payment_completes_after_background_verification(self):
        response = self.send_callback(
            self.make_callback_payload()
        )

        self.assertEqual(response.status_code, 200)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        mock_query = self.process_callback()

        self.payment.refresh_from_db()

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

        self.assertEqual(
            self.payment.transaction_reference,
            'TESTRECEIPT123'
        )

        self.assertIsNotNone(self.payment.paid_at)

        self.assertFalse(
            self.payment.reconciliation_required
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.PROCESSED
        )

        self.assertIsNotNone(callback_record.processed_at)

        mock_query.assert_called_once_with(
            self.checkout_request_id
        )

    # --------------------------------------------------
    # Test 3: Failed payment
    # --------------------------------------------------

    def test_failed_payment_is_marked_failed_after_verification(self):
        response = self.send_callback(
            self.make_callback_payload(
                result_code=1032,
                include_metadata=False
            )
        )

        self.assertEqual(response.status_code, 200)

        self.process_callback(
            self.make_query_result(result_code=1032)
        )

        self.payment.refresh_from_db()

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            self.payment.status,
            Payment.Status.FAILED
        )

        self.assertIsNone(
            self.payment.transaction_reference
        )

        self.assertIsNone(self.payment.paid_at)

        self.assertFalse(
            self.payment.reconciliation_required
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.PROCESSED
        )

    # --------------------------------------------------
    # Test 4: Inconsistent callback and query results
    # --------------------------------------------------

    def test_inconsistent_results_keep_payment_pending(self):
        response = self.send_callback(
            self.make_callback_payload(result_code=0)
        )

        self.assertEqual(response.status_code, 200)

        self.process_callback(
            self.make_query_result(result_code=1032)
        )

        self.payment.refresh_from_db()

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertTrue(
            self.payment.reconciliation_required
        )

        self.assertIsNone(
            self.payment.transaction_reference
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.RECEIVED
        )

        self.assertTrue(callback_record.last_error)

    # --------------------------------------------------
    # Test 5: Duplicate callback
    # --------------------------------------------------

    def test_duplicate_callback_does_not_create_duplicate_records(self):
        payload = self.make_callback_payload()

        first_response = self.send_callback(payload)
        second_response = self.send_callback(payload)

        self.assertEqual(first_response.status_code, 200)
        self.assertEqual(second_response.status_code, 200)

        self.assertEqual(
            MPesaCallback.objects.filter(
                checkout_request_id=self.checkout_request_id
            ).count(),
            1
        )

        self.process_callback()

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

        first_paid_at = self.payment.paid_at

        third_response = self.send_callback(payload)

        self.assertEqual(third_response.status_code, 200)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

        self.assertEqual(
            self.payment.paid_at,
            first_paid_at
        )

        self.assertEqual(
            MPesaCallback.objects.filter(
                checkout_request_id=self.checkout_request_id
            ).count(),
            1
        )

    # --------------------------------------------------
    # Test 6: Missing callback metadata
    # --------------------------------------------------

    def test_missing_metadata_keeps_payment_pending_and_flags_reconciliation(self):
        response = self.send_callback(
            self.make_callback_payload(
                include_metadata=False
            )
        )

        self.assertEqual(response.status_code, 200)

        self.process_callback()

        self.payment.refresh_from_db()

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertTrue(
            self.payment.reconciliation_required
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.FAILED
        )

    # --------------------------------------------------
    # Test 7: Incorrect payment amount
    # --------------------------------------------------

    def test_incorrect_amount_keeps_payment_pending(self):
        response = self.send_callback(
            self.make_callback_payload(amount=150)
        )

        self.assertEqual(response.status_code, 200)

        self.process_callback()

        self.payment.refresh_from_db()

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertTrue(
            self.payment.reconciliation_required
        )

        self.assertIsNone(
            self.payment.transaction_reference
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.FAILED
        )

    # --------------------------------------------------
    # Test 8: Incorrect phone number
    # --------------------------------------------------

    def test_incorrect_phone_keeps_payment_pending(self):
        response = self.send_callback(
            self.make_callback_payload(
                phone='254722222222'
            )
        )

        self.assertEqual(response.status_code, 200)

        self.process_callback()

        self.payment.refresh_from_db()

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertTrue(
            self.payment.reconciliation_required
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.FAILED
        )

    # --------------------------------------------------
    # Test 9: Kenyan phone number normalization
    # --------------------------------------------------

    def test_phone_number_with_leading_zero_matches_stored_phone(self):
        response = self.send_callback(
            self.make_callback_payload(
                phone='0712345678'
            )
        )

        self.assertEqual(response.status_code, 200)

        self.process_callback()

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

    # --------------------------------------------------
    # Test 10: Unknown checkout request
    # --------------------------------------------------

    def test_unknown_checkout_request_is_marked_unmatched_by_worker(self):
        payload = self.make_callback_payload()

        payload['Body']['stkCallback'][
            'CheckoutRequestID'
        ] = 'UNKNOWN_CHECKOUT_ID'

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 200)

        callback_record = MPesaCallback.objects.get(
            checkout_request_id='UNKNOWN_CHECKOUT_ID'
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.RECEIVED
        )

        callback_record.next_attempt_at = (
            timezone.now() - timedelta(minutes=1)
        )
        callback_record.save(update_fields=['next_attempt_at'])

        with patch(
            'payments.services.query_stk_push'
        ) as mock_query:
            retry_pending_mpesa_callbacks(
                'UNKNOWN_CHECKOUT_ID'
            )

        callback_record.refresh_from_db()

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.UNMATCHED
        )

        self.assertIsNotNone(callback_record.received_at)

        mock_query.assert_not_called()

    # --------------------------------------------------
    # Test 11: Early callback
    # --------------------------------------------------

    @patch('payments.services.query_stk_push')
    def test_early_callback_is_retried_after_payment_identifiers_are_saved(
        self,
        mock_query
    ):
        self.payment.checkout_request_id = None
        self.payment.save(update_fields=['checkout_request_id'])

        response = self.send_callback(
            self.make_callback_payload()
        )

        self.assertEqual(response.status_code, 200)

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.RECEIVED
        )

        self.payment.checkout_request_id = self.checkout_request_id
        self.payment.save(update_fields=['checkout_request_id'])

        mock_query.return_value = self.make_query_result()

        callback_record.next_attempt_at = (
            timezone.now() - timedelta(minutes=1)
        )
        callback_record.save(update_fields=['next_attempt_at'])

        retry_pending_mpesa_callbacks(
            self.checkout_request_id
        )

        self.payment.refresh_from_db()
        callback_record.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

        self.assertEqual(
            self.payment.transaction_reference,
            'TESTRECEIPT123'
        )

        self.assertIsNotNone(self.payment.paid_at)

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.PROCESSED
        )

        mock_query.assert_called_once_with(
            self.checkout_request_id
        )

    # --------------------------------------------------
    # Test 12: Daraja query unavailable
    # --------------------------------------------------

    @patch(
        'payments.services.query_stk_push',
        side_effect=DarajaError('Daraja temporarily unavailable')
    )
    def test_daraja_query_failure_keeps_payment_pending(
        self,
        mock_query
    ):
        response = self.send_callback(
            self.make_callback_payload()
        )

        self.assertEqual(response.status_code, 200)

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.make_callback_due(callback_record)

        retry_pending_mpesa_callbacks(
            self.checkout_request_id
        )

        self.payment.refresh_from_db()
        callback_record.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertTrue(
            self.payment.reconciliation_required
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.RECEIVED
        )

        self.assertTrue(callback_record.last_error)

        self.assertGreater(
            callback_record.next_attempt_at,
            timezone.now()
        )

        mock_query.assert_called_once_with(
            self.checkout_request_id
        )

    # --------------------------------------------------
    # Test 13: Management command retries callback
    # --------------------------------------------------

    @patch(
        'payments.services.query_stk_push',
        side_effect=DarajaError('Daraja temporarily unavailable')
    )
    def test_management_command_retries_callback_after_query_failure(
        self,
        mock_initial_query
    ):
        response = self.send_callback(
            self.make_callback_payload()
        )

        self.assertEqual(response.status_code, 200)

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.make_callback_due(callback_record)

        retry_pending_mpesa_callbacks(
            self.checkout_request_id
        )

        self.payment.refresh_from_db()
        callback_record.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.RECEIVED
        )

        mock_initial_query.assert_called_once_with(
            self.checkout_request_id
        )

        callback_record.next_attempt_at = (
            timezone.now() - timedelta(minutes=1)
        )
        callback_record.save(update_fields=['next_attempt_at'])

        with patch(
            'payments.services.query_stk_push',
            return_value=self.make_query_result()
        ) as mock_retry_query:
            call_command(
                'retry_mpesa_callbacks',
                stdout=StringIO()
            )

        self.payment.refresh_from_db()
        callback_record.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.PROCESSED
        )

        mock_retry_query.assert_called_once_with(
            self.checkout_request_id
        )

    # --------------------------------------------------
    # Test 14: Retry backoff
    # --------------------------------------------------

    @patch(
        'payments.services.query_stk_push',
        side_effect=DarajaError('Daraja temporarily unavailable')
    )
    def test_callback_retry_uses_exponential_backoff(
        self,
        mock_query
    ):
        self.send_callback(
            self.make_callback_payload()
        )

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.make_callback_due(callback_record)

        before_attempt = timezone.now()

        retry_pending_mpesa_callbacks(
            self.checkout_request_id
        )

        callback_record.refresh_from_db()

        self.assertEqual(callback_record.attempt_count, 1)

        expected_earliest = before_attempt + timedelta(minutes=1)

        self.assertGreaterEqual(
            callback_record.next_attempt_at,
            expected_earliest - timedelta(seconds=2)
        )

        mock_query.assert_called_once()

    # --------------------------------------------------
    # Test 15: Duplicate transaction receipt
    # --------------------------------------------------

    def test_transaction_reference_must_be_unique(self):
        another_payment = Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('50.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.PENDING,
            phone_number='254712345678'
        )

        self.payment.refresh_from_db()

        self.assertIsNone(self.payment.transaction_reference)
        self.assertIsNone(another_payment.transaction_reference)

        self.payment.transaction_reference = 'UNIQUE_RECEIPT123'
        self.payment.save(update_fields=['transaction_reference'])

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Payment.objects.create(
                    order=self.order,
                    allocation=self.allocation,
                    trader=self.trader,
                    amount=Decimal('50.00'),
                    payment_method=Payment.Method.MPESA,
                    status=Payment.Status.COMPLETED,
                    transaction_reference='UNIQUE_RECEIPT123'
                )

    # --------------------------------------------------
    # Test 16: Receipt already used by another payment
    # --------------------------------------------------

    def test_callback_cannot_reuse_an_existing_receipt(self):
        Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('50.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.COMPLETED,
            transaction_reference='TESTRECEIPT123',
            phone_number='254712345678'
        )

        response = self.send_callback(
            self.make_callback_payload()
        )

        self.assertEqual(response.status_code, 200)

        self.process_callback()

        self.payment.refresh_from_db()

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertTrue(
            self.payment.reconciliation_required
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.FAILED
        )


class MPesaSTKPushAPITests(TestCase):
    """
    Tests for M-Pesa STK Push initiation.

    Daraja requests are mocked.
    No real payments are initiated.
    """

    def setUp(self):
        self.client = APIClient()

        self.trader = User.objects.create_user(
            username='stk_trader',
            email='stk_trader@example.com',
            password='TestPassword123!',
            role=User.Role.TRADER
        )

        self.other_trader = User.objects.create_user(
            username='other_stk_trader',
            email='other_trader@example.com',
            password='TestPassword123!',
            role=User.Role.TRADER
        )

        self.supplier_user = User.objects.create_user(
            username='stk_supplier',
            email='stk_supplier@example.com',
            password='TestPassword123!',
            role=User.Role.SUPPLIER
        )

        self.supplier = SupplierProfile.objects.create(
            user=self.supplier_user,
            business_name='STK Test Wholesale',
            business_description='Supplier for STK tests.',
            contact_person='Test Contact',
            phone_number='0712345678',
            business_email='stk_business@example.com',
            location='Kisii, Kenya',
            is_verified=True
        )

        self.product = Product.objects.create(
            supplier=self.supplier,
            name='STK Test Product',
            description='Product for STK tests.',
            category=Product.Category.FOOD,
            unit='Bale',
            minimum_order_quantity=1,
            wholesale_price=Decimal('100.00'),
            is_available=True
        )

        self.group = PurchasingGroup.objects.create(
            created_by=self.trader,
            supplier=self.supplier,
            product=self.product,
            title='STK Test Group',
            description='Group for STK API testing.',
            target_quantity=10,
            closing_date=timezone.now() + timedelta(days=7),
            status=PurchasingGroup.Status.CONFIRMED
        )

        self.group_product = GroupProduct.objects.create(
            purchasing_group=self.group,
            product=self.product,
            target_quantity=10,
            unit_price=Decimal('100.00'),
            minimum_order_quantity=1
        )

        self.membership = GroupMembership.objects.create(
            purchasing_group=self.group,
            trader=self.trader,
            quantity=1,
            status=GroupMembership.Status.ACTIVE
        )

        self.order = Order.objects.create(
            purchasing_group=self.group,
            supplier=self.supplier,
            total_amount=Decimal('200.00'),
            status=Order.Status.CONFIRMED,
            supplier_approved_at=timezone.now()
        )

        self.allocation = OrderAllocation.objects.create(
            order=self.order,
            membership=self.membership,
            product_cost=Decimal('100.00'),
            shared_expense=Decimal('0.00'),
            total_amount_due=Decimal('100.00')
        )

        self.url = reverse('mpesa-stk-push')

    # --------------------------------------------------
    # Test 17: Transaction description
    # --------------------------------------------------

    @override_settings(
        MPESA_ENVIRONMENT='sandbox',
        MPESA_SHORTCODE='174379',
        MPESA_PASSKEY='test-passkey',
        MPESA_CALLBACK_URL='https://example.test/api/payments/mpesa/callback/',
    )
    @patch('payments.services.get_access_token', return_value='test-token')
    @patch('payments.services.requests.post')
    def test_stk_push_uses_short_transaction_description(
        self,
        mock_post,
        mock_get_access_token
    ):
        mock_post.return_value.ok = True
        mock_post.return_value.status_code = 200
        mock_post.return_value.json.return_value = {
            'ResponseCode': '0',
            'CheckoutRequestID': 'ws_CO_TEST123',
            'MerchantRequestID': 'merchant_TEST123',
            'ResponseDescription': 'Accepted'
        }

        initiate_mpesa_stk_push(
            allocation_id=self.allocation.id,
            trader=self.trader,
            amount=Decimal('50.00'),
            phone_number='254712345678'
        )

        payload = mock_post.call_args.kwargs['json']

        self.assertEqual(
            payload['TransactionDesc'],
            'TradePamoja'
        )

        self.assertLessEqual(
            len(payload['TransactionDesc']),
            13
        )

        mock_get_access_token.assert_called_once()

    # --------------------------------------------------
    # Test 18: Successful STK Push API
    # --------------------------------------------------

    @patch('payments.views.initiate_mpesa_stk_push')
    def test_trader_can_initiate_stk_push(self, mock_initiate):
        self.client.force_authenticate(user=self.trader)

        mock_initiate.return_value = {
            'payment_id': 1,
            'checkout_request_id': 'ws_CO_TEST123',
            'merchant_request_id': 'merchant_TEST123',
            'status': 'PENDING',
            'reconciliation_required': False,
            'message': 'STK Push request accepted.'
        }

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '50.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 202)

        self.assertEqual(
            response.data['payment_id'],
            1
        )

        mock_initiate.assert_called_once_with(
            allocation_id=self.allocation.id,
            trader=self.trader,
            amount=Decimal('50.00'),
            phone_number='254712345678'
        )

    # --------------------------------------------------
    # Test 19: Uncertain STK Push outcome
    # --------------------------------------------------

    @patch(
        'payments.views.initiate_mpesa_stk_push',
        side_effect=DarajaUncertainError(
            'The STK Push response could not be confirmed.',
            987
        )
    )
    def test_uncertain_stk_push_returns_accepted_with_reconciliation_warning(
        self,
        mock_initiate
    ):
        self.client.force_authenticate(user=self.trader)

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '50.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 202)

        self.assertEqual(
            response.data['payment_id'],
            987
        )

        self.assertEqual(
            response.data['status'],
            Payment.Status.PENDING
        )

        self.assertTrue(
            response.data['reconciliation_required']
        )

        self.assertIn(
            'Do not initiate another payment',
            response.data['detail']
        )

        mock_initiate.assert_called_once()

    # --------------------------------------------------
    # Test 20: Anonymous user
    # --------------------------------------------------

    def test_anonymous_user_cannot_initiate_stk_push(self):
        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '50.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 401)

    # --------------------------------------------------
    # Test 21: Supplier cannot initiate
    # --------------------------------------------------

    def test_supplier_cannot_initiate_stk_push(self):
        self.client.force_authenticate(user=self.supplier_user)

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '50.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 400)

    # --------------------------------------------------
    # Test 22: Trader cannot pay another trader's allocation
    # --------------------------------------------------

    def test_trader_cannot_pay_another_traders_allocation(self):
        other_membership = GroupMembership.objects.create(
            purchasing_group=self.group,
            trader=self.other_trader,
            quantity=1,
            status=GroupMembership.Status.ACTIVE
        )

        other_allocation = OrderAllocation.objects.create(
            order=self.order,
            membership=other_membership,
            product_cost=Decimal('100.00'),
            shared_expense=Decimal('0.00'),
            total_amount_due=Decimal('100.00')
        )

        self.client.force_authenticate(user=self.trader)

        response = self.client.post(
            self.url,
            {
                'allocation_id': other_allocation.id,
                'amount': '50.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 400)

    # --------------------------------------------------
    # Test 23: Invalid phone number
    # --------------------------------------------------

    def test_invalid_phone_number_is_rejected(self):
        self.client.force_authenticate(user=self.trader)

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '50.00',
                'phone_number': '123456'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 400)

    # --------------------------------------------------
    # Test 24: Fractional amount
    # --------------------------------------------------

    def test_fractional_payment_amount_is_rejected(self):
        self.client.force_authenticate(user=self.trader)

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '50.50',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 400)

    # --------------------------------------------------
    # Test 25: Amount exceeding remaining balance
    # --------------------------------------------------

    def test_amount_exceeding_remaining_balance_is_rejected(self):
        Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('80.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.COMPLETED,
            phone_number='254712345678',
            transaction_reference='STK_EXISTING_RECEIPT'
        )

        self.client.force_authenticate(user=self.trader)

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '30.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 400)

    # --------------------------------------------------
    # Test 26: Definite Daraja rejection
    # --------------------------------------------------

    @patch(
        'payments.views.initiate_mpesa_stk_push',
        side_effect=DarajaError('Daraja rejected the request')
    )
    def test_daraja_error_returns_bad_request(self, mock_initiate):
        self.client.force_authenticate(user=self.trader)

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '50.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 400)

        mock_initiate.assert_called_once()

    # --------------------------------------------------
    # Test 27: Uncertain pending payment blocks another API payment
    # --------------------------------------------------

    @patch('payments.views.initiate_mpesa_stk_push')
    def test_uncertain_pending_payment_blocks_another_api_payment(
        self,
        mock_initiate
    ):
        Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('20.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.PENDING,
            phone_number='254712345678',
            reconciliation_required=True
        )

        self.client.force_authenticate(user=self.trader)

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '10.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 400)

        self.assertIn('allocation_id', response.data)

        self.assertIn(
            'requires reconciliation',
            str(response.data['allocation_id']).lower()
        )

        mock_initiate.assert_not_called()

    # --------------------------------------------------
    # Test 28: Ordinary pending payment allows another partial API payment
    # --------------------------------------------------

    @patch('payments.views.initiate_mpesa_stk_push')
    def test_ordinary_pending_payment_allows_another_partial_api_payment(
        self,
        mock_initiate
    ):
        Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('20.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.PENDING,
            phone_number='254712345678',
            reconciliation_required=False
        )

        self.client.force_authenticate(user=self.trader)

        mock_initiate.return_value = {
            'payment_id': 2,
            'checkout_request_id': 'ws_CO_PARTIAL123',
            'merchant_request_id': 'merchant_PARTIAL123',
            'status': 'PENDING',
            'reconciliation_required': False,
            'message': 'STK Push request accepted.'
        }

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '30.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 202)

        mock_initiate.assert_called_once_with(
            allocation_id=self.allocation.id,
            trader=self.trader,
            amount=Decimal('30.00'),
            phone_number='254712345678'
        )

    # --------------------------------------------------
    # Test 29: Resolved uncertain payment allows another partial payment
    # --------------------------------------------------

    @patch('payments.views.initiate_mpesa_stk_push')
    def test_resolved_uncertain_payment_allows_another_partial_payment(
        self,
        mock_initiate
    ):
        previous_payment = Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('20.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.PENDING,
            phone_number='254712345678',
            reconciliation_required=True
        )

        # Simulate successful reconciliation.
        previous_payment.status = Payment.Status.COMPLETED
        previous_payment.reconciliation_required = False
        previous_payment.transaction_reference = 'RECONCILED_RECEIPT123'
        previous_payment.paid_at = timezone.now()

        previous_payment.save(update_fields=[
            'status',
            'reconciliation_required',
            'transaction_reference',
            'paid_at'
        ])

        self.client.force_authenticate(user=self.trader)

        mock_initiate.return_value = {
            'payment_id': 2,
            'checkout_request_id': 'ws_CO_RESOLVED123',
            'merchant_request_id': 'merchant_RESOLVED123',
            'status': 'PENDING',
            'reconciliation_required': False,
            'message': 'STK Push request accepted.'
        }

        response = self.client.post(
            self.url,
            {
                'allocation_id': self.allocation.id,
                'amount': '30.00',
                'phone_number': '0712345678'
            },
            format='json'
        )

        self.assertEqual(response.status_code, 202)

        mock_initiate.assert_called_once()

    # --------------------------------------------------
    # Test 30: Service blocks uncertain payment directly
    # --------------------------------------------------

    @override_settings(
        MPESA_ENVIRONMENT='sandbox',
        MPESA_SHORTCODE='174379',
        MPESA_PASSKEY='test-passkey',
        MPESA_CALLBACK_URL='https://example.test/api/payments/mpesa/callback/',
    )
    @patch('payments.services.requests.post')
    @patch('payments.services.get_access_token', return_value='test-token')
    def test_payment_service_blocks_unresolved_payment_directly(
        self,
        mock_get_access_token,
        mock_post
    ):
        Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('20.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.PENDING,
            phone_number='254712345678',
            reconciliation_required=True
        )

        with self.assertRaises(DarajaError) as context:
            initiate_mpesa_stk_push(
                allocation_id=self.allocation.id,
                trader=self.trader,
                amount=Decimal('10.00'),
                phone_number='254712345678'
            )

        self.assertIn(
            'requires reconciliation',
            str(context.exception).lower()
        )

        mock_get_access_token.assert_called_once()

        mock_post.assert_not_called()

    # --------------------------------------------------
    # Test 31: Service allows another partial payment with ordinary pending
    # --------------------------------------------------

    @override_settings(
        MPESA_ENVIRONMENT='sandbox',
        MPESA_SHORTCODE='174379',
        MPESA_PASSKEY='test-passkey',
        MPESA_CALLBACK_URL='https://example.test/api/payments/mpesa/callback/',
    )
    @patch('payments.services.requests.post')
    @patch('payments.services.get_access_token', return_value='test-token')
    def test_payment_service_allows_partial_payment_with_ordinary_pending(
        self,
        mock_get_access_token,
        mock_post
    ):
        Payment.objects.create(
            order=self.order,
            allocation=self.allocation,
            trader=self.trader,
            amount=Decimal('20.00'),
            payment_method=Payment.Method.MPESA,
            status=Payment.Status.PENDING,
            phone_number='254712345678',
            reconciliation_required=False
        )

        mock_post.return_value.ok = True
        mock_post.return_value.status_code = 200
        mock_post.return_value.json.return_value = {
            'ResponseCode': '0',
            'CheckoutRequestID': 'ws_CO_SERVICEPARTIAL123',
            'MerchantRequestID': 'merchant_SERVICEPARTIAL123',
            'ResponseDescription': 'Accepted'
        }

        result = initiate_mpesa_stk_push(
            allocation_id=self.allocation.id,
            trader=self.trader,
            amount=Decimal('30.00'),
            phone_number='254712345678'
        )

        self.assertEqual(
            result['status'],
            Payment.Status.PENDING
        )

        self.assertFalse(result['reconciliation_required'])

        self.assertEqual(
            Payment.objects.filter(
                allocation=self.allocation
            ).count(),
            2
        )

        mock_get_access_token.assert_called_once()
        mock_post.assert_called_once()
