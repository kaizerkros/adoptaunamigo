import hashlib
import hmac
import math
import secrets

from django.conf import settings
from django.contrib.gis.geos import GEOSGeometry, Point
from django.db import connection
from rest_framework import serializers

from accounts.models import Shelter

from .models import AdoptionRequest, Pet


def public_area_for(point):
    angle = secrets.randbelow(360) * math.pi / 180
    offset_meters = 75 + secrets.randbelow(126)
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT ST_AsText(ST_Buffer(ST_Project(ST_GeogFromText(%s), %s, %s), %s)::geometry)",
            [point.ewkt, offset_meters, angle, 500],
        )
        geometry = cursor.fetchone()[0]
    return GEOSGeometry(geometry, srid=4326)


def location_group_for(shelter_id, latitude, longitude):
    latitude = round(latitude, 4) or 0.0
    longitude = round(longitude, 4) or 0.0
    location = f"{shelter_id}:{latitude:.4f}:{longitude:.4f}".encode()
    return hmac.new(settings.SECRET_KEY.encode(), location, hashlib.sha256).hexdigest()


class PetPublicSerializer(serializers.ModelSerializer):
    shelter_name = serializers.SerializerMethodField()
    shelter_id = serializers.IntegerField(read_only=True, allow_null=True)
    location_group = serializers.CharField(read_only=True)
    is_owner = serializers.SerializerMethodField()
    geometry = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()
    age_label = serializers.SerializerMethodField()

    class Meta:
        model = Pet
        fields = (
            "id",
            "name",
            "age_months",
            "species",
            "age_label",
            "size",
            "compatibility",
            "description",
            "photo_url",
            "status",
            "shelter_name",
            "shelter_id",
            "location_group",
            "is_owner",
            "geometry",
        )

    def get_shelter_name(self, obj):
        return obj.shelter.name if obj.shelter else "Persona adoptante"

    def get_is_owner(self, obj):
        request = self.context.get("request")
        return bool(request and request.user.is_authenticated and obj.publisher_id == request.user.id)

    def get_geometry(self, obj):
        return {
            "type": "Polygon",
            "coordinates": obj.public_area.coords,
        }

    def get_photo_url(self, obj):
        if not obj.photo:
            return None
        request = self.context.get("request")
        path = f"/media/{obj.photo.name}"
        return request.build_absolute_uri(path) if request else path

    def get_age_label(self, obj):
        if obj.age_months < 12:
            return f"{obj.age_months} meses"
        years, months = divmod(obj.age_months, 12)
        return f"{years} a{'ño' if years == 1 else 'ños'}" + (
            f" y {months} meses" if months else ""
        )


class PetCreateSerializer(serializers.ModelSerializer):
    latitude = serializers.FloatField(write_only=True, min_value=-90, max_value=90)
    longitude = serializers.FloatField(write_only=True, min_value=-180, max_value=180)
    status = serializers.ChoiceField(choices=Pet.Status.choices, required=False)

    class Meta:
        model = Pet
        fields = (
            "id",
            "name",
            "age_months",
            "species",
            "size",
            "compatibility",
            "description",
            "photo",
            "status",
            "latitude",
            "longitude",
        )
        read_only_fields = ("id",)

    def validate_compatibility(self, value):
        allowed = {"ninos", "perros", "gatos", "primerizo"}
        if not isinstance(value, list) or any(item not in allowed for item in value):
            raise serializers.ValidationError("Seleccione etiquetas de compatibilidad válidas.")
        return value

    def validate_status(self, value):
        if self.instance is None and value != Pet.Status.AVAILABLE:
            raise serializers.ValidationError(
                "Las mascotas nuevas se publican inicialmente como disponibles."
            )
        return value

    def validate_photo(self, value):
        if value and value.size > 8 * 1024 * 1024:
            raise serializers.ValidationError("La fotografía no puede superar 8 MB.")
        if value:
            extension = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}.get(
                getattr(value.image, "format", None)
            )
            if not extension:
                raise serializers.ValidationError("Use una fotografía JPG, PNG o WebP.")
            value.name = f"{secrets.token_hex(16)}{extension}"
        return value

    def create(self, validated_data):
        latitude = validated_data.pop("latitude")
        longitude = validated_data.pop("longitude")
        validated_data.pop("status", None)
        request = self.context["request"]
        shelter = None
        if request.user.role == "REFUGIO":
            try:
                shelter = request.user.shelter
            except Shelter.DoesNotExist as error:
                raise serializers.ValidationError(
                    {"detail": "La cuenta no tiene un perfil de refugio."}
                ) from error
        location_group = (
            location_group_for(shelter.id, latitude, longitude) if shelter else ""
        )
        return Pet.objects.create(
            publisher=request.user,
            shelter=shelter,
            location_group=location_group,
            public_area=public_area_for(Point(longitude, latitude, srid=4326)),
            **validated_data,
        )

    def update(self, instance, validated_data):
        latitude = validated_data.pop("latitude", None)
        longitude = validated_data.pop("longitude", None)
        if latitude is not None and longitude is not None:
            instance.public_area = public_area_for(Point(longitude, latitude, srid=4326))
            instance.location_group = (
                location_group_for(instance.shelter_id, latitude, longitude)
                if instance.shelter_id
                else ""
            )
        elif latitude is not None or longitude is not None:
            raise serializers.ValidationError(
                {"location": "latitude y longitude deben enviarse juntos."}
            )
        return super().update(instance, validated_data)


class AdoptionRequestSerializer(serializers.ModelSerializer):
    pet_name = serializers.CharField(source="pet.name", read_only=True)
    shelter_name = serializers.SerializerMethodField()
    adopter_email = serializers.EmailField(source="adopter.email", read_only=True)
    is_incoming = serializers.SerializerMethodField()

    class Meta:
        model = AdoptionRequest
        fields = (
            "id",
            "pet",
            "pet_name",
            "shelter_name",
            "adopter_email",
            "is_incoming",
            "message",
            "status",
            "created_at",
        )
        read_only_fields = ("id", "status", "created_at", "adopter_email")

    def get_shelter_name(self, obj):
        return obj.pet.shelter.name if obj.pet.shelter else "Persona adoptante"

    def get_is_incoming(self, obj):
        request = self.context.get("request")
        return bool(request and request.user.is_authenticated and obj.pet.publisher_id == request.user.id)

    def validate_pet(self, pet):
        if pet.status != Pet.Status.AVAILABLE:
            raise serializers.ValidationError("Esta mascota ya no está disponible.")
        if pet.publisher_id == self.context["request"].user.id:
            raise serializers.ValidationError("No puedes postular a una mascota que publicaste.")
        return pet

    def validate(self, attrs):
        request = self.context["request"]
        pet = attrs.get("pet")
        if (
            pet
            and AdoptionRequest.objects.filter(adopter=request.user, pet=pet).exists()
        ):
            raise serializers.ValidationError(
                {"pet": "Ya enviaste una postulación para esta mascota."}
            )
        return attrs

    def create(self, validated_data):
        return AdoptionRequest.objects.create(
            adopter=self.context["request"].user, **validated_data
        )


class AdoptionRequestStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdoptionRequest
        fields = ("status",)
