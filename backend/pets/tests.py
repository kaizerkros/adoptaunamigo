from django.contrib.auth import get_user_model
from django.contrib.gis.geos import Point
from django.urls import reverse
from rest_framework.test import APITestCase

from accounts.models import Shelter
from .models import AdoptionRequest, Pet
from .serializers import location_group_for, public_area_for

User = get_user_model()


class RadarPrivacyTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="refugio", email="refugio@example.com", password="un-password-seguro",
            role=User.Role.SHELTER,
        )
        self.shelter = Shelter.objects.create(
            owner=self.owner, name="Patitas", kind=Shelter.Kind.SHELTER,
            exact_location=Point(-70.58, -33.615, srid=4326),
        )
        Pet.objects.create(
            publisher=self.owner,
            shelter=self.shelter,
            name="Luna",
            age_months=6,
            size=Pet.Size.SMALL,
            description="Muy cariñosa",
            compatibility=["ninos"],
            public_area=public_area_for(Point(-70.58, -33.615, srid=4326)),
        )

    def test_public_radar_never_serializes_exact_shelter_location_or_phone(self):
        response = self.client.get(reverse("mascota-radar"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        pet = response.data[0]
        self.assertIn("geometry", pet)
        self.assertNotIn("exact_location", pet)
        self.assertNotIn("latitude", pet)
        self.assertNotIn("phone", pet)
        self.assertEqual(pet["shelter_id"], self.shelter.id)
        self.assertEqual(pet["location_group"], "")

    def test_shelter_location_groups_are_private_and_stable_for_the_same_point(self):
        first_group = location_group_for(self.shelter.id, -33.61501, -70.58001)
        same_group = location_group_for(self.shelter.id, -33.61502, -70.58002)
        different_group = location_group_for(self.shelter.id, -33.616, -70.58)

        self.assertEqual(first_group, same_group)
        self.assertNotEqual(first_group, different_group)
        self.assertNotIn("-33.615", first_group)
        self.assertNotIn("-70.580", first_group)

    def test_radar_groups_shelter_pets_by_private_location(self):
        self.client.force_authenticate(self.owner)
        payload = {
            "age_months": 8,
            "species": Pet.Species.DOG,
            "size": Pet.Size.MEDIUM,
            "description": "En adopción",
        }
        created = []
        for name, latitude, longitude in (
            ("Mora", -33.61501, -70.58001),
            ("Nube", -33.61502, -70.58002),
            ("Luna", -33.616, -70.58),
        ):
            response = self.client.post(
                reverse("mascota-list"),
                {
                    **payload,
                    "name": name,
                    "latitude": latitude,
                    "longitude": longitude,
                },
                format="json",
            )
            self.assertEqual(response.status_code, 201, response.data)
            created.append(response.data["id"])

        radar_response = self.client.get(reverse("mascota-radar"))
        pets_by_id = {pet["id"]: pet for pet in radar_response.data}

        self.assertEqual(
            pets_by_id[created[0]]["location_group"],
            pets_by_id[created[1]]["location_group"],
        )
        self.assertNotEqual(
            pets_by_id[created[0]]["location_group"],
            pets_by_id[created[2]]["location_group"],
        )

    def test_invalid_coordinates_are_rejected(self):
        response = self.client.get(reverse("mascota-radar"), {"lat": "91", "lng": "0"})
        self.assertEqual(response.status_code, 400)

    def test_refuge_cannot_edit_another_refuges_pet(self):
        other_owner = User.objects.create_user(
            username="otro-refugio",
            email="otro@example.com",
            password="un-password-seguro",
            role=User.Role.SHELTER,
        )
        other_shelter = Shelter.objects.create(
            owner=other_owner,
            name="Hogar amigo",
            kind=Shelter.Kind.FOSTER,
            exact_location=Point(-70.6, -33.62, srid=4326),
        )
        pet = Pet.objects.create(
            publisher=other_owner,
            shelter=other_shelter,
            name="Max",
            age_months=12,
            size=Pet.Size.MEDIUM,
            description="Sociable",
            public_area=public_area_for(Point(-70.6, -33.62, srid=4326)),
        )

        self.client.force_authenticate(self.owner)
        response = self.client.patch(
            reverse("mascota-detail", args=[pet.id]),
            {"description": "Cambio no autorizado"},
            format="json",
        )

        self.assertEqual(response.status_code, 404)
        pet.refresh_from_db()
        self.assertEqual(pet.description, "Sociable")

    def test_refuge_can_update_adoption_request_status(self):
        adopter = User.objects.create_user(
            username="adoptante",
            email="adoptante@example.com",
            password="un-password-seguro",
            role=User.Role.ADOPTER,
        )
        pet = Pet.objects.get(name="Luna")
        application = AdoptionRequest.objects.create(
            adopter=adopter, pet=pet, message="Quiero adoptar"
        )
        self.client.force_authenticate(self.owner)

        response = self.client.patch(
            reverse("solicitud-detail", args=[application.id]),
            {"status": AdoptionRequest.Status.APPROVED},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], AdoptionRequest.Status.APPROVED)
        application.refresh_from_db()
        self.assertEqual(application.status, AdoptionRequest.Status.APPROVED)

    def test_adopter_can_publish_manage_and_receive_requests_for_a_pet(self):
        publisher = User.objects.create_user(
            username="publicadora",
            email="publicadora@example.com",
            password="un-password-seguro",
            role=User.Role.ADOPTER,
        )
        self.client.force_authenticate(publisher)
        response = self.client.post(
            reverse("mascota-list"),
            {
                "name": "Mora",
                "age_months": 8,
                "species": Pet.Species.RABBIT,
                "size": Pet.Size.MEDIUM,
                "compatibility": ["perros"],
                "description": "Tranquila y juguetona",
                "latitude": -33.615,
                "longitude": -70.58,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201, response.data)
        pet = Pet.objects.get(pk=response.data["id"])
        self.assertEqual(pet.publisher, publisher)
        self.assertIsNone(pet.shelter)
        self.assertEqual(pet.species, Pet.Species.RABBIT)
        self.assertEqual(pet.location_group, "")

        radar_response = self.client.get(reverse("mascota-radar"))
        published_pet = next(item for item in radar_response.data if item["id"] == pet.id)
        self.assertEqual(published_pet["shelter_name"], "Persona adoptante")
        self.assertIsNone(published_pet["shelter_id"])
        self.assertEqual(published_pet["location_group"], "")
        self.assertTrue(published_pet["is_owner"])

        self_response = self.client.post(
            reverse("solicitud-list"),
            {"pet": pet.id, "message": "Me interesa mi propia publicación"},
            format="json",
        )
        self.assertEqual(self_response.status_code, 400)

        applicant = User.objects.create_user(
            username="interesada",
            email="interesada@example.com",
            password="un-password-seguro",
            role=User.Role.ADOPTER,
        )
        self.client.force_authenticate(applicant)
        application_response = self.client.post(
            reverse("solicitud-list"),
            {"pet": pet.id, "message": "Quiero conocer a Mora"},
            format="json",
        )
        self.assertEqual(application_response.status_code, 201, application_response.data)

        self.client.force_authenticate(publisher)
        requests_response = self.client.get(reverse("solicitud-list"))
        self.assertEqual(requests_response.status_code, 200)
        self.assertTrue(requests_response.data[0]["is_incoming"])

        update_request_response = self.client.patch(
            reverse("solicitud-detail", args=[requests_response.data[0]["id"]]),
            {"status": AdoptionRequest.Status.APPROVED},
            format="json",
        )
        self.assertEqual(update_request_response.status_code, 200)
        self.assertEqual(
            update_request_response.data["status"], AdoptionRequest.Status.APPROVED
        )

    def test_pet_creation_rejects_invalid_name_age_and_species(self):
        adopter = User.objects.create_user(
            username="adoptante",
            email="adoptante@example.com",
            password="un-password-seguro",
            role=User.Role.ADOPTER,
        )
        self.client.force_authenticate(adopter)
        data = {
            "name": "Mora",
            "age_months": 8,
            "species": Pet.Species.DOG,
            "size": Pet.Size.MEDIUM,
            "description": "Tranquila",
            "latitude": -33.615,
            "longitude": -70.58,
        }

        invalid_values = (
            ("name", "NombreDeMascotaLargo"),
            ("name", "Mora!"),
            ("age_months", 1000),
            ("species", "DRAGON"),
        )
        for field, value in invalid_values:
            with self.subTest(field=field, value=value):
                response = self.client.post(
                    reverse("mascota-list"),
                    {**data, field: value},
                    format="json",
                )
                self.assertEqual(response.status_code, 400, response.data)
