
from django.conf import settings
from django.db import models


class PurchasingGroup(models.Model):

    class Status(models.TextChoices):
        OPEN = 'OPEN', 'Open'
        CLOSED = 'CLOSED', 'Closed'
        CONFIRMED = 'CONFIRMED', 'Confirmed'
        CANCELLED = 'CANCELLED', 'Cancelled'

    class FulfilmentMethod(models.TextChoices):
        DELIVERY = 'DELIVERY', 'Delivery'
        COLLECTION = 'COLLECTION', 'Collection'

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_purchasing_groups'
    )

    # One supplier per purchasing group.
    # Temporarily nullable to preserve existing records during migration.
    supplier = models.ForeignKey(
        'suppliers.SupplierProfile',
        on_delete=models.PROTECT,
        related_name='purchasing_groups',
        null=True,
        blank=True
    )

    # Legacy field retained temporarily for data migration.
    product = models.ForeignKey(
        'products.Product',
        on_delete=models.PROTECT,
        related_name='purchasing_groups'
    )

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    # Legacy field retained temporarily for data migration.
    target_quantity = models.PositiveIntegerField()

    fulfilment_method = models.CharField(
        max_length=20,
        choices=FulfilmentMethod.choices,
        default=FulfilmentMethod.DELIVERY
    )

    delivery_location = models.CharField(
        max_length=200,
        blank=True
    )

    closing_date = models.DateTimeField()

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title

    @property
    def total_quantity(self):
        # Legacy property retained temporarily.
        return sum(
            membership.quantity
            for membership in self.memberships.filter(
                status=GroupMembership.Status.ACTIVE
            )
        )

    @property
    def target_reached(self):
        # Legacy property retained temporarily.
        return self.total_quantity >= self.target_quantity


class GroupProduct(models.Model):
    """
    A product included in a purchasing group.

    A group can contain multiple products, but all products
    must belong to the group's selected supplier.
    """

    purchasing_group = models.ForeignKey(
        PurchasingGroup,
        on_delete=models.CASCADE,
        related_name='group_products'
    )

    product = models.ForeignKey(
        'products.Product',
        on_delete=models.PROTECT,
        related_name='group_products'
    )

    target_quantity = models.PositiveIntegerField()

    # Snapshot of the product's price when added to the group.
    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    # Snapshot of the product's minimum order quantity.
    minimum_order_quantity = models.PositiveIntegerField(default=1)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['purchasing_group', 'product'],
                name='unique_product_per_purchasing_group'
            )
        ]

    def __str__(self):
        return f"{self.product.name} - {self.purchasing_group.title}"

    @property
    def total_quantity(self):
        return sum(
            item.quantity
            for item in self.membership_items.filter(
                membership__status=GroupMembership.Status.ACTIVE
            )
        )

    @property
    def target_reached(self):
        return self.total_quantity >= self.target_quantity


class GroupMembership(models.Model):

    class Status(models.TextChoices):
        ACTIVE = 'ACTIVE', 'Active'
        WITHDRAWN = 'WITHDRAWN', 'Withdrawn'

    purchasing_group = models.ForeignKey(
        PurchasingGroup,
        on_delete=models.CASCADE,
        related_name='memberships'
    )

    trader = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='group_memberships'
    )

    # Legacy field retained temporarily for data migration.
    quantity = models.PositiveIntegerField()

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE
    )

    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['purchasing_group', 'trader'],
                name='unique_trader_per_purchasing_group'
            )
        ]

    def __str__(self):
        return f"{self.trader.username} - {self.purchasing_group.title}"


class MembershipItem(models.Model):
    """
    The quantity of a particular group product selected
    by an individual trader.
    """

    membership = models.ForeignKey(
        GroupMembership,
        on_delete=models.CASCADE,
        related_name='items'
    )

    group_product = models.ForeignKey(
        GroupProduct,
        on_delete=models.PROTECT,
        related_name='membership_items'
    )

    quantity = models.PositiveIntegerField()

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['membership', 'group_product'],
                name='unique_group_product_per_membership'
            )
        ]

    def __str__(self):
        return (
            f"{self.membership.trader.username} - "
            f"{self.group_product.product.name} - "
            f"{self.quantity}"
        )
