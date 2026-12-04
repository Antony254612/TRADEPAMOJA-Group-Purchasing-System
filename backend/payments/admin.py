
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
        'transaction_reference',
        'created_at',
    )

    list_filter = (
        'payment_method',
        'status',
        'created_at',
    )

    search_fields = (
        'trader__username',
        'transaction_reference',
        'phone_number',
    )
from django.contrib import admin

# Register your models here.
