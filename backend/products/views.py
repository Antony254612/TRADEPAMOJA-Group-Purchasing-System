
from rest_framework import viewsets
from rest_framework.parsers import (
    JSONParser,
    FormParser,
    MultiPartParser,
)

from accounts.models import User
from .models import Product
from .serializers import ProductSerializer
from .permissions import IsVerifiedSupplier


class ProductViewSet(viewsets.ModelViewSet):

    serializer_class = ProductSerializer
    permission_classes = [IsVerifiedSupplier]

    parser_classes = [
        JSONParser,
        FormParser,
        MultiPartParser,
    ]

    # Product deletion is intentionally disabled.
    http_method_names = [
        'get',
        'post',
        'put',
        'patch',
        'head',
        'options',
    ]

    def get_queryset(self):

        user = self.request.user

        # Suppliers can manage and view all their own products.
        if (
            user.is_authenticated
            and user.role == User.Role.SUPPLIER
        ):
            return Product.objects.filter(
                supplier__user=user
            ).select_related('supplier')

        # Other visitors can only browse available products.
        return Product.objects.filter(
            is_available=True
        ).select_related('supplier')

    def perform_create(self, serializer):

        supplier_profile = self.request.user.supplier_profile

        serializer.save(supplier=supplier_profile)
