
from rest_framework import viewsets
from rest_framework.permissions import AllowAny

from .models import PurchasingGroup
from .serializers import PurchasingGroupSerializer


class PurchasingGroupViewSet(viewsets.ReadOnlyModelViewSet):

    queryset = PurchasingGroup.objects.filter(
        status=PurchasingGroup.Status.OPEN
    ).select_related(
        'product',
        'created_by'
    )

    serializer_class = PurchasingGroupSerializer

    permission_classes = [AllowAny]
from django.shortcuts import render

# Create your views here.
