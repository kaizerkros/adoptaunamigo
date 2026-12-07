export interface Pet {
  id: number;
  name: string;
  age_months: number;
  age_label: string;
  species: 'PERRO' | 'GATO' | 'CONEJO' | 'OTROS';
  size: 'PEQUENO' | 'MEDIANO' | 'GRANDE';
  compatibility: string[];
  description: string;
  photo_url: string | null;
  status: 'DISPONIBLE' | 'EN_PROCESO' | 'ADOPTADO';
  shelter_name: string;
  shelter_id: number | null;
  location_group: string;
  is_owner: boolean;
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface RadarFilters {
  size?: string;
  edad_min?: number;
  edad_max?: number;
  compatibilidad?: string;
  lat?: number;
  lng?: number;
  radio?: number;
}

export interface UserSession {
  access: string;
  refresh: string;
  email: string;
  username: string;
  role: 'ADOPTANTE' | 'REFUGIO';
}

export interface AdoptionRequest {
  id: number;
  pet: number;
  pet_name: string;
  shelter_name: string;
  adopter_email: string;
  is_incoming: boolean;
  message: string;
  status: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  created_at: string;
}
