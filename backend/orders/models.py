
from django.db import models
from purchasing.models import PurchasingGroup,GroupMembership


class Order(models.Model):

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        CONFIRMED = 'CONFIRMED', 'Confirmed'
        PROCESSING = 'PROCESSING', 'Processing'
        FULFILLED = 'FULFILLED', 'Fulfilled'
        CANCELLED = 'CANCELLED', 'Cancelled'

    purchasing_group = models.OneToOneField(
        PurchasingGroup,
        on_delete=models.PROTECT,
        related_name='order'
    )

    supplier = models.ForeignKey(
        'suppliers.SupplierProfile',
        on_delete=models.PROTECT,
        related_name='orders'
    )

    total_quantity = models.PositiveIntegerField()

    agreed_unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    supplier_reference = models.CharField(
        max_length=100,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Order #{self.id} - {self.purchasing_group.title}"
from django.db import models

class ProcurementExpense(models.Model):

    class Category(models.TextChoices):
        TRANSPORT = 'TRANSPORT', 'Transportation'
        HANDLING = 'HANDLING', 'Loading and Handling'
        PACKAGING = 'PACKAGING', 'Packaging'
        OTHER = 'OTHER', 'Other Expenses'

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='expenses'
    )

    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        default=Category.OTHER
    )

    description = models.CharField(max_length=255)

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.category} - KES {self.amount}"




class OrderAllocation(models.Model):

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='allocations'
    )

    membership = models.ForeignKey(
        GroupMembership,
        on_delete=models.PROTECT,
        related_name='order_allocations'
    )

    product_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    shared_expense = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    total_amount_due = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['order', 'membership'],
                name='unique_order_membership_allocation'
            )
        ]

    def __str__(self):
        return (
            f"{self.membership.trader.username} - "
            f"KES {self.total_amount_due}"
        )

# Create your models here.
