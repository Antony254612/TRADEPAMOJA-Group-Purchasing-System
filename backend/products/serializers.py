
from rest_framework import serializers

from .models import Product


class ProductSerializer(serializers.ModelSerializer):
    is_available = serializers.BooleanField(default=True)

    class Meta:
        model = Product

        fields = [
            'id',
            'supplier',
            'name',
            'description',
            'image',
            'category',
            'unit',
            'minimum_order_quantity',
            'wholesale_price',
            'is_available',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'supplier',
            'created_at',
            'updated_at',
        ]

    def validate_image(self, value):
        if value and value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError(
                "Product images must not exceed 5 MB."
            )

        return value
