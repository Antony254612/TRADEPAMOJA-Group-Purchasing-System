
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from payments.models import MPesaCallback, Payment
from payments.services import retry_pending_mpesa_callbacks


class Command(BaseCommand):
    help = (
        'Process stored M-Pesa callbacks awaiting '
        'transaction verification.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--limit',
            type=int,
            default=100,
            help='Maximum number of checkout requests to process.',
        )

    def handle(self, **options):

        limit = options['limit']

        if limit < 1:
            raise CommandError('--limit must be greater than zero.')

        now = timezone.now()

        eligible_callbacks = MPesaCallback.objects.filter(
            status__in=[
                MPesaCallback.Status.RECEIVED,
                MPesaCallback.Status.UNMATCHED,
            ],
            next_attempt_at__lte=now,
            checkout_request_id__in=Payment.objects.filter(
                checkout_request_id__isnull=False
            ).values_list('checkout_request_id', flat=True),
        )

        checkout_request_ids = list(
            eligible_callbacks
            .order_by('next_attempt_at', 'received_at', 'id')
            .values_list('checkout_request_id', flat=True)
            .distinct()[:limit]
        )

        for checkout_request_id in checkout_request_ids:
            retry_pending_mpesa_callbacks(checkout_request_id)

        self.stdout.write(
            self.style.SUCCESS(
                f'Processed retry checks for '
                f'{len(checkout_request_ids)} checkout request(s).'
            )
        )
