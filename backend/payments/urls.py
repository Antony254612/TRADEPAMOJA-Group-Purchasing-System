
from django.urls import path

from .views import (
    MPesaSTKPushView,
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
]
