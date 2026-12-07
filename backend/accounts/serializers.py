import re
import secrets

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.gis.geos import Point
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from .models import Shelter

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    display_name = serializers.CharField(source="first_name", max_length=150)
    password = serializers.CharField(write_only=True, min_length=10)
    shelter_name = serializers.CharField(required=False, max_length=150)
    shelter_kind = serializers.ChoiceField(choices=Shelter.Kind.choices, required=False)
    phone = serializers.CharField(required=False, allow_blank=True, max_length=20)
    latitude = serializers.FloatField(required=False, min_value=-90, max_value=90)
    longitude = serializers.FloatField(required=False, min_value=-180, max_value=180)

    class Meta:
        model = User
        fields = (
            "id",
            "display_name",
            "email",
            "password",
            "role",
            "shelter_name",
            "shelter_kind",
            "phone",
            "latitude",
            "longitude",
        )
        read_only_fields = ("id",)

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Ya existe una cuenta con este correo.")
        return value.lower()

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value

    def validate(self, attrs):
        role = attrs.get("role", User.Role.ADOPTER)
        shelter_fields = ("shelter_name", "shelter_kind", "latitude", "longitude")
        provided = [field in attrs for field in shelter_fields]
        if role == User.Role.SHELTER and not all(provided):
            raise serializers.ValidationError(
                {"role": "Para crear una cuenta de refugio indique nombre, tipo y ubicación."}
            )
        if role == User.Role.ADOPTER and any(provided):
            raise serializers.ValidationError(
                {"role": "Los datos del refugio solo aplican a cuentas de refugio."}
            )
        candidate = User(
            email=attrs["email"],
            username=attrs["email"].split("@", 1)[0],
            first_name=attrs.get("first_name", ""),
        )
        try:
            validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages}) from error
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        shelter_data = {
            key: validated_data.pop(key)
            for key in ("shelter_name", "shelter_kind", "phone", "latitude", "longitude")
            if key in validated_data
        }
        password = validated_data.pop("password")
        email = validated_data["email"]
        base_username = re.sub(r"[^a-z0-9._+-]", "", email.split("@", 1)[0].lower())[:120]
        base_username = base_username or "adoptante"
        username = base_username
        while User.objects.filter(username=username).exists():
            username = f"{base_username[:110]}-{secrets.token_hex(4)}"
        user = User.objects.create_user(
            username=username, password=password, **validated_data
        )
        if shelter_data:
            Shelter.objects.create(
                owner=user,
                name=shelter_data["shelter_name"],
                kind=shelter_data["shelter_kind"],
                phone=shelter_data.get("phone", ""),
                exact_location=Point(
                    shelter_data["longitude"], shelter_data["latitude"], srid=4326
                ),
            )
        return user
