
from rest_framework import mixins, viewsets, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from rest_framework.decorators import action
from rest_framework.response import Response

from .services import close_group_and_generate_order

from .models import PurchasingGroup, GroupMembership

from .serializers import (
    PurchasingGroupSerializer,
    GroupMembershipSerializer,
)


class PurchasingGroupViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet
):
    serializer_class = PurchasingGroupSerializer

    def get_queryset(self):
        return PurchasingGroup.objects.filter(
            status=PurchasingGroup.Status.OPEN
        ).prefetch_related(
            'group_products__product'
        )

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]

        return [IsAuthenticated()]

    def perform_create(self, serializer):
        user = self.request.user

        if user.role not in ['TRADER', 'SUPPLIER']:
            raise PermissionDenied(
                'Only traders and suppliers can create purchasing groups.'
            )

        serializer.save()

    @action(detail=True, methods=['post'], url_path='close')
    def close_group(self, request, pk=None):
        group = self.get_object()

        # Only the group creator or owning supplier can close it.
        is_creator = group.created_by_id == request.user.id

        is_supplier_owner = (
            group.supplier is not None
            and group.supplier.user_id == request.user.id
        )

        if not (is_creator or is_supplier_owner):
            return Response(
                {
                    'detail': (
                        'Only the group creator or its supplier '
                        'can close this purchasing group.'
                    )
                },
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            group, order = close_group_and_generate_order(group.id)

        except ValueError as exc:
            return Response(
                {'detail': str(exc)},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            {
                'message': 'Purchasing group closed successfully.',
                'group_id': group.id,
                'group_status': group.status,
                'order_created': order is not None,
                'order_id': order.id if order else None,
                'order_status': order.status if order else None,
                'total_amount': str(order.total_amount) if order else None,
            },
            status=status.HTTP_200_OK
        )


class GroupMembershipViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet
):
    serializer_class = GroupMembershipSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return GroupMembership.objects.filter(
            trader=self.request.user
        ).select_related(
            'trader',
            'purchasing_group'
        ).prefetch_related(
            'items__group_product__product'
        )
