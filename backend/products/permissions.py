
from rest_framework.permissions import BasePermission, SAFE_METHODS

from accounts.models import User


class IsVerifiedSupplier(BasePermission):
    """
    Allows public read access.
    Only verified suppliers can create or update products.
    Suppliers can only update their own products.
    """

    def has_permission(self, request, view):

        # Anyone can browse available products.
        if request.method in SAFE_METHODS:
            return True

        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.role != User.Role.SUPPLIER:
            return False

        try:
            return user.supplier_profile.is_verified
        except User.supplier_profile.RelatedObjectDoesNotExist:
            return False

    def has_object_permission(self, request, view, obj):

        if request.method in SAFE_METHODS:
            return True

        return obj.supplier.user_id == request.user.id
