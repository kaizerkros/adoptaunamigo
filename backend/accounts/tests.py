from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

User = get_user_model()


class RegistrationTests(APITestCase):
    def test_registration_hashes_password_and_returns_no_password(self):
        response = self.client.post(
            "/api/v1/auth/registro/",
            {
                "display_name": "Persona Adoptante",
                "email": "persona@example.com",
                "password": "un-password-seguro",
                "role": "ADOPTANTE",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertNotIn("password", response.data)
        user = User.objects.get(email="persona@example.com")
        self.assertTrue(user.check_password("un-password-seguro"))

    def test_shelter_requires_private_location(self):
        response = self.client.post(
            "/api/v1/auth/registro/",
            {
                "display_name": "Refugio Patitas",
                "email": "refugio@example.com",
                "password": "un-password-seguro",
                "role": "REFUGIO",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(email="refugio@example.com").exists())
