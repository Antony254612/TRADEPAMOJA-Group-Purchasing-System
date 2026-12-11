
from django.urls import path
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from .views import RegisterView, LogoutView, CurrentUserView
from .dashboard_views import (
    TraderDashboardView,
    SupplierDashboardView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),

    path('login/', TokenObtainPairView.as_view(), name='login'),

    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    path('logout/', LogoutView.as_view(), name='logout'),

    path('me/', CurrentUserView.as_view(), name='current_user'),

    path(
        'trader/dashboard/',
        TraderDashboardView.as_view(),
        name='trader_dashboard'
    ),

    path(
        'supplier/dashboard/',
        SupplierDashboardView.as_view(),
        name='supplier_dashboard'
    ),
]
