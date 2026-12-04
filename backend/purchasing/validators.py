
from django.core.exceptions import ValidationError

from accounts.models import User
from django.utils import timezone
from suppliers.models import SupplierProfile

from .models import PurchasingGroup, GroupProduct, GroupMembership


def validate_group_supplier(created_by, supplier):
    """
    Ensure the group creator is allowed to select the supplier.
    """

    if supplier is None:
        raise ValidationError(
            "A purchasing group must have a supplier."
        )

    if not supplier.is_verified:
        raise ValidationError(
            "Only verified suppliers can be selected."
        )

    if created_by.role == User.Role.SUPPLIER:

        try:
            creator_profile = created_by.supplier_profile
        except SupplierProfile.DoesNotExist:
            raise ValidationError(
                "Your account does not have a supplier profile."
            )

        if creator_profile.id != supplier.id:
            raise ValidationError(
                "Suppliers can only create groups for their own business."
            )

    elif created_by.role == User.Role.TRADER:
        pass

    else:
        raise ValidationError(
            "Only traders and suppliers can create purchasing groups."
        )


def validate_group_product(purchasing_group, product):
    """
    Ensure a product belongs to the group's supplier
    and is available for purchasing.
    """

    if product.supplier_id != purchasing_group.supplier_id:
        raise ValidationError(
            f"{product.name} does not belong to the selected supplier."
        )

    if not product.is_available:
        raise ValidationError(
            f"{product.name} is currently unavailable."
        )


def validate_membership_trader(trader, purchasing_group):
    """
    Only traders can join open purchasing groups.
    """

    if trader.role != User.Role.TRADER:
        raise ValidationError(
            "Only trader accounts can join purchasing groups."
        )

    if purchasing_group.status != PurchasingGroup.Status.OPEN:
        raise ValidationError(
            "This purchasing group is not open for membership."
        )

    if purchasing_group.closing_date <= timezone.now():

            raise ValidationError(
            "The purchasing group closing date has passed."
        )


def validate_membership_item(membership, group_product, quantity):
    """
    Validate a trader's selected product and quantity.
    """

    if membership.status != GroupMembership.Status.ACTIVE:
        raise ValidationError(
            "This membership is not active."
        )

    if membership.purchasing_group_id != group_product.purchasing_group_id:
        raise ValidationError(
            "The selected product does not belong to this purchasing group."
        )

    if quantity <= 0:
        raise ValidationError(
            "Product quantity must be greater than zero."
        )

    if quantity < group_product.minimum_order_quantity:
        raise ValidationError(
            f"Minimum order quantity for "
            f"{group_product.product.name} is "
            f"{group_product.minimum_order_quantity}."
        )

    validate_group_product(
        membership.purchasing_group,
        group_product.product
    )
