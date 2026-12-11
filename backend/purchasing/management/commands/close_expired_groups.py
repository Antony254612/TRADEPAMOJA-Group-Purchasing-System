
from django.core.management.base import BaseCommand
from django.utils import timezone

from purchasing.models import PurchasingGroup
from purchasing.services import close_group_and_generate_order

from orders.models import Order


class Command(BaseCommand):
    help = (
        "Automatically close expired purchasing groups "
        "and generate pending supplier orders."
    )

    def handle(self, *args, **options):

        current_time = timezone.now()

        expired_groups = PurchasingGroup.objects.filter(
            status__in=[
                PurchasingGroup.Status.OPEN,
                PurchasingGroup.Status.CLOSED
            ],
            closing_date__lte=current_time
        ).order_by('id')

        group_ids = list(
            expired_groups.values_list('id', flat=True)
        )

        processed_count = 0
        orders_created = 0
        existing_orders = 0
        groups_without_orders = 0
        failed_count = 0

        for group_id in group_ids:

            try:
                order_existed = Order.objects.filter(
                    purchasing_group_id=group_id
                ).exists()

                group, order = close_group_and_generate_order(
                    group_id
                )

                processed_count += 1

                if order:
                    if order_existed:
                        existing_orders += 1
                    else:
                        orders_created += 1

                    self.stdout.write(
                        self.style.SUCCESS(
                            f"Group #{group.id}: processed successfully. "
                            f"Order #{order.id} is {order.status}."
                        )
                    )

                else:
                    groups_without_orders += 1

                    self.stdout.write(
                        self.style.WARNING(
                            f"Group #{group.id}: closed, but no order "
                            "was generated because there are no active "
                            "product selections."
                        )
                    )

            except Exception as exc:
                failed_count += 1

                self.stdout.write(
                    self.style.ERROR(
                        f"Group #{group_id} failed: {exc}"
                    )
                )

        self.stdout.write("")
        self.stdout.write("========== EXPIRY SUMMARY ==========")
        self.stdout.write(
            f"Groups processed: {processed_count}"
        )
        self.stdout.write(
            f"New supplier orders created: {orders_created}"
        )
        self.stdout.write(
            f"Existing orders found: {existing_orders}"
        )
        self.stdout.write(
            f"Groups without orders: {groups_without_orders}"
        )
        self.stdout.write(
            f"Failed groups: {failed_count}"
        )
        self.stdout.write("====================================")
