
from django.contrib import admin
from .models import Product, BulkPricingTier


class BulkPricingTierInline(admin.TabularInline):
    model = BulkPricingTier
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):

    list_display = (
        'name',
        'category',
        'supplier',
        'wholesale_price',
        'minimum_order_quantity',
        'is_available',
    )

    list_filter = (
        'category',
        'is_available',
    )

    search_fields = (
        'name',
        'supplier__business_name',
    )

    inlines = [BulkPricingTierInline]


@admin.register(BulkPricingTier)
class BulkPricingTierAdmin(admin.ModelAdmin):

    list_display = (
        'product',
        'minimum_quantity',
        'maximum_quantity',
        'unit_price',
    )

    list_filter = ('product',)
