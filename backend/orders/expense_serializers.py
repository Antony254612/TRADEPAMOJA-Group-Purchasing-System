from decimal import Decimal

from rest_framework import serializers

from .models import ProcurementExpense


class ProcurementExpenseSerializer(serializers.ModelSerializer):
    amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal('0.01')
    )

    class Meta:
        model = ProcurementExpense
        fields = [
            'id',
            'category',
            'description',
            'amount',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']
