from rest_framework.permissions import SAFE_METHODS, BasePermission

class IsPetOwnerOrReadOnly(BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return (
            request.user.is_authenticated
            and obj.publisher_id == request.user.id
        )


class IsAdopter(BasePermission):
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated
            and request.user.role == "ADOPTANTE"
        )
