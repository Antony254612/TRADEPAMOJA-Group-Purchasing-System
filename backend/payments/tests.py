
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
from payments.daraja import DarajaError
from payments.services import (
    initiate_mpesa_stk_push,
    retry_pending_mpesa_callbacks,
)


class MPesaCallbackTests(TestCase):
    """
    Automated tests for the M-Pesa callback endpoint.

    All Daraja requests are mocked.
    No real Safaricom requests or payments are made.
    """

    def setUp(self):

        # 1. Create trader
        self.trader = User.objects.create_user(
            username='test_trader',
            email='trader@example.com',
            password='TestPassword123!',
            role=User.Role.TRADER
        )

        # 2. Create supplier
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

        # 3. Create product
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

        # 4. Create purchasing group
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

        # 5. Create group product
        self.group_product = GroupProduct.objects.create(
            purchasing_group=self.group,
            product=self.product,
            target_quantity=10,
            unit_price=Decimal('100.00'),
            minimum_order_quantity=1
        )

        # 6. Create group membership
        self.membership = GroupMembership.objects.create(
            purchasing_group=self.group,
            trader=self.trader,
            quantity=1,
            status=GroupMembership.Status.ACTIVE
        )

        # 7. Create supplier order
        self.order = Order.objects.create(
            purchasing_group=self.group,
            supplier=self.supplier,
            total_amount=Decimal('100.00'),
            status=Order.Status.CONFIRMED,
            supplier_approved_at=timezone.now()
        )

        # 8. Create trader allocation
        self.allocation = OrderAllocation.objects.create(
            order=self.order,
            membership=self.membership,
            product_cost=Decimal('100.00'),
            shared_expense=Decimal('0.00'),
            total_amount_due=Decimal('100.00')
        )

        # 9. Create pending M-Pesa payment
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

    # ------------------------------------------------------
    # Helper methods
    # ------------------------------------------------------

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
                    {
                        'Name': 'Amount',
                        'Value': amount
                    },
                    {
                        'Name': 'MpesaReceiptNumber',
                        'Value': receipt
                    },
                    {
                        'Name': 'PhoneNumber',
                        'Value': phone
                    }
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

    # ------------------------------------------------------
    # Test 1: Successful payment and callback persistence
    # ------------------------------------------------------

    @patch('payments.views.query_stk_push')
    def test_successful_payment_completes_payment(
        self,
        mock_query
    ):

        mock_query.return_value = self.make_query_result(
            result_code=0
        )

        payload = self.make_callback_payload(
            result_code=0
        )

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 200)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

        self.assertEqual(
            self.payment.transaction_reference,
            'TESTRECEIPT123'
        )

        self.assertIsNotNone(self.payment.paid_at)

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.PROCESSED
        )

        mock_query.assert_called_once_with(
            self.checkout_request_id
        )

    # ------------------------------------------------------
    # Test 2: Failed payment
    # ------------------------------------------------------

    @patch('payments.views.query_stk_push')
    def test_failed_payment_is_marked_failed(
        self,
        mock_query
    ):

        mock_query.return_value = self.make_query_result(
            result_code=1032
        )

        payload = self.make_callback_payload(
            result_code=1032,
            include_metadata=False
        )

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 200)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.FAILED
        )

        self.assertIsNone(
            self.payment.transaction_reference
        )

        self.assertIsNone(self.payment.paid_at)

    # ------------------------------------------------------
    # Test 3: Inconsistent callback and query results
    # ------------------------------------------------------

    @patch('payments.views.query_stk_push')
    def test_inconsistent_results_keep_payment_pending(
        self,
        mock_query
    ):

        mock_query.return_value = self.make_query_result(
            result_code=1032
        )

        payload = self.make_callback_payload(
            result_code=0
        )

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 503)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertIsNone(
            self.payment.transaction_reference
        )

    # ------------------------------------------------------
    # Test 4: Duplicate callback
    # ------------------------------------------------------

    @patch('payments.views.query_stk_push')
    def test_duplicate_callback_does_not_process_payment_twice(
        self,
        mock_query
    ):

        mock_query.return_value = self.make_query_result(
            result_code=0
        )

        payload = self.make_callback_payload(
            result_code=0
        )

        first_response = self.send_callback(payload)

        self.assertEqual(first_response.status_code, 200)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

        first_paid_at = self.payment.paid_at

        second_response = self.send_callback(payload)

        self.assertEqual(second_response.status_code, 200)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.COMPLETED
        )

        self.assertEqual(
            self.payment.paid_at,
            first_paid_at
        )

        mock_query.assert_called_once()

        self.assertEqual(
            MPesaCallback.objects.filter(
                checkout_request_id=self.checkout_request_id
            ).count(),
            1
        )

    # ------------------------------------------------------
    # Test 5: Missing callback metadata
    # ------------------------------------------------------

    @patch('payments.views.query_stk_push')
    def test_missing_metadata_keeps_payment_pending(
        self,
        mock_query
    ):

        mock_query.return_value = self.make_query_result(
            result_code=0
        )

        payload = self.make_callback_payload(
            result_code=0,
            include_metadata=False
        )

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 400)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

    # ------------------------------------------------------
    # Test 6: Incorrect payment amount
    # ------------------------------------------------------

    @patch('payments.views.query_stk_push')
    def test_incorrect_amount_keeps_payment_pending(
        self,
        mock_query
    ):

        mock_query.return_value = self.make_query_result(
            result_code=0
        )

        payload = self.make_callback_payload(
            result_code=0,
            amount=150
        )

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 400)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        self.assertIsNone(
            self.payment.transaction_reference
        )

    # ------------------------------------------------------
    # Test 7: Incorrect phone number
    # ------------------------------------------------------

    @patch('payments.views.query_stk_push')
    def test_incorrect_phone_keeps_payment_pending(
        self,
        mock_query
    ):

        mock_query.return_value = self.make_query_result(
            result_code=0
        )

        payload = self.make_callback_payload(
            result_code=0,
            phone='254722222222'
        )

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 400)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

    # ------------------------------------------------------
    # Test 8: Unknown checkout request ID is stored
    # ------------------------------------------------------

    @patch('payments.views.query_stk_push')
    def test_unknown_checkout_request_is_stored_as_unmatched(
        self,
        mock_query
    ):

        payload = self.make_callback_payload(
            result_code=0
        )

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
            MPesaCallback.Status.UNMATCHED
        )

        self.assertIsNotNone(callback_record.received_at)

        mock_query.assert_not_called()

    # ------------------------------------------------------
    # Test 9: Early callback is retried after payment IDs are saved
    # ------------------------------------------------------

    @patch('payments.services.query_stk_push')
    def test_early_callback_is_retried_after_payment_identifiers_are_saved(
        self,
        mock_query
    ):

        # Simulate the STK Push response not yet being saved.
        self.payment.checkout_request_id = None
        self.payment.save(update_fields=['checkout_request_id'])

        # M-Pesa sends the callback before the payment IDs are saved.
        payload = self.make_callback_payload(result_code=0)

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 200)

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )

        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.UNMATCHED
        )

        # Simulate the STK Push response arriving and being saved.
        self.payment.checkout_request_id = self.checkout_request_id
        self.payment.save(update_fields=['checkout_request_id'])

        mock_query.return_value = self.make_query_result(
            result_code=0
        )

        # Retry the previously unmatched callback.
        retry_pending_mpesa_callbacks(self.checkout_request_id)

        # Verify that the payment and callback were processed.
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

    # ------------------------------------------------------
    # Test 10: Daraja query unavailable
    # ------------------------------------------------------

    @patch(
        'payments.views.query_stk_push',
        side_effect=DarajaError(
            'Daraja temporarily unavailable'
        )
    )
    def test_daraja_query_failure_keeps_payment_pending(
        self,
        mock_query
    ):

        payload = self.make_callback_payload(
            result_code=0
        )

        response = self.send_callback(payload)

        self.assertEqual(response.status_code, 503)

        self.payment.refresh_from_db()

        self.assertEqual(
            self.payment.status,
            Payment.Status.PENDING
        )

        mock_query.assert_called_once()

    @patch('payments.services.query_stk_push')
    @patch(
        'payments.views.query_stk_push',
        side_effect=DarajaError('Daraja temporarily unavailable')
    )
    def test_management_command_retries_callback_after_query_failure(
        self,
        mock_initial_query,
        mock_retry_query
    ):
        mock_retry_query.return_value = self.make_query_result()

        response = self.send_callback(self.make_callback_payload())
        self.assertEqual(response.status_code, 503)

        callback_record = MPesaCallback.objects.get(
            checkout_request_id=self.checkout_request_id
        )
        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.RECEIVED
        )
        self.payment.refresh_from_db()
        self.assertEqual(self.payment.status, Payment.Status.PENDING)

        call_command('retry_mpesa_callbacks', stdout=StringIO())

        self.payment.refresh_from_db()
        callback_record.refresh_from_db()
        self.assertEqual(self.payment.status, Payment.Status.COMPLETED)
        self.assertEqual(
            callback_record.status,
            MPesaCallback.Status.PROCESSED
        )
        mock_initial_query.assert_called_once_with(self.checkout_request_id)
        mock_retry_query.assert_called_once_with(self.checkout_request_id)

    # ------------------------------------------------------
    # Test 11: Transaction reference uniqueness
    # ------------------------------------------------------

    def test_transaction_reference_must_be_unique(self):

        # Multiple payments may have NULL receipt references.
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

        # Assign a receipt reference to the first payment.
        self.payment.transaction_reference = 'UNIQUE_RECEIPT123'
        self.payment.save(update_fields=['transaction_reference'])

        # The database must reject a duplicate receipt reference.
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


