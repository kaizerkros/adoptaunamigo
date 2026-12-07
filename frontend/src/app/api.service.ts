import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { AdoptionRequest, Pet, RadarFilters, UserSession } from './pet.model';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1';

  getPets(filters: RadarFilters): Observable<Pet[]> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.http.get<Pet[]>(`${this.baseUrl}/mascotas/radar/`, { params });
  }

  login(email: string, password: string): Observable<UserSession> {
    return this.http.post<UserSession>(`${this.baseUrl}/auth/token/`, { email, password });
  }

  refreshToken(refresh: string): Observable<{ access: string; refresh?: string }> {
    return this.http.post<{ access: string; refresh?: string }>(
      `${this.baseUrl}/auth/token/refresh/`,
      { refresh },
    );
  }

  register(data: Record<string, string>): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/auth/registro/`, data);
  }

  updateGpsConsent(consented: boolean): Observable<{ gps_consent: boolean }> {
    return this.http.patch<{ gps_consent: boolean }>(
      `${this.baseUrl}/auth/consentimiento-gps/`,
      { consented },
    );
  }

  createPet(data: FormData): Observable<Pet> {
    return this.http.post<Pet>(`${this.baseUrl}/mascotas/`, data);
  }

  getMyPets(): Observable<Pet[]> {
    return this.http.get<Pet[]>(`${this.baseUrl}/mascotas/`);
  }

  updatePetStatus(
    id: number,
    status: Pet['status'],
  ): Observable<Pick<Pet, 'id' | 'status'>> {
    return this.http.patch<Pick<Pet, 'id' | 'status'>>(`${this.baseUrl}/mascotas/${id}/`, {
      status,
    });
  }

  createAdoptionRequest(pet: number, message: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/solicitudes/`, { pet, message });
  }

  getAdoptionRequests(): Observable<AdoptionRequest[]> {
    return this.http.get<AdoptionRequest[]>(`${this.baseUrl}/solicitudes/`);
  }

  updateAdoptionRequest(
    id: number,
    status: 'APROBADA' | 'RECHAZADA',
  ): Observable<AdoptionRequest> {
    return this.http.patch<AdoptionRequest>(`${this.baseUrl}/solicitudes/${id}/`, { status });
  }
}
