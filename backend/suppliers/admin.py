from django.contrib import admin
from .models import SupplierProfile


@admin.register(SupplierProfile)
class SupplierProfileAdmin(admin.ModelAdmin):
    list_display = (
        'business_name',
        'contact_person',
        'phone_number',
        'location',
        'is_verified',
    )

    list_filter = ('is_verified', 'location')

    search_fields = (
        'business_name',
        'contact_person',
        'phone_number',
        'business_email',
    )


from django.contrib import admin

# Register your models here.
