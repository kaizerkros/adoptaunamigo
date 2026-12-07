from django.utils import timezone
from rest_framework import generics, serializers
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import RegisterSerializer


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class AppTokenSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["username"] = user.first_name or user.username
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data.update(
            {
                "email": self.user.email,
                "username": self.user.first_name or self.user.username,
                "role": self.user.role,
            }
        )
        return data


class TokenView(TokenObtainPairView):
    serializer_class = AppTokenSerializer


class GpsConsentView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        consented = request.data.get("consented")
        if not isinstance(consented, bool):
            raise serializers.ValidationError(
                {"consented": "Indique true o false para el consentimiento GPS."}
            )
        request.user.gps_consent = consented
        request.user.gps_consent_at = timezone.now() if consented else None
        request.user.save(update_fields=["gps_consent", "gps_consent_at"])
        return Response({"gps_consent": request.user.gps_consent})
