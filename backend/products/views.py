
from django.db.models.deletion import ProtectedError
from rest_framework import status, viewsets
from rest_framework.parsers import JSONParser, FormParser, MultiPartParser
from rest_framework.response import Response

from accounts.models import User
from .models import Product
from .serializers import ProductSerializer
from .permissions import IsVerifiedSupplier


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [IsVerifiedSupplier]
    parser_classes = [JSONParser, FormParser, MultiPartParser]

    http_method_names = [
        'get',
        'post',
        'put',
        'patch',
        'delete',
        'head',
        'options',
    ]

    def get_queryset(self):
        user = self.request.user

        if user.is_authenticated and user.role == User.Role.SUPPLIER:
            return Product.objects.filter(
                supplier__user=user
            ).select_related('supplier')

        return Product.objects.filter(
            is_available=True
        ).select_related('supplier')

    def perform_create(self, serializer):
        supplier_profile = self.request.user.supplier_profile
        serializer.save(supplier=supplier_profile)

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()

        try:
            product.delete()

        except ProtectedError:
            return Response(
                {
                    'detail': (
                        'This product cannot be deleted because it is '
                        'linked to an existing purchasing group or order. '
                        'You can mark it as unavailable instead.'
                    )
                },
                status=status.HTTP_409_CONFLICT
            )

        return Response(status=status.HTTP_204_NO_CONTENT)
