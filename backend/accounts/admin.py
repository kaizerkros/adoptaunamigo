from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Shelter, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("email",)
    list_display = ("email", "username", "role", "is_staff", "is_active")
    fieldsets = BaseUserAdmin.fieldsets + (
        ("AdoptaUnAmigo", {"fields": ("role", "gps_consent", "gps_consent_at")}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ("AdoptaUnAmigo", {"fields": ("email", "role")}),
    )


@admin.register(Shelter)
class ShelterAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "kind", "verified")
    list_filter = ("kind", "verified")
