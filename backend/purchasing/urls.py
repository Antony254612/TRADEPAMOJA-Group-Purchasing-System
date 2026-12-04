
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import PurchasingGroupViewSet


router = DefaultRouter()

router.register(
    r'groups',
    PurchasingGroupViewSet,
    basename='purchasing-group'
)

urlpatterns = [
    path('', include(router.urls)),
]
