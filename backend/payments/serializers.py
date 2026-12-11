
import re
from decimal import Decimal

from django.db.models import Sum

from rest_framework import serializers

from orders.models import Order, OrderAllocation
from .models import Payment


class MPesaPaymentInitiationSerializer(serializers.Serializer):

    allocation_id = serializers.IntegerField()

    amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal('1.00')
    )

    phone_number = serializers.CharField(
        max_length=20
    )

    def validate_amount(self, value):

        if value != value.to_integral_value():
            raise serializers.ValidationError(
                'M-Pesa payment amounts must be whole numbers in KES.'
            )

        return value

    def validate_phone_number(self, value):

        phone = re.sub(r'[\s\-]', '', value)

        if phone.startswith('+'):
            phone = phone[1:]

        if phone.startswith('0'):
            phone = '254' + phone[1:]

        if not re.fullmatch(r'254[17]\d{8}', phone):
            raise serializers.ValidationError(
                'Enter a valid Kenyan mobile number, e.g. 0712345678 or 254712345678.'
            )

        return phone

    def validate(self, attrs):

        request = self.context.get('request')

        if request is None or not request.user.is_authenticated:
            raise serializers.ValidationError(
                'Authentication is required.'
            )

        if request.user.role != 'TRADER':
            raise serializers.ValidationError(
                'Only traders can initiate payments.'
            )

        allocation = (
            OrderAllocation.objects
            .filter(
                pk=attrs['allocation_id'],
                membership__trader=request.user
            )
            .select_related(
                'order',
                'membership'
            )
            .first()
        )

        if allocation is None:
            raise serializers.ValidationError({
                'allocation_id': (
                    'Allocation not found or you are not authorized to access it.'
                )
            })

        if allocation.order.status != Order.Status.CONFIRMED:
            raise serializers.ValidationError({
                'allocation_id': (
                    'Payments can only be made against supplier-approved orders.'
                )
            })

        # Prevent another payment while an earlier transaction
        # for this allocation requires reconciliation.
        reconciliation_payment_exists = Payment.objects.filter(
            allocation=allocation,
            trader=request.user,
            status=Payment.Status.PENDING,
            reconciliation_required=True
        ).exists()

        if reconciliation_payment_exists:
            raise serializers.ValidationError({
                'allocation_id': (
                    'An earlier M-Pesa payment requires reconciliation. '
                    'Please wait until its status has been verified '
                    'before initiating another payment.'
                )
            })

        completed_payments = Payment.objects.filter(
            allocation=allocation,
            status=Payment.Status.COMPLETED
        ).aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0.00')

        pending_payments = Payment.objects.filter(
            allocation=allocation,
            status=Payment.Status.PENDING
        ).aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0.00')

        remaining_balance = (
            allocation.total_amount_due
            - completed_payments
            - pending_payments
        )

        if remaining_balance <= Decimal('0.00'):
            raise serializers.ValidationError({
                'allocation_id': (
                    'This allocation has already been fully paid or has '
                    'pending payments covering its balance.'
                )
            })

        if attrs['amount'] > remaining_balance:
            raise serializers.ValidationError({
                'amount': (
                    f'Amount exceeds the available balance of '
                    f'KES {remaining_balance:.2f}.'
                )
            })

        attrs['allocation'] = allocation

        return attrs


class TraderPaymentHistorySerializer(serializers.ModelSerializer):

    allocation_id = serializers.IntegerField(
        read_only=True,
        allow_null=True
    )

    order_id = serializers.IntegerField(
        read_only=True
    )

    class Meta:
        model = Payment

        fields = [
            'id',
            'allocation_id',
            'order_id',
            'amount',
            'payment_method',
            'status',
            'transaction_reference',
            'phone_number',
            'result_description',
            'reconciliation_required',
            'paid_at',
            'created_at',
        ]

        read_only_fields = fields
