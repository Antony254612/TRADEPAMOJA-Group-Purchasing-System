
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import PermissionDenied, NotFound
from rest_framework.response import Response

from .models import SupplierProfile
from .serializers import SupplierSerializer


class SupplierViewSet(viewsets.ReadOnlyModelViewSet):

    queryset = SupplierProfile.objects.filter(is_verified=True)

    serializer_class = SupplierSerializer

    permission_classes = [AllowAny]

    @action(
        detail=False,
        methods=['get'],
        permission_classes=[IsAuthenticated],
        url_path='my-profile'
    )
    def my_profile(self, request):

        if request.user.role != 'SUPPLIER':
            raise PermissionDenied(
                'Only supplier accounts can access this profile.'
            )

        try:
            supplier = request.user.supplier_profile
        except SupplierProfile.DoesNotExist:
            raise NotFound(
                'No supplier profile is associated with this account.'
            )

        if not supplier.is_verified:
            raise PermissionDenied(
                'Your supplier profile must be verified before creating groups.'
            )

        serializer = self.get_serializer(supplier)

        return Response(serializer.data)
