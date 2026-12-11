
from django.db import models
from suppliers.models import SupplierProfile


class Product(models.Model):

    class Category(models.TextChoices):
        FOOD = 'FOOD', 'Food and Groceries'
        CLOTHING = 'CLOTHING', 'Clothing'
        ELECTRONICS = 'ELECTRONICS', 'Electronics'
        BEAUTY = 'BEAUTY', 'Beauty and Cosmetics'
        HOUSEHOLD = 'HOUSEHOLD', 'Household Goods'
        OTHER = 'OTHER', 'Other'

    supplier = models.ForeignKey(
        SupplierProfile,
        on_delete=models.CASCADE,
        related_name='products'
    )

    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    image = models.ImageField(
        upload_to='products/',
        blank=True,
        null=True
    )

    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        default=Category.OTHER
    )

    unit = models.CharField(
        max_length=50,
        help_text="e.g. piece, kilogram, carton, dozen"
    )

    minimum_order_quantity = models.PositiveIntegerField(default=1)

    wholesale_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    is_available = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class BulkPricingTier(models.Model):

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='bulk_pricing_tiers'
    )

    minimum_quantity = models.PositiveIntegerField()

    maximum_quantity = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Leave blank if there is no upper quantity limit."
    )

    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['minimum_quantity']
        constraints = [
            models.UniqueConstraint(
                fields=['product', 'minimum_quantity'],
                name='unique_product_minimum_quantity'
            )
        ]

    def __str__(self):
        return f"{self.product.name} - KES {self.unit_price}"
