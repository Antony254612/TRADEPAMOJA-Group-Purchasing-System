
from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'order',
        'trader',
        'amount',
        'payment_method',
        'status',
        'reconciliation_required',
        'transaction_reference',
        'checkout_request_id',
        'created_at',
    )

    list_filter = (
        'payment_method',
        'status',
        'reconciliation_required',
        'created_at',
    )

    search_fields = (
        'trader__username',
        'transaction_reference',
        'checkout_request_id',
        'merchant_request_id',
        'phone_number',
    )

    readonly_fields = (
        'created_at',
        'updated_at',
        'paid_at',
    )

    ordering = ('-created_at',)
