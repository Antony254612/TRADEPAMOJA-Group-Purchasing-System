
from rest_framework import viewsets
from rest_framework.permissions import AllowAny

from .models import SupplierProfile
from .serializers import SupplierSerializer


class SupplierViewSet(viewsets.ReadOnlyModelViewSet):

    queryset = SupplierProfile.objects.filter(is_verified=True)

    serializer_class = SupplierSerializer

    permission_classes = [AllowAny]
from django.shortcuts import render

# Create your views here.
