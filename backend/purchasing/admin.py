
from django.contrib import admin
from .models import PurchasingGroup, GroupMembership


class GroupMembershipInline(admin.TabularInline):
    model = GroupMembership
    extra = 0


@admin.register(PurchasingGroup)
class PurchasingGroupAdmin(admin.ModelAdmin):

    list_display = (
        'title',
        'product',
        'created_by',
        'target_quantity',
        'status',
        'closing_date',
    )

    list_filter = ('status', 'closing_date')

    search_fields = (
        'title',
        'product__name',
        'created_by__username',
    )

    inlines = [GroupMembershipInline]


@admin.register(GroupMembership)
class GroupMembershipAdmin(admin.ModelAdmin):

    list_display = (
        'trader',
        'purchasing_group',
        'quantity',
        'status',
        'joined_at',
    )

    list_filter = ('status',)
    search_fields = ('trader__username', 'purchasing_group__title')
from django.contrib import admin

# Register your models here.
