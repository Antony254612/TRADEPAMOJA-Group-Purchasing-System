
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from rest_framework import serializers

from products.models import Product, BulkPricingTier
from suppliers.models import SupplierProfile

from .models import (
    PurchasingGroup,
    GroupProduct,
    GroupMembership,
    MembershipItem,
)

from .validators import (
    validate_group_supplier,
    validate_group_product,
    validate_membership_trader,
    validate_membership_item,
)


class GroupProductInputSerializer(serializers.Serializer):
    """
    Accept a product and its target quantity when creating a group.
    """

    product = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.filter(is_available=True)
    )

    target_quantity = serializers.IntegerField(
        min_value=1
    )

    def validate(self, attrs):
        product = attrs['product']
        quantity = attrs['target_quantity']

        if quantity < product.minimum_order_quantity:
            raise serializers.ValidationError({
                'target_quantity': (
                    f'Minimum order quantity for {product.name} '
                    f'is {product.minimum_order_quantity}.'
                )
            })

        return attrs


class GroupProductReadSerializer(serializers.ModelSerializer):

    product_name = serializers.CharField(
        source='product.name',
        read_only=True
    )

    product_unit = serializers.CharField(
        source='product.unit',
        read_only=True
    )

    total_quantity = serializers.IntegerField(
        read_only=True
    )

    target_reached = serializers.BooleanField(
        read_only=True
    )

    class Meta:
        model = GroupProduct

        fields = [
            'id',
            'product_name',
            'product_unit',
            'unit_price',
            'minimum_order_quantity',
            'target_quantity',
            'total_quantity',
            'target_reached',
        ]

        read_only_fields = fields


class PurchasingGroupSerializer(serializers.ModelSerializer):
    """
    Create and display purchasing groups containing multiple products.
    """

    supplier = serializers.PrimaryKeyRelatedField(
        queryset=SupplierProfile.objects.filter(is_verified=True)
    )

    supplier_name = serializers.CharField(
        source='supplier.business_name',
        read_only=True
    )

    creator_username = serializers.CharField(
        source='created_by.username',
        read_only=True
    )

    products = GroupProductInputSerializer(
        many=True,
        write_only=True
    )

    group_products = GroupProductReadSerializer(
        many=True,
        read_only=True
    )

    # Legacy field retained for compatibility.
    product_name = serializers.CharField(
        source='product.name',
        read_only=True
    )

    class Meta:
        model = PurchasingGroup

        fields = [
            'id',
            'title',
            'description',
            'supplier',
            'supplier_name',
            'creator_username',
            'products',
            'group_products',
            'product',
            'product_name',
            'target_quantity',
            'total_quantity',
            'target_reached',
            'fulfilment_method',
            'delivery_location',
            'closing_date',
            'status',
            'created_at',
        ]

        read_only_fields = [
            'id',
            'product',
            'product_name',
            'target_quantity',
            'total_quantity',
            'target_reached',
            'status',
            'created_at',
        ]

    def validate(self, attrs):
        request = self.context.get('request')

        if request is None or not request.user.is_authenticated:
            raise serializers.ValidationError(
                'Authentication is required to create a purchasing group.'
            )

        supplier = attrs['supplier']
        products = attrs.get('products', [])

        if not products:
            raise serializers.ValidationError({
                'products': 'Add at least one product to the group.'
            })

        try:
            validate_group_supplier(
                request.user,
                supplier
            )

            seen_product_ids = set()

            for item in products:
                product = item['product']

                if product.id in seen_product_ids:
                    raise serializers.ValidationError({
                        'products': (
                            f'{product.name} has been added more than once.'
                        )
                    })

                seen_product_ids.add(product.id)

                validate_group_product(
                    type(
                        'GroupSupplierReference',
                        (),
                        {'supplier_id': supplier.id}
                    )(),
                    product
                )

        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages)

        if attrs['closing_date'] <= timezone.now():
            raise serializers.ValidationError({
                'closing_date': 'The closing date must be in the future.'
            })

        return attrs

    @staticmethod
    def get_group_unit_price(product, target_quantity):
        """
        Select the applicable bulk price for the group's target quantity.
        """

        tier = BulkPricingTier.objects.filter(
            product=product,
            minimum_quantity__lte=target_quantity
        ).filter(
            Q(maximum_quantity__isnull=True) |
            Q(maximum_quantity__gte=target_quantity)
        ).order_by(
            '-minimum_quantity'
        ).first()

        if tier:
            return tier.unit_price

        return product.wholesale_price

    @transaction.atomic
    def create(self, validated_data):
        products_data = validated_data.pop('products')

        request = self.context['request']

        supplier = validated_data.pop('supplier')

        # Keep the old single-product fields populated temporarily.
        first_product = products_data[0]['product']

        first_target_quantity = products_data[0]['target_quantity']

        purchasing_group = PurchasingGroup.objects.create(
            created_by=request.user,
            supplier=supplier,
            product=first_product,
            target_quantity=first_target_quantity,
            **validated_data
        )

        for item in products_data:
            product = item['product']
            target_quantity = item['target_quantity']

            unit_price = self.get_group_unit_price(
                product,
                target_quantity
            )

            GroupProduct.objects.create(
                purchasing_group=purchasing_group,
                product=product,
                target_quantity=target_quantity,
                unit_price=unit_price,
                minimum_order_quantity=product.minimum_order_quantity
            )

        return purchasing_group


