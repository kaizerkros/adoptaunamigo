from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from accounts.views import RegisterView, TokenView, GpsConsentView
from pets.views import AdoptionRequestViewSet, PetViewSet

router = DefaultRouter()
router.register("mascotas", PetViewSet, basename="mascota")
router.register("solicitudes", AdoptionRequestViewSet, basename="solicitud")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/auth/registro/", RegisterView.as_view(), name="registro"),
    path("api/v1/auth/token/", TokenView.as_view(), name="token_obtain_pair"),
    path("api/v1/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api/v1/auth/consentimiento-gps/", GpsConsentView.as_view(), name="gps_consent"),
    path("api/v1/", include(router.urls)),
]
