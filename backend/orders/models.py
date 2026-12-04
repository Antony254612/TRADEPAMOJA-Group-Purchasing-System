
from django.db import models
from django.utils import timezone

from purchasing.models import (
    PurchasingGroup,
    GroupMembership,
    GroupProduct
)


class Order(models.Model):

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending Supplier Approval'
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

    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    # Supplier approval tracking.
    supplier_approved_at = models.DateTimeField(
        null=True,
        blank=True
    )

    supplier_notes = models.TextField(blank=True)

    supplier_reference = models.CharField(
        max_length=100,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Order #{self.id} - {self.purchasing_group.title}"

    def approve(self, notes=''):
        """
        Record supplier approval.
        Permission checks must be performed by the API/service
        before this method is called.
        """
        self.status = self.Status.CONFIRMED
        self.supplier_approved_at = timezone.now()
        self.supplier_notes = notes

        self.save(
            update_fields=[
                'status',
                'supplier_approved_at',
                'supplier_notes',
                'updated_at'
            ]
        )


class OrderItem(models.Model):
    """
    One product line within a supplier's order.
    """

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='items'
    )

    group_product = models.ForeignKey(
        GroupProduct,
        on_delete=models.PROTECT,
        related_name='order_items'
    )

    quantity = models.PositiveIntegerField()

    # Price agreed for this product in this particular order.
    agreed_unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    # Stored to preserve the historical line amount.
    line_total = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['order', 'group_product'],
                name='unique_group_product_per_order'
            )
        ]

    def __str__(self):
        return (
            f"{self.group_product.product.name} - "
            f"Order #{self.order.id}"
        )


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
    """
    One financial allocation for each trader in an order.
    """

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


class OrderAllocationItem(models.Model):
    """
    Product-level financial breakdown for an individual trader.
    """

    allocation = models.ForeignKey(
        OrderAllocation,
        on_delete=models.CASCADE,
        related_name='items'
    )

    order_item = models.ForeignKey(
        OrderItem,
        on_delete=models.PROTECT,
        related_name='allocation_items'
    )

    quantity = models.PositiveIntegerField()

    agreed_unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    product_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['allocation', 'order_item'],
                name='unique_order_item_per_allocation'
            )
        ]

    def __str__(self):
        return (
            f"{self.allocation.membership.trader.username} - "
            f"{self.order_item.group_product.product.name}"
        )
