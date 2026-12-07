from django.contrib.gis.geos import Point
from django.contrib.gis.measure import D
from django.db.models import Q
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from accounts.models import User

from .models import AdoptionRequest, Pet
from .permissions import IsPetOwnerOrReadOnly
from .serializers import (
    AdoptionRequestSerializer,
    AdoptionRequestStatusSerializer,
    PetCreateSerializer,
    PetPublicSerializer,
)


class PetViewSet(viewsets.ModelViewSet):
    queryset = Pet.objects.select_related("shelter", "publisher").all()
    permission_classes = [IsPetOwnerOrReadOnly]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["size"]
    search_fields = ["name", "description", "compatibility"]

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.action == "list":
            if self.request.user.is_authenticated:
                return queryset.filter(publisher=self.request.user)
            return queryset.filter(status=Pet.Status.AVAILABLE)
        if self.action in {"update", "partial_update", "destroy"}:
            return queryset.filter(publisher=self.request.user)
        if self.action == "retrieve":
            if self.request.user.is_authenticated:
                return queryset.filter(
                    Q(status=Pet.Status.AVAILABLE) | Q(publisher=self.request.user)
                )
            return queryset.filter(status=Pet.Status.AVAILABLE)
        return queryset

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return PetCreateSerializer
        return PetPublicSerializer

    def get_permissions(self):
        if self.action in {"list", "retrieve", "radar"}:
            return [AllowAny()]
        return [IsAuthenticated(), IsPetOwnerOrReadOnly()]

    def perform_create(self, serializer):
        if self.request.user.role not in {User.Role.ADOPTER, User.Role.SHELTER}:
            raise PermissionDenied("Esta cuenta no puede publicar mascotas.")
        serializer.save()

    @action(detail=False, methods=["get"], permission_classes=[AllowAny])
    def radar(self, request):
        queryset = self.get_queryset().filter(status=Pet.Status.AVAILABLE)
        latitude = request.query_params.get("lat")
        longitude = request.query_params.get("lng")
        if (latitude is None) != (longitude is None):
            raise ValidationError("lat y lng deben enviarse juntos.")
        if latitude is not None:
            try:
                latitude, longitude = float(latitude), float(longitude)
                radius = float(request.query_params.get("radio", "5000"))
            except ValueError as exc:
                raise ValidationError("Las coordenadas y el radio deben ser números.") from exc
            if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
                raise ValidationError("Coordenadas fuera de rango.")
            if not 100 <= radius <= 50000:
                raise ValidationError("El radio debe estar entre 100 y 50000 metros.")
            point = Point(longitude, latitude, srid=4326)
            queryset = queryset.filter(public_area__dwithin=(point, D(m=radius)))

        size = request.query_params.get("size")
        if size in Pet.Size.values:
            queryset = queryset.filter(size=size)
        elif size:
            raise ValidationError({"size": "Tamaño no válido."})

        max_age = request.query_params.get("edad_max")
        if max_age is not None and max_age != "":
            try:
                max_age = int(max_age)
            except ValueError as exc:
                raise ValidationError({"edad_max": "Debe ser un número entero."}) from exc
            if not 0 <= max_age <= 360:
                raise ValidationError({"edad_max": "La edad máxima debe estar entre 0 y 360 meses."})
            queryset = queryset.filter(age_months__lte=max_age)

        min_age = request.query_params.get("edad_min")
        if min_age is not None and min_age != "":
            try:
                min_age = int(min_age)
            except ValueError as exc:
                raise ValidationError({"edad_min": "Debe ser un número entero."}) from exc
            if not 0 <= min_age <= 360:
                raise ValidationError({"edad_min": "La edad mínima debe estar entre 0 y 360 meses."})
            queryset = queryset.filter(age_months__gte=min_age)

        compatibility = request.query_params.get("compatibilidad")
        if compatibility:
            if compatibility not in {"ninos", "perros", "gatos", "primerizo"}:
                raise ValidationError({"compatibilidad": "Filtro no válido."})
            queryset = queryset.filter(compatibility__contains=[compatibility])

        return Response(PetPublicSerializer(queryset, many=True, context={"request": request}).data)


class AdoptionRequestViewSet(viewsets.ModelViewSet):
    serializer_class = AdoptionRequestSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        user = self.request.user
        if user.role == User.Role.ADOPTER:
            return AdoptionRequest.objects.filter(
                Q(adopter=user) | Q(pet__publisher=user)
            ).select_related(
                "adopter", "pet", "pet__shelter", "pet__publisher"
            )
        if user.role == User.Role.SHELTER:
            return AdoptionRequest.objects.filter(
                pet__publisher=user
            ).select_related("adopter", "pet", "pet__shelter", "pet__publisher")
        return AdoptionRequest.objects.none()

    def get_serializer_class(self):
        if self.action == "partial_update":
            return AdoptionRequestStatusSerializer
        return AdoptionRequestSerializer

    def perform_create(self, serializer):
        if self.request.user.role != User.Role.ADOPTER:
            raise PermissionDenied("Solo los adoptantes pueden enviar postulaciones.")
        serializer.save()

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.pet.publisher_id != request.user.id:
            raise PermissionDenied("No puede gestionar esta postulación.")
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(AdoptionRequestSerializer(instance, context={"request": request}).data)

    def perform_update(self, serializer):
        status_value = serializer.validated_data.get("status")
        if status_value not in {
            AdoptionRequest.Status.APPROVED,
            AdoptionRequest.Status.REJECTED,
        }:
            raise ValidationError({"status": "Seleccione aprobada o rechazada."})
        serializer.save()
