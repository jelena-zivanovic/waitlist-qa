/**
 * Test data builders.
 * Every guest gets a unique email, so tests can run in parallel and never
 * collide with each other or with data left over from an earlier run.
 */
export type Seating = 'indoor' | 'outdoor' | 'no_preference';

export interface Preferences {
  seating: Seating;
  highChair: boolean;
  wheelchair: boolean;
  notes: string;
}

export interface Guest {
  restaurantId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  partySize: number;
  preferences: Preferences;
}

export const RESTAURANTS = {
  hoboken: { id: 1, name: 'Sunrise Cafe Hoboken', zip: '07030' }, // zip starts with 0 on purpose
  stPete: { id: 2, name: 'Sunrise Cafe St. Pete', zip: '33701' },
  boston: { id: 3, name: 'Sunrise Cafe Boston', zip: '02108' },
  tampa: { id: 4, name: 'Sunrise Cafe Tampa', zip: '33602' },
} as const;

let counter = 0;

export function uniqueEmail(prefix = 'guest'): string {
  counter += 1;
  const stamp = `${Date.now()}${process.pid}${counter}`;
  return `${prefix}.${stamp}@example.test`;
}

export function buildGuest(overrides: Partial<Omit<Guest, 'preferences'>> & { preferences?: Partial<Preferences> } = {}): Guest {
  const { preferences, ...rest } = overrides;
  return {
    restaurantId: RESTAURANTS.stPete.id,
    firstName: 'Anne',
    lastName: 'Smith',
    email: uniqueEmail(),
    phone: '5551234567',
    partySize: 4,
    ...rest,
    preferences: {
      seating: 'no_preference',
      highChair: false,
      wheelchair: false,
      notes: '',
      ...preferences,
    },
  };
}
