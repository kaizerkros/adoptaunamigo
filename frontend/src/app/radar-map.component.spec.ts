import { Pet } from './pet.model';
import { groupPetsByShelter, petMarkerEmoji } from './radar-map.component';

describe('radar map markers', () => {
  const createPet = (
    id: number,
    species: Pet['species'],
    shelterId: number | null,
  ): Pet => ({
    id,
    name: `Mascota${id}`,
    age_months: 8,
    age_label: '8 meses',
    species,
    size: 'MEDIANO',
    compatibility: [],
    description: '',
    photo_url: null,
    status: 'DISPONIBLE',
    shelter_name: shelterId === null ? 'Persona adoptante' : 'Patitas',
    shelter_id: shelterId,
    location_group: shelterId === null ? '' : `shelter-${shelterId}-location`,
    is_owner: false,
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-70.58, -33.615],
          [-70.57, -33.615],
          [-70.57, -33.605],
          [-70.58, -33.615],
        ],
      ],
    },
  });

  it('uses the matching animal icon or both for other species', () => {
    expect(petMarkerEmoji('PERRO')).toBe('🐶');
    expect(petMarkerEmoji('GATO')).toBe('🐱');
    expect(petMarkerEmoji('CONEJO')).toBe('🐶🐱');
    expect(petMarkerEmoji('OTROS')).toBe('🐶🐱');
  });

  it('groups refuge listings without grouping adopter listings', () => {
    const dog = createPet(1, 'PERRO', 7);
    const cat = createPet(2, 'GATO', 7);
    const adopterPet = createPet(3, 'CONEJO', null);

    const groups = groupPetsByShelter([dog, cat, adopterPet]);

    expect(groups.get('7:shelter-7-location')).toEqual([dog, cat]);
    expect([...groups.values()].flat()).not.toContain(adopterPet);
  });

  it('keeps listings from different refuge locations in separate groups', () => {
    const first = createPet(1, 'PERRO', 7);
    const second = {
      ...createPet(2, 'GATO', 7),
      location_group: 'shelter-7-another-location',
    };

    const groups = groupPetsByShelter([first, second]);

    expect(groups.size).toBe(2);
  });
});
