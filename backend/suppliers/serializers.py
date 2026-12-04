
from rest_framework import serializers
from .models import SupplierProfile


class SupplierSerializer(serializers.ModelSerializer):

    class Meta:
        model = SupplierProfile

        fields = [
            'id',
            'business_name',
            'business_description',
            'location',
            'is_verified',
            'created_at',
        ]

        read_only_fields = ['id', 'created_at']
