from decimal import Decimal
from types import SimpleNamespace

from django.test import SimpleTestCase
from rest_framework.exceptions import ValidationError

from .allocation_serializers import TraderAllocationSerializer
from .expense_serializers import ProcurementExpenseSerializer


class ProcurementExpenseSerializerTests(SimpleTestCase):
    def test_expense_amount_must_be_positive(self):
        amount_field = ProcurementExpenseSerializer().fields['amount']

        with self.assertRaises(ValidationError):
            amount_field.run_validation('0.00')

        self.assertEqual(
            amount_field.run_validation('125.50'),
            Decimal('125.50')
        )


class TraderAllocationSerializerTests(SimpleTestCase):
    def test_product_cost_percentage_is_relative_to_product_order_total(self):
        allocation = SimpleNamespace(
            product_cost=Decimal('30.00'),
            order=SimpleNamespace(total_amount=Decimal('100.00'))
        )

        percentage = (
            TraderAllocationSerializer()
            .get_product_cost_share_percentage(allocation)
        )

        self.assertEqual(percentage, '30.00')

    def test_percentage_rounds_to_two_decimal_places(self):
        allocation = SimpleNamespace(
            product_cost=Decimal('1.00'),
            order=SimpleNamespace(total_amount=Decimal('6.00'))
        )

        percentage = (
            TraderAllocationSerializer()
            .get_product_cost_share_percentage(allocation)
        )

        self.assertEqual(percentage, '16.67')
