
from rest_framework import serializers
from .models import PurchasingGroup


class PurchasingGroupSerializer(serializers.ModelSerializer):

    product_name = serializers.CharField(
        source='product.name',
        read_only=True
    )

    creator_username = serializers.CharField(
        source='created_by.username',
        read_only=True
    )

    total_quantity = serializers.IntegerField(read_only=True)

    target_reached = serializers.BooleanField(read_only=True)

    class Meta:
        model = PurchasingGroup

        fields = [
            'id',
            'title',
            'description',
            'product',
            'product_name',
            'creator_username',
            'target_quantity',
            'total_quantity',
            'target_reached',
            'closing_date',
            'status',
            'created_at',
        ]
