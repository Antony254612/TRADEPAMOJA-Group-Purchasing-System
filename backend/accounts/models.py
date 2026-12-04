from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        TRADER = 'TRADER', 'Trader'
        SUPPLIER = 'SUPPLIER', 'Supplier'
        ADMIN = 'ADMIN', 'Administrator'

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.TRADER
    )

    def __str__(self):
        return f"{self.username} ({self.role})"


from django.db import models

# Create your models here.
