
from django.urls import path

from .views import (
    MPesaSTKPushView,
    TraderPaymentHistoryView,
    mpesa_callback,
)


urlpatterns = [
    path(
        'mpesa/stkpush/',
        MPesaSTKPushView.as_view(),
        name='mpesa-stk-push',
    ),

    path(
        'mpesa/callback/',
        mpesa_callback,
        name='mpesa-callback',
    ),

    path(
        'my-payments/',
        TraderPaymentHistoryView.as_view(),
        name='trader-payment-history',
    ),
]
