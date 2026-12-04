
from django.contrib import admin
from .models import Order, ProcurementExpense, OrderAllocation


class ProcurementExpenseInline(admin.TabularInline):
    model = ProcurementExpense
    extra = 1


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'purchasing_group',
        'supplier',
        'total_quantity',
        'agreed_unit_price',
        'total_amount',
        'status',
        'created_at',
    )

    list_filter = ('status', 'created_at')

    search_fields = (
        'purchasing_group__title',
        'supplier__business_name',
        'supplier_reference',
    )

    inlines = [ProcurementExpenseInline]


@admin.register(ProcurementExpense)
class ProcurementExpenseAdmin(admin.ModelAdmin):
    list_display = (
        'order',
        'category',
        'description',
        'amount',
    )


@admin.register(OrderAllocation)
class OrderAllocationAdmin(admin.ModelAdmin):
    list_display = (
        'order',
        'membership',
        'product_cost',
        'shared_expense',
        'total_amount_due',
    )
