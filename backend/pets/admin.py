from django.contrib import admin

from .models import AdoptionRequest, Pet


@admin.register(Pet)
class PetAdmin(admin.ModelAdmin):
    list_display = ("name", "shelter", "size", "age_months", "status", "created_at")
    list_filter = ("status", "size")
    search_fields = ("name", "shelter__name")
    readonly_fields = ("public_area",)


@admin.register(AdoptionRequest)
class AdoptionRequestAdmin(admin.ModelAdmin):
    list_display = ("pet", "adopter", "status", "created_at")
    list_filter = ("status",)
    readonly_fields = ("adopter", "pet", "message", "created_at")