class MPesaSTKPushAPITests(TestCase):
    """
    Automated tests for the M-Pesa STK Push API.

    Daraja requests are mocked.
    No real payments are initiated.
    """

    def setUp(self):

        self.client = APIClient()

        # Create trader
        self.trader = User.objects.create_user(
            username='stk_trader',
            email='stk_trader@example.com',
            password='TestPassword123!',
            role=User.Role.TRADER
        )

        # Create another trader
        self.other_trader = User.objects.create_user(
            username='other_stk_trader',
            email='other_trader@example.com',
            password='TestPassword123!',
            role=User.Role.TRADER
        )

        # Create supplier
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

        # Create product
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

        # Create purchasing group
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

        # Create group product
        self.group_product = GroupProduct.objects.create(
            purchasing_group=self.group,
            product=self.product,
            target_quantity=10,
            unit_price=Decimal('100.00'),
            minimum_order_quantity=1
        )

        # Create first trader membership
        self.membership = GroupMembership.objects.create(
            purchasing_group=self.group,
            trader=self.trader,
            quantity=1,
            status=GroupMembership.Status.ACTIVE
        )

        # Create confirmed supplier order
        self.order = Order.objects.create(
            purchasing_group=self.group,
            supplier=self.supplier,
            total_amount=Decimal('200.00'),
            status=Order.Status.CONFIRMED,
            supplier_approved_at=timezone.now()
        )

        # Create first trader allocation
        self.allocation = OrderAllocation.objects.create(
            order=self.order,
            membership=self.membership,
            product_cost=Decimal('100.00'),
            shared_expense=Decimal('0.00'),
            total_amount_due=Decimal('100.00')
        )

        self.url = reverse('mpesa-stk-push')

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
        self.assertEqual(payload['TransactionDesc'], 'TradePamoja')
        self.assertLessEqual(len(payload['TransactionDesc']), 13)

    # ------------------------------------------------------
    # Test 12: Successful STK Push initiation
    # ------------------------------------------------------

    @patch('payments.views.initiate_mpesa_stk_push')
    def test_trader_can_initiate_stk_push(self, mock_initiate):

        self.client.force_authenticate(user=self.trader)

        mock_initiate.return_value = {
            'payment_id': 1,
            'checkout_request_id': 'ws_CO_TEST123',
            'merchant_request_id': 'merchant_TEST123',
            'status': 'PENDING',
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

        mock_initiate.assert_called_once_with(
            allocation_id=self.allocation.id,
            trader=self.trader,
            amount=Decimal('50.00'),
            phone_number='254712345678'
        )

    # ------------------------------------------------------
    # Test 13: Anonymous users cannot initiate payments
    # ------------------------------------------------------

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

    # ------------------------------------------------------
    # Test 14: Suppliers cannot initiate trader payments
    # ------------------------------------------------------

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

    # ------------------------------------------------------
    # Test 15: Trader cannot pay another trader's allocation
    # ------------------------------------------------------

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

    # ------------------------------------------------------
    # Test 16: Invalid Kenyan phone number is rejected
    # ------------------------------------------------------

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

    # ------------------------------------------------------
    # Test 17: Decimal payment amounts are rejected
    # ------------------------------------------------------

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

    # ------------------------------------------------------
    # Test 18: Payment exceeding remaining balance is rejected
    # ------------------------------------------------------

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

    # ------------------------------------------------------
    # Test 19: Daraja service errors are handled
    # ------------------------------------------------------

    @patch(
        'payments.views.initiate_mpesa_stk_push',
        side_effect=DarajaError('Daraja temporarily unavailable')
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
