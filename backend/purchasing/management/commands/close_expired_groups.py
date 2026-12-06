
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from purchasing.models import PurchasingGroup


class Command(BaseCommand):
    help = "Automatically close purchasing groups whose deadlines have passed."

    def handle(self, *args, **options):
        current_time = timezone.now()

        with transaction.atomic():
            expired_groups = PurchasingGroup.objects.filter(
                status=PurchasingGroup.Status.OPEN,
                closing_date__lte=current_time
            )

            expired_count = expired_groups.count()

            expired_groups.update(
                status=PurchasingGroup.Status.CLOSED
            )

        if expired_count:
            self.stdout.write(
                self.style.SUCCESS(
                    f"Successfully closed {expired_count} expired purchasing group(s)."
                )
            )
        else:
            self.stdout.write(
                self.style.SUCCESS(
                    "No expired open purchasing groups found."
                )
            )