class MembershipItemInputSerializer(serializers.Serializer):
    """
    Accept an individual product selection and quantity.
    """

    group_product = serializers.PrimaryKeyRelatedField(
        queryset=GroupProduct.objects.select_related(
            'product',
            'purchasing_group'
        ).all()
    )

    quantity = serializers.IntegerField(min_value=1)


class GroupMembershipSerializer(serializers.ModelSerializer):
    """
    Allow a trader to join a group with multiple product selections.
    """

    items = MembershipItemInputSerializer(
        many=True,
        write_only=True
    )

    trader_username = serializers.CharField(
        source='trader.username',
        read_only=True
    )

    selected_items = serializers.SerializerMethodField()

    # Purchasing group information for My Purchasing Groups.
    purchasing_group_title = serializers.CharField(
        source='purchasing_group.title',
        read_only=True
    )

    fulfilment_method = serializers.CharField(
        source='purchasing_group.fulfilment_method',
        read_only=True
    )

    delivery_location = serializers.CharField(
        source='purchasing_group.delivery_location',
        read_only=True
    )

    closing_date = serializers.DateTimeField(
        source='purchasing_group.closing_date',
        read_only=True
    )

    # Additional fields used to determine who can close a group.
    group_status = serializers.CharField(
        source='purchasing_group.status',
        read_only=True
    )

    group_creator_id = serializers.SerializerMethodField()

    group_supplier_owner_id = serializers.SerializerMethodField()

    class Meta:
        model = GroupMembership

        fields = [
            'id',
            'purchasing_group',
            'purchasing_group_title',
            'trader_username',
            'items',
            'selected_items',
            'fulfilment_method',
            'delivery_location',
            'closing_date',
            'group_status',
            'group_creator_id',
            'group_supplier_owner_id',
            'status',
            'joined_at',
        ]

        read_only_fields = [
            'id',
            'purchasing_group_title',
            'trader_username',
            'selected_items',
            'fulfilment_method',
            'delivery_location',
            'closing_date',
            'group_status',
            'group_creator_id',
            'group_supplier_owner_id',
            'status',
            'joined_at',
        ]

    def get_group_creator_id(self, obj):
        return obj.purchasing_group.created_by_id

    def get_group_supplier_owner_id(self, obj):
        supplier = obj.purchasing_group.supplier

        if supplier is None:
            return None

        return supplier.user_id

    def get_selected_items(self, obj):
        return [
            {
                'id': item.id,
                'group_product_id': item.group_product_id,
                'product_name': item.group_product.product.name,
                'product_unit': item.group_product.product.unit,
                'quantity': item.quantity,
                'unit_price': item.group_product.unit_price,
                'subtotal': (
                    item.quantity * item.group_product.unit_price
                ),
            }
            for item in obj.items.select_related(
                'group_product__product'
            )
        ]

    def validate(self, attrs):
        request = self.context.get('request')

        if request is None or not request.user.is_authenticated:
            raise serializers.ValidationError(
                'Authentication is required to join a group.'
            )

        purchasing_group = attrs['purchasing_group']
        items = attrs.get('items', [])

        if not items:
            raise serializers.ValidationError({
                'items': 'Select at least one product.'
            })

        try:
            validate_membership_trader(
                request.user,
                purchasing_group
            )

            membership_reference = GroupMembership(
                purchasing_group=purchasing_group,
                trader=request.user,
                status=GroupMembership.Status.ACTIVE
            )

            seen_product_ids = set()

            for item in items:
                group_product = item['group_product']

                if group_product.id in seen_product_ids:
                    raise serializers.ValidationError({
                        'items': 'A product cannot be selected more than once.'
                    })

                seen_product_ids.add(group_product.id)

                validate_membership_item(
                    membership_reference,
                    group_product,
                    item['quantity']
                )

        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages)

        if GroupMembership.objects.filter(
            purchasing_group=purchasing_group,
            trader=request.user
        ).exists():
            raise serializers.ValidationError({
                'purchasing_group': (
                    'You have already joined this purchasing group.'
                )
            })

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data.pop('items')

        request = self.context['request']

        total_quantity = sum(
            item['quantity'] for item in items_data
        )

        membership = GroupMembership.objects.create(
            purchasing_group=validated_data['purchasing_group'],
            trader=request.user,
            quantity=total_quantity
        )

        MembershipItem.objects.bulk_create([
            MembershipItem(
                membership=membership,
                group_product=item['group_product'],
                quantity=item['quantity']
            )
            for item in items_data
        ])

        return membership
