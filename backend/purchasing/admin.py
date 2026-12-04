
from django.contrib import admin

from .models import (
    PurchasingGroup,
    GroupProduct,
    GroupMembership,
    MembershipItem
)


class GroupProductInline(admin.TabularInline):
    model = GroupProduct
    extra = 1


class MembershipItemInline(admin.TabularInline):
    model = MembershipItem
    extra = 1


class GroupMembershipInline(admin.TabularInline):
    model = GroupMembership
    extra = 0
    show_change_link = True


@admin.register(PurchasingGroup)
class PurchasingGroupAdmin(admin.ModelAdmin):

    list_display = (
        'title',
        'supplier',
        'created_by',
        'fulfilment_method',
        'delivery_location',
        'status',
        'closing_date',
    )

    list_filter = (
        'status',
        'fulfilment_method',
        'closing_date',
    )

    search_fields = (
        'title',
        'supplier__business_name',
        'created_by__username',
    )

    inlines = [
        GroupProductInline,
        GroupMembershipInline,
    ]


@admin.register(GroupProduct)
class GroupProductAdmin(admin.ModelAdmin):

    list_display = (
        'purchasing_group',
        'product',
        'target_quantity',
        'unit_price',
        'minimum_order_quantity',
    )

    search_fields = (
        'purchasing_group__title',
        'product__name',
    )


@admin.register(GroupMembership)
class GroupMembershipAdmin(admin.ModelAdmin):

    list_display = (
        'trader',
        'purchasing_group',
        'status',
        'joined_at',
    )

    list_filter = ('status',)

    search_fields = (
        'trader__username',
        'purchasing_group__title',
    )

    inlines = [MembershipItemInline]


@admin.register(MembershipItem)
class MembershipItemAdmin(admin.ModelAdmin):

    list_display = (
        'membership',
        'group_product',
        'quantity',
        'created_at',
    )

    search_fields = (
        'membership__trader__username',
        'group_product__product__name',
    )
