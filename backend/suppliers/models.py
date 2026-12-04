from django.conf import settings
from django.db import models


class SupplierProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='supplier_profile'
    )

    business_name = models.CharField(max_length=200)
    business_description = models.TextField(blank=True)
    contact_person = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=20)
    business_email = models.EmailField()
    location = models.CharField(max_length=200)

    is_verified = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.business_name


from django.db import models

# Create your models here.
