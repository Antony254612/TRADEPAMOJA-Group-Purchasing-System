from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (
        ('TradePamoja Information', {
            'fields': ('role',)
        }),
    )

    add_fieldsets = UserAdmin.add_fieldsets + (
        ('TradePamoja Information', {
            'fields': ('role',)
        }),
    )

    list_display = [
        'username',
        'email',
        'role',
        'is_staff',
        'is_active',
    ]


from django.contrib import admin

# Register your models here.
