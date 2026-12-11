
from decimal import Decimal, ROUND_HALF_UP

from rest_framework import serializers

from .models import OrderAllocation


class TraderAllocationItemSerializer(serializers.Serializer):
    product = serializers.CharField(
        source='order_item.group_product.product.name',
        read_only=True
    )

    quantity = serializers.IntegerField(read_only=True)

    unit_price = serializers.DecimalField(
        source='agreed_unit_price',
        max_digits=10,
        decimal_places=2,
        read_only=True
    )

    product_cost = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True
    )


class TraderAllocationSerializer(serializers.ModelSerializer):

    order_id = serializers.IntegerField(
        source='order.id',
        read_only=True
    )

    order_status = serializers.CharField(
        source='order.status',
        read_only=True
    )

    purchasing_group = serializers.CharField(
        source='order.purchasing_group.title',
        read_only=True
    )

    supplier = serializers.CharField(
        source='order.supplier.business_name',
        read_only=True
    )

    items = TraderAllocationItemSerializer(
        many=True,
        read_only=True
    )

    product_cost_share_percentage = serializers.SerializerMethodField()

    def get_product_cost_share_percentage(self, allocation):
        order_total = allocation.order.total_amount

        if order_total <= 0:
            return '0.00'

        percentage = (
            allocation.product_cost
            / order_total
            * Decimal('100')
        ).quantize(
            Decimal('0.01'),
            rounding=ROUND_HALF_UP
        )

        return str(percentage)

    class Meta:
        model = OrderAllocation

        fields = [
            'id',
            'order_id',
            'order_status',
            'purchasing_group',
            'supplier',
            'product_cost',
            'product_cost_share_percentage',
            'shared_expense',
            'total_amount_due',
            'items',
            'created_at',
        ]

        read_only_fields = fields
