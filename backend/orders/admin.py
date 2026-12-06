
from django.contrib import admin

from .models import (
    Order,
    OrderItem,
    ProcurementExpense,
    OrderAllocation,
    OrderAllocationItem
)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


class ProcurementExpenseInline(admin.TabularInline):
    model = ProcurementExpense
    extra = 0


class OrderAllocationInline(admin.TabularInline):
    model = OrderAllocation
    extra = 0


class OrderAllocationItemInline(admin.TabularInline):
    model = OrderAllocationItem
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'purchasing_group',
        'supplier',
        'total_amount',
        'status',
        'supplier_approved_at',
        'created_at',
    )

    list_filter = (
        'status',
        'created_at',
        'supplier_approved_at',
    )

    search_fields = (
        'purchasing_group__title',
        'supplier__business_name',
        'supplier_reference',
    )

    inlines = [
        OrderItemInline,
        ProcurementExpenseInline,
        OrderAllocationInline,
    ]


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):

    list_display = (
        'order',
        'group_product',
        'quantity',
        'agreed_unit_price',
        'line_total',
    )

    search_fields = (
        'order__purchasing_group__title',
        'group_product__product__name',
    )


@admin.register(ProcurementExpense)
class ProcurementExpenseAdmin(admin.ModelAdmin):

    list_display = (
        'order',
        'category',
        'description',
        'amount',
    )

    list_filter = ('category',)


@admin.register(OrderAllocation)
class OrderAllocationAdmin(admin.ModelAdmin):

    list_display = (
        'order',
        'membership',
        'product_cost',
        'shared_expense',
        'total_amount_due',
    )

    inlines = [OrderAllocationItemInline]


@admin.register(OrderAllocationItem)
class OrderAllocationItemAdmin(admin.ModelAdmin):

    list_display = (
        'allocation',
        'order_item',
        'quantity',
        'agreed_unit_price',
        'product_cost',
    )
