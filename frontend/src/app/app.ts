import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { finalize } from 'rxjs';

import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { AdoptionRequest, Pet, RadarFilters } from './pet.model';
import { RadarMapComponent } from './radar-map.component';

@Component({
  selector: 'app-root',
  imports: [DatePipe, FormsModule, RadarMapComponent, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  pets: Pet[] = [];
  myPets: Pet[] = [];
  adoptionRequests: AdoptionRequest[] = [];
  selectedPet: Pet | null = null;
  userLocation: { lat: number; lng: number } | null = null;
  page: 'radar' | 'login' | 'register' | 'publish' | 'requests' | 'pets' = 'radar';
  loading = false;
  saving = false;
  showConsent = false;
  showApplication = false;
  errorMessage = '';
  successMessage = '';
  email = '';
  password = '';
  displayName = '';
  accountRole: 'ADOPTANTE' | 'REFUGIO' = 'ADOPTANTE';
  shelterName = '';
  shelterKind: 'REFUGIO' | 'HOGAR_TEMPORAL' = 'REFUGIO';
  shelterPhone = '';
  shelterLatitude: number | null = null;
  shelterLongitude: number | null = null;
  petName = '';
  petAge: number | null = 6;
  petSpecies: Pet['species'] = 'PERRO';
  petSize: Pet['size'] = 'MEDIANO';
  petDescription = '';
  petLatitude: number | null = null;
  petLongitude: number | null = null;
  petLocation: { lat: number; lng: number } | null = null;
  petLocationMethod: 'current' | 'map' | null = null;
  locatingPet = false;
  petPhoto: File | null = null;
  publishStep = 1;
  applicationMessage = '';
  ageStage = 'all';
  filters: RadarFilters = { radio: 5000 };
  readonly sizes = [
    { value: '', label: 'Todos los tamaños' },
    { value: 'PEQUENO', label: 'Pequeño' },
    { value: 'MEDIANO', label: 'Mediano' },
    { value: 'GRANDE', label: 'Grande' },
  ];
  readonly speciesOptions: { value: Pet['species']; label: string }[] = [
    { value: 'PERRO', label: 'Perro' },
    { value: 'GATO', label: 'Gato' },
    { value: 'CONEJO', label: 'Conejo' },
    { value: 'OTROS', label: 'Otros' },
  ];

  get isPetNameValid(): boolean {
    return /^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ]{1,15}$/.test(this.petName);
  }

  get isPetAgeValid(): boolean {
    return (
      this.petAge !== null &&
      Number.isInteger(this.petAge) &&
      this.petAge >= 0 &&
      this.petAge <= 999
    );
  }

  speciesLabel(species: Pet['species']): string {
    return this.speciesOptions.find((option) => option.value === species)?.label ?? 'Otros';
  }

  get passwordStrength(): number {
    if (!this.password) return 0;

    return (
      Number(this.password.length >= 10) +
      Number(this.password.length >= 14) +
      Number(/[a-z]/.test(this.password) && /[A-Z]/.test(this.password)) +
      Number(/\d/.test(this.password)) +
      Number(/[^A-Za-z0-9]/.test(this.password))
    );
  }

  get passwordStrengthTone(): string {
    if (this.passwordStrength === 0) return 'empty';
    if (this.passwordStrength <= 2) return 'weak';
    if (this.passwordStrength === 3) return 'fair';
    if (this.passwordStrength === 4) return 'good';
    return 'strong';
  }

  get passwordStrengthLabel(): string {
    switch (this.passwordStrength) {
      case 0:
        return 'Sin evaluar';
      case 1:
        return 'Muy débil';
      case 2:
        return 'Débil';
      case 3:
        return 'Aceptable';
      case 4:
        return 'Fuerte';
      default:
        return 'Muy fuerte';
    }
  }

  ngOnInit(): void {
    this.loadPets();
  }

  loadPets(): void {
    this.loading = true;
    this.api
      .getPets({
        ...this.filters,
        ...(this.userLocation ?? {}),
      })
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (pets) => {
          this.pets = pets;
          if (this.selectedPet) {
            this.selectedPet = pets.find((pet) => pet.id === this.selectedPet?.id) ?? null;
          }
          this.errorMessage = '';
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.errorText(error, 'No pudimos cargar el radar. Intenta de nuevo.');
        },
      });
  }

  setPage(page: App['page']): void {
    this.page = page;
    this.errorMessage = '';
    this.successMessage = '';
    if (page === 'requests') this.loadAdoptionRequests();
    if (page === 'pets') this.loadMyPets();
  }

  loadMyPets(): void {
    this.api.getMyPets().subscribe({
      next: (pets) => {
        this.myPets = pets;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.errorText(error, 'No pudimos cargar tus mascotas.');
      },
    });
  }

  updatePetStatus(pet: Pet, status: Pet['status']): void {
    this.api.updatePetStatus(pet.id, status).subscribe({
      next: (updated) => {
        this.myPets = this.myPets.map((item) =>
          item.id === updated.id ? { ...item, status: updated.status } : item,
        );
        this.successMessage = 'Disponibilidad actualizada.';
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.errorText(error, 'No pudimos cambiar la disponibilidad.');
      },
    });
  }

  loadAdoptionRequests(): void {
    this.api.getAdoptionRequests().subscribe({
      next: (requests) => {
        this.adoptionRequests = requests;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.errorText(error, 'No pudimos cargar tus solicitudes.');
      },
    });
  }

  updateAdoptionRequest(request: AdoptionRequest, status: 'APROBADA' | 'RECHAZADA'): void {
    this.api.updateAdoptionRequest(request.id, status).subscribe({
      next: (updated) => {
        this.adoptionRequests = this.adoptionRequests.map((item) =>
          item.id === updated.id ? updated : item,
        );
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.errorText(error, 'No pudimos actualizar la solicitud.');
      },
    });
  }

  applyFilters(): void {
    this.loadPets();
  }

  setAgeStage(stage: string): void {
    this.ageStage = stage;
    this.filters = { ...this.filters, edad_min: undefined, edad_max: undefined };
    if (stage === 'puppy') this.filters.edad_max = 12;
    if (stage === 'adult') {
      this.filters.edad_min = 13;
      this.filters.edad_max = 84;
    }
    if (stage === 'senior') this.filters.edad_min = 85;
    this.loadPets();
  }

  setRadius(radius: number): void {
    this.filters = { ...this.filters, radio: radius };
    this.loadPets();
  }

  clearFilters(): void {
    this.ageStage = 'all';
    this.filters = { radio: 5000 };
    this.loadPets();
  }

  askForLocation(): void {
    this.showConsent = true;
  }

  acceptLocationConsent(): void {
    this.showConsent = false;
    if (this.auth.session()) {
      this.api.updateGpsConsent(true).subscribe({
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.errorText(error, 'No pudimos guardar tu consentimiento GPS.');
        },
      });
    }
    if (!navigator.geolocation) {
      this.errorMessage = 'Este navegador no permite consultar la ubicación.';
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.userLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        this.loadPets();
      },
      () => {
        this.errorMessage = 'No pudimos obtener tu ubicación. Puedes seguir explorando sin GPS.';
        this.loadPets();
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  selectPet(pet: Pet): void {
    this.selectedPet = pet;
  }

  beginApplication(): void {
    if (!this.auth.session()) {
      this.setPage('login');
      return;
    }
    if (this.auth.session()?.role !== 'ADOPTANTE') {
      this.errorMessage = 'Solo una cuenta adoptante puede enviar una postulación.';
      return;
    }
    this.showApplication = true;
  }

  submitApplication(): void {
    if (!this.selectedPet) return;
    this.saving = true;
    this.api
      .createAdoptionRequest(this.selectedPet.id, this.applicationMessage)
      .pipe(finalize(() => (this.saving = false)))
      .subscribe({
        next: () => {
          this.showApplication = false;
          this.applicationMessage = '';
          this.successMessage = '¡Listo! Tu postulación fue enviada al refugio.';
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.errorText(error, 'No pudimos enviar la postulación.');
        },
      });
  }

  signIn(): void {
    this.saving = true;
    this.auth
      .login(this.email, this.password)
      .pipe(finalize(() => (this.saving = false)))
      .subscribe({
        next: () => {
          this.page = 'radar';
          this.password = '';
          this.successMessage = 'Sesión iniciada correctamente.';
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.errorText(error, 'Correo o contraseña incorrectos.');
        },
      });
  }

  signUp(): void {
    const data: Record<string, string> = {
      display_name: this.displayName.trim(),
      email: this.email.trim(),
      password: this.password,
      role: this.accountRole,
    };
    if (this.accountRole === 'REFUGIO') {
      Object.assign(data, {
        shelter_name: this.shelterName.trim(),
        shelter_kind: this.shelterKind,
        phone: this.shelterPhone.trim(),
        latitude: String(this.shelterLatitude),
        longitude: String(this.shelterLongitude),
      });
    }
    this.saving = true;
    this.api
      .register(data)
      .pipe(finalize(() => (this.saving = false)))
      .subscribe({
        next: () => {
          this.password = '';
          this.page = 'login';
          this.successMessage = 'Cuenta creada. Inicia sesión para continuar.';
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.errorText(error, 'No pudimos crear tu cuenta.');
        },
      });
  }

  signOut(): void {
    this.auth.logout();
    this.page = 'radar';
    this.successMessage = 'Cerraste sesión.';
  }

  openPublisher(): void {
    if (!this.auth.session()) {
      this.setPage('login');
      return;
    }
    this.publishStep = 1;
    this.petLatitude = null;
    this.petLongitude = null;
    this.petLocation = null;
    this.petLocationMethod = null;
    this.setPage('publish');
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.petPhoto = input.files?.[0] ?? null;
  }

  onPetAgeInput(value: string): void {
    const digits = value.replace(/\D/g, '').slice(0, 3);
    this.petAge = digits ? Number(digits) : null;
  }

  nextPublishStep(): void {
    if (this.publishStep < 3) this.publishStep += 1;
  }

  previousPublishStep(): void {
    if (this.publishStep > 1) this.publishStep -= 1;
  }

  useCurrentPetLocation(): void {
    this.petLocationMethod = 'current';
    this.petLatitude = null;
    this.petLongitude = null;
    this.petLocation = null;
    this.errorMessage = '';
    if (!navigator.geolocation) {
      this.petLocationMethod = 'map';
      this.errorMessage = 'Este navegador no permite consultar la ubicación. Puedes elegirla en el mapa.';
      return;
    }

    this.locatingPet = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.setPetLocation(position.coords.latitude, position.coords.longitude);
        this.locatingPet = false;
      },
      (error) => {
        this.locatingPet = false;
        this.petLocationMethod = 'map';
        this.errorMessage =
          error.code === error.PERMISSION_DENIED
            ? 'No se autorizó el acceso a la ubicación. Puedes elegirla en el mapa.'
            : 'No pudimos obtener tu ubicación. Puedes elegirla en el mapa.';
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  choosePetLocationOnMap(): void {
    this.petLocationMethod = 'map';
    this.errorMessage = '';
  }

  onPetLocationPicked(location: { lat: number; lng: number }): void {
    this.petLocationMethod = 'map';
    this.setPetLocation(location.lat, location.lng);
    this.errorMessage = '';
  }

  savePet(): void {
    if (!this.isPetNameValid || !this.isPetAgeValid) {
      this.errorMessage = 'Revisa el nombre y la edad de la mascota antes de publicarla.';
      this.publishStep = 1;
      return;
    }
    if (!this.petLocation) {
      this.errorMessage = 'Elige la ubicación privada de la mascota para publicarla.';
      this.publishStep = 2;
      return;
    }
    const form = new FormData();
    form.append('name', this.petName.trim());
    form.append('age_months', String(this.petAge));
    form.append('species', this.petSpecies);
    form.append('size', this.petSize);
    form.append('description', this.petDescription.trim());
    form.append('latitude', String(this.petLatitude));
    form.append('longitude', String(this.petLongitude));
    if (this.petPhoto) form.append('photo', this.petPhoto);

    this.saving = true;
    this.api
      .createPet(form)
      .pipe(finalize(() => (this.saving = false)))
      .subscribe({
        next: () => {
          this.page = 'radar';
          this.petName = '';
          this.petDescription = '';
          this.petPhoto = null;
          this.successMessage = 'Mascota publicada. Su ubicación exacta no aparece en el radar.';
          this.loadPets();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.errorText(error, 'No pudimos publicar la mascota.');
        },
      });
  }

  private setPetLocation(lat: number, lng: number): void {
    this.petLatitude = lat;
    this.petLongitude = lng;
    this.petLocation = { lat, lng };
  }

  private errorText(error: HttpErrorResponse, fallback: string): string {
    const body = error.error as unknown;
    if (typeof body === 'string' && !/<(?:!doctype\s+html|html\b)/i.test(body)) {
      return body;
    }
    if (body && typeof body === 'object') {
      const values = Object.values(body as Record<string, unknown>)
        .flatMap((value) => (Array.isArray(value) ? value : [value]))
        .filter((value): value is string => typeof value === 'string');
      if (values.length) return values.join(' ');
    }
    return fallback;
  }
}
