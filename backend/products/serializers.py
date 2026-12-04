
from rest_framework import serializers
from .models import Product


class ProductSerializer(serializers.ModelSerializer):

    class Meta:
        model = Product

        fields = [
            'id',
            'supplier',
            'name',
            'description',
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
            'created_at',
            'updated_at',
        ]
