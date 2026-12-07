import uuid
from pathlib import Path

from django.conf import settings
from django.contrib.gis.db import models
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator

from accounts.models import Shelter


def pet_photo_upload_path(instance, filename):
    extension = Path(filename).suffix.lower()
    return f"pets/{uuid.uuid4().hex}{extension}"


class Pet(models.Model):
    class Size(models.TextChoices):
        SMALL = "PEQUENO", "Pequeño"
        MEDIUM = "MEDIANO", "Mediano"
        LARGE = "GRANDE", "Grande"

    class Species(models.TextChoices):
        DOG = "PERRO", "Perro"
        CAT = "GATO", "Gato"
        RABBIT = "CONEJO", "Conejo"
        OTHER = "OTROS", "Otros"

    class Status(models.TextChoices):
        AVAILABLE = "DISPONIBLE", "Disponible"
        IN_PROCESS = "EN_PROCESO", "En proceso"
        ADOPTED = "ADOPTADO", "Adoptado"

    publisher = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="published_pets"
    )
    shelter = models.ForeignKey(
        Shelter,
        on_delete=models.CASCADE,
        related_name="pets",
        null=True,
        blank=True,
    )
    name = models.CharField(
        max_length=15,
        validators=[
            RegexValidator(
                r"^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ]+$",
                "El nombre admite solo letras y números, con un máximo de 15 caracteres.",
            )
        ],
    )
    age_months = models.PositiveIntegerField(
        validators=[MinValueValidator(0), MaxValueValidator(999)]
    )
    species = models.CharField(
        max_length=10, choices=Species.choices, default=Species.DOG
    )
    size = models.CharField(max_length=10, choices=Size.choices)
    compatibility = models.JSONField(default=list, blank=True)
    description = models.TextField()
    photo = models.ImageField(upload_to=pet_photo_upload_path, blank=True)
    location_group = models.CharField(max_length=64, blank=True, default="")
    public_area = models.PolygonField(srid=4326, geography=True)
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.AVAILABLE
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class AdoptionRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDIENTE", "Pendiente"
        APPROVED = "APROBADA", "Aprobada"
        REJECTED = "RECHAZADA", "Rechazada"

    adopter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="adoption_requests"
    )
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name="adoption_requests")
    message = models.TextField()
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["adopter", "pet"], name="one_adoption_request_per_adopter_pet"
            )
        ]
        ordering = ["-created_at"]
