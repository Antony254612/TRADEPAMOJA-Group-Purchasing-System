
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    PurchasingGroupViewSet,
    GroupMembershipViewSet,
)


router = DefaultRouter()

router.register(
    r'groups',
    PurchasingGroupViewSet,
    basename='purchasing-group'
)

router.register(
    r'memberships',
    GroupMembershipViewSet,
    basename='group-membership'
)


urlpatterns = [
    path('', include(router.urls)),
]
