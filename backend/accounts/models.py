from django.contrib.auth.models import AbstractUser
from django.contrib.gis.db import models
from django.core.validators import RegexValidator
from django.db.models.functions import Lower


class User(AbstractUser):
    class Role(models.TextChoices):
        ADOPTER = "ADOPTANTE", "Adoptante"
        SHELTER = "REFUGIO", "Refugio / hogar temporal"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=12, choices=Role.choices, default=Role.ADOPTER)
    gps_consent = models.BooleanField(default=False)
    gps_consent_at = models.DateTimeField(null=True, blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower("email"), name="accounts_user_email_ci_unique")
        ]

    def __str__(self):
        return self.email


class Shelter(models.Model):
    class Kind(models.TextChoices):
        SHELTER = "REFUGIO", "Refugio"
        FOSTER = "HOGAR_TEMPORAL", "Hogar temporal"

    owner = models.OneToOneField(User, on_delete=models.CASCADE, related_name="shelter")
    name = models.CharField(max_length=150)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    phone = models.CharField(
        max_length=20,
        validators=[RegexValidator(r"^[0-9+() -]{7,20}$", "Ingrese un teléfono válido.")],
        blank=True,
    )
    exact_location = models.PointField(srid=4326, geography=True)
    verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
