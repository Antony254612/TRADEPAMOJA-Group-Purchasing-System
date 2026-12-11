
from django.db import models
from django.conf import settings
from django.utils import timezone

from orders.models import Order, OrderAllocation


class Payment(models.Model):

    class Method(models.TextChoices):
        MPESA = 'MPESA', 'M-Pesa'
        BANK = 'BANK', 'Bank Transfer'
        CASH = 'CASH', 'Cash'

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        COMPLETED = 'COMPLETED', 'Completed'
        FAILED = 'FAILED', 'Failed'
        REFUNDED = 'REFUNDED', 'Refunded'

    order = models.ForeignKey(
        Order,
        on_delete=models.PROTECT,
        related_name='payments'
    )

    allocation = models.ForeignKey(
        OrderAllocation,
        on_delete=models.PROTECT,
        related_name='payments',
        null=True,
        blank=True
    )

    trader = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='payments'
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    payment_method = models.CharField(
        max_length=20,
        choices=Method.choices,
        default=Method.MPESA
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    transaction_reference = models.CharField(
        max_length=100,
        unique=True,
        null=True,
        blank=True,
        default=None
    )

    checkout_request_id = models.CharField(
        max_length=100,
        unique=True,
        null=True,
        blank=True
    )

    merchant_request_id = models.CharField(
        max_length=100,
        blank=True
    )

    result_description = models.TextField(blank=True)

    reconciliation_required = models.BooleanField(
        default=False,
        help_text='Indicates that this payment requires manual reconciliation.'
    )

    phone_number = models.CharField(
        max_length=20,
        blank=True
    )

    paid_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Payment #{self.id} - {self.trader.username}"


class MPesaCallback(models.Model):

    class Status(models.TextChoices):
        RECEIVED = 'RECEIVED', 'Received'
        PROCESSED = 'PROCESSED', 'Processed'
        UNMATCHED = 'UNMATCHED', 'Unmatched'
        FAILED = 'FAILED', 'Failed'

    checkout_request_id = models.CharField(
        max_length=100,
        db_index=True
    )

    merchant_request_id = models.CharField(
        max_length=100,
        blank=True
    )

    payload = models.JSONField()

    payload_hash = models.CharField(
        max_length=64,
        unique=True
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.RECEIVED,
        db_index=True
    )

    # Number of automatic verification attempts.
    attempt_count = models.PositiveIntegerField(
        default=0
    )

    # Earliest time at which the callback can be retried.
    next_attempt_at = models.DateTimeField(
        default=timezone.now,
        db_index=True
    )

    received_at = models.DateTimeField(
        auto_now_add=True
    )

    processed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    last_error = models.TextField(blank=True)

    def __str__(self):
        return (
            f"M-Pesa Callback - "
            f"{self.checkout_request_id} ({self.status})"
        )
