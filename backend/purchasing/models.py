
from django.conf import settings
from django.db import models
from products.models import Product


class PurchasingGroup(models.Model):

    class Status(models.TextChoices):
        OPEN = 'OPEN', 'Open'
        CLOSED = 'CLOSED', 'Closed'
        CONFIRMED = 'CONFIRMED', 'Confirmed'
        CANCELLED = 'CANCELLED', 'Cancelled'

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_purchasing_groups'
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name='purchasing_groups'
    )

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    target_quantity = models.PositiveIntegerField()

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
        return sum(
            membership.quantity
            for membership in self.memberships.filter(
                status='ACTIVE'
            )
        )

    @property
    def target_reached(self):
        return self.total_quantity >= self.target_quantity
from django.db import models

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

# Create your models here.
