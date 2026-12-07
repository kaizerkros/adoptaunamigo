import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';
import * as L from 'leaflet';

import { Pet } from './pet.model';

declare global {
  interface Window {
    __APP_CONFIG__?: {
      cartoApiKey?: string;
    };
  }
}

export function petMarkerEmoji(species: Pet['species']): string {
  if (species === 'PERRO') return '🐶';
  if (species === 'GATO') return '🐱';
  return '🐶🐱';
}

export function groupPetsByShelter(pets: Pet[]): Map<string, Pet[]> {
  const groups = new Map<string, Pet[]>();
  for (const pet of pets) {
    if (pet.shelter_id === null) continue;
    const key = `${pet.shelter_id}:${pet.location_group || 'legacy'}`;
    const group = groups.get(key) ?? [];
    group.push(pet);
    groups.set(key, group);
  }
  return groups;
}

@Component({
  selector: 'app-radar-map',
  standalone: true,
  template: '<div #mapElement class="map-canvas" role="application" aria-label="Mapa de mascotas y ubicación privada"></div>',
  styles: [':host { display: block; height: 100%; min-height: 390px; } .map-canvas { width: 100%; height: 100%; min-height: 390px; z-index: 0; }'],
})
export class RadarMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapElement') private mapElement!: ElementRef<HTMLDivElement>;
  @Input() pets: Pet[] = [];
  @Input() selectedPetId: number | null = null;
  @Input() userLocation: { lat: number; lng: number } | null = null;
  @Input() selectedLocation: { lat: number; lng: number } | null = null;
  @Input() locationPickMode = false;
  @Input() searchRadius = 5000;
  @Output() petSelected = new EventEmitter<Pet>();
  @Output() locationPicked = new EventEmitter<{ lat: number; lng: number }>();

  private map?: L.Map;
  private petLayer = L.layerGroup();
  private userMarker?: L.CircleMarker;
  private searchCircle?: L.Circle;
  private selectedLocationMarker?: L.Marker;

  ngAfterViewInit(): void {
    this.map = L.map(this.mapElement.nativeElement, {
      zoomControl: false,
      scrollWheelZoom: false,
    }).setView([-33.615, -70.58], 13);

    const cartoApiKey = window.__APP_CONFIG__?.cartoApiKey?.trim();
    const basemap = cartoApiKey
      ? L.tileLayer(
          `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoApiKey)}`,
          {
            maxNativeZoom: 18,
            maxZoom: 20,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, ' +
              '&copy; <a href="https://carto.com/attribution/">CARTO</a>',
          },
        )
      : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        });
    basemap.addTo(this.map);
    L.control.zoom({ position: 'bottomright' }).addTo(this.map);
    this.petLayer.addTo(this.map);
    this.map.on('click', (event: L.LeafletMouseEvent) => {
      if (this.locationPickMode) {
        this.locationPicked.emit({ lat: event.latlng.lat, lng: event.latlng.lng });
      }
    });
    this.updateMapCursor();
    this.renderPets();
    this.renderUserLocation();
    this.renderSelectedLocation();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['pets'] || changes['selectedPetId']) {
      this.renderPets();
    }
    if (changes['userLocation'] || changes['searchRadius']) {
      this.renderUserLocation();
    }
    if (changes['locationPickMode']) {
      this.updateMapCursor();
    }
    if (changes['selectedLocation']) {
      this.renderSelectedLocation();
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private renderPets(): void {
    if (!this.map) return;
    this.petLayer.clearLayers();
    const markerCenters = new Map<number, L.LatLng>();
    for (const pet of this.pets) {
      const feature: GeoJSON.Feature<GeoJSON.Polygon> = {
        type: 'Feature',
        properties: {},
        geometry: pet.geometry,
      };
      const selected = pet.id === this.selectedPetId;
      const area = L.geoJSON(feature, {
        style: {
          color: selected ? '#245d47' : '#6a9c79',
          fillColor: selected ? '#83b995' : '#b4d7ba',
          fillOpacity: selected ? 0.3 : 0.16,
          weight: selected ? 2 : 1,
        },
      }).addTo(this.petLayer);
      area.on('click', () => this.petSelected.emit(pet));
      markerCenters.set(pet.id, area.getBounds().getCenter());
    }

    const groupedPetIds = new Set<number>();
    for (const group of groupPetsByShelter(this.pets).values()) {
      if (group.length < 2) continue;
      const centers = group
        .map((pet) => markerCenters.get(pet.id))
        .filter((center): center is L.LatLng => center !== undefined);
      if (centers.length !== group.length) continue;
      for (const pet of group) groupedPetIds.add(pet.id);
      const center = L.latLng(
        centers.reduce((sum, point) => sum + point.lat, 0) / centers.length,
        centers.reduce((sum, point) => sum + point.lng, 0) / centers.length,
      );
      this.renderShelterMarker(group, center);
    }

    for (const pet of this.pets) {
      if (!groupedPetIds.has(pet.id)) {
        const center = markerCenters.get(pet.id);
        if (center) this.renderPetMarker(pet, center);
      }
    }

    if (this.selectedPetId !== null) {
      const selected = this.pets.find((pet) => pet.id === this.selectedPetId);
      if (selected) {
        const bounds = L.geoJSON(selected.geometry).getBounds();
        this.map.flyTo(bounds.getCenter(), Math.max(this.map.getZoom(), 14), { duration: 0.35 });
      }
    }
  }

  private renderPetMarker(pet: Pet, center: L.LatLng): void {
    const marker = L.marker(center, {
      title: `${pet.name} · ${pet.shelter_name}`,
      icon: L.divIcon({
        className: `pet-map-pin${pet.species === 'CONEJO' || pet.species === 'OTROS' ? ' pet-map-pin-mixed' : ''}`,
        html: `<span aria-hidden="true">${petMarkerEmoji(pet.species)}</span>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
    }).addTo(this.petLayer);
    const label = document.createElement('span');
    label.textContent = `${pet.name} · ${pet.age_label}`;
    marker.bindPopup(label);
    marker.on('click', () => this.petSelected.emit(pet));
  }

  private renderShelterMarker(pets: Pet[], center: L.LatLng): void {
    const marker = L.marker(center, {
      title: `${pets[0].shelter_name}: ${pets.length} mascotas disponibles`,
      icon: L.divIcon({
        className: 'pet-map-pin pet-map-pin-shelter',
        html: '<span aria-hidden="true">🏠</span>',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
    }).addTo(this.petLayer);

    const popup = document.createElement('div');
    popup.className = 'shelter-map-popup';
    const name = document.createElement('strong');
    name.textContent = pets[0].shelter_name;
    popup.append(name);

    const summary = document.createElement('p');
    summary.textContent = `${pets.length} mascotas disponibles para adoptar`;
    popup.append(summary);

    const list = document.createElement('ul');
    for (const pet of pets) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${petMarkerEmoji(pet.species)} ${pet.name} · ${pet.age_label}`;
      button.setAttribute('aria-label', `Ver a ${pet.name} para adopción`);
      button.addEventListener('click', () => this.petSelected.emit(pet));
      item.append(button);
      list.append(item);
    }
    popup.append(list);
    marker.bindPopup(popup);
  }

  private renderUserLocation(): void {
    if (!this.map) return;
    if (this.userMarker) {
      this.map.removeLayer(this.userMarker);
      this.userMarker = undefined;
    }
    if (this.searchCircle) {
      this.map.removeLayer(this.searchCircle);
      this.searchCircle = undefined;
    }
    if (!this.userLocation) return;
    this.searchCircle = L.circle([this.userLocation.lat, this.userLocation.lng], {
      radius: this.searchRadius,
      color: '#43856e',
      dashArray: '4 8',
      fillColor: '#67d3b1',
      fillOpacity: 0.035,
      weight: 1.5,
    }).addTo(this.petLayer);
    this.userMarker = L.circleMarker([this.userLocation.lat, this.userLocation.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#437fce',
      fillOpacity: 1,
    }).addTo(this.map);
    this.userMarker.bindTooltip('Tu ubicación');
    this.map.flyTo([this.userLocation.lat, this.userLocation.lng], 13, { duration: 0.5 });
  }

  private updateMapCursor(): void {
    if (this.map) {
      this.map.getContainer().style.cursor = this.locationPickMode ? 'crosshair' : '';
    }
  }

  private renderSelectedLocation(): void {
    if (!this.map) return;
    if (this.selectedLocationMarker) {
      this.map.removeLayer(this.selectedLocationMarker);
      this.selectedLocationMarker = undefined;
    }
    if (!this.selectedLocation) return;

    this.selectedLocationMarker = L.marker(
      [this.selectedLocation.lat, this.selectedLocation.lng],
      {
        icon: L.divIcon({
          className: 'pet-map-pin location-selection-pin',
          html: '<span aria-hidden="true">📍</span>',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        }),
      },
    ).addTo(this.map);
    this.selectedLocationMarker.bindTooltip('Ubicación privada de la mascota');
    this.map.flyTo(
      [this.selectedLocation.lat, this.selectedLocation.lng],
      Math.max(this.map.getZoom(), 14),
      { duration: 0.35 },
    );
  }
}
