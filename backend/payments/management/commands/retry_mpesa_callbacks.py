from django.core.management.base import BaseCommand, CommandError

from payments.models import MPesaCallback, Payment
from payments.services import retry_pending_mpesa_callbacks


class Command(BaseCommand):
    help = 'Retry stored M-Pesa callbacks awaiting transaction verification.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--limit',
            type=int,
            default=100,
            help='Maximum number of checkout requests to retry (default: 100).',
        )

    def handle(self, **options):
        limit = options['limit']
        if limit < 1:
            raise CommandError('--limit must be greater than zero.')

        checkout_request_ids = list(
            MPesaCallback.objects.filter(
                status__in=[
                    MPesaCallback.Status.RECEIVED,
                    MPesaCallback.Status.UNMATCHED,
                ],
                checkout_request_id__in=Payment.objects.filter(
                    checkout_request_id__isnull=False
                ).values_list('checkout_request_id', flat=True),
            )
            .order_by()
            .values_list('checkout_request_id', flat=True)
            .distinct()
            [:limit]
        )

        for checkout_request_id in checkout_request_ids:
            retry_pending_mpesa_callbacks(checkout_request_id)

        self.stdout.write(
            self.style.SUCCESS(
                'Retried callbacks for '
                f'{len(checkout_request_ids)} checkout request(s).'
            )
        )
