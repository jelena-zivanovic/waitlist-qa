/**
 * Test data builders.
 *
 * Every guest gets a unique email, so tests can run in parallel and never
 * collide with each other or with data left over from an earlier run.
 * All data is fake; tests never use real people's details.
 */

/** The three seating choices the app allows. */
export type Seating = 'indoor' | 'outdoor' | 'no_preference';

/** A guest's preferences, as the API expects them. */
export interface Preferences {
  seating: Seating;
  highChair: boolean;
  wheelchair: boolean;
  notes: string; // special requests, up to 250 characters
}

/** Everything needed to add a guest to the waitlist. This is the body sent to POST /api/parties. */
export interface Guest {
  restaurantId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string; // exactly 10 digits
  partySize: number; // 1 to 20
  preferences: Preferences;
}

/**
 * The restaurants that exist in the app (from app/schema.sql).
 * Tests use these names instead of typing IDs and zip codes by hand.
 * Boston is used only by the queue-position test, so no other test changes its queue.
 */
export const RESTAURANTS = {
  hoboken: { id: 1, name: 'Sunrise Cafe Hoboken', zip: '07030' }, // zip starts with 0 on purpose
  stPete: { id: 2, name: 'Sunrise Cafe St. Pete', zip: '33701' },
  boston: { id: 3, name: 'Sunrise Cafe Boston', zip: '02108' },
  tampa: { id: 4, name: 'Sunrise Cafe Tampa', zip: '33602' },
} as const;

/** Counts emails made in this process, so two emails created in the same millisecond still differ. */
let counter = 0;

/**
 * Creates an email that has never been used before,
 * for example guest.17330529121234561@example.test.
 *
 * It combines the current time, the process ID and a counter, so it stays
 * unique even when several tests run at the same moment.
 * example.test is a reserved domain, so no real email can ever be sent to it.
 */
export function uniqueEmail(prefix = 'guest'): string {
  counter += 1;
  const stamp = `${Date.now()}${process.pid}${counter}`;
  return `${prefix}.${stamp}@example.test`;
}

/**
 * Creates a valid guest with sensible defaults (Anne Smith, party of 4,
 * St. Pete, no special preferences) and a unique email.
 *
 * A test only passes the fields it cares about, and everything else stays valid:
 *   buildGuest()                                   -> a normal valid guest
 *   buildGuest({ partySize: 21 })                  -> one invalid field, for a 400 test
 *   buildGuest({ preferences: { seating: 'outdoor' } })  -> only seating changes
 *
 * This keeps tests short and makes it obvious what each test is about.
 */
export function buildGuest(overrides: Partial<Omit<Guest, 'preferences'>> & { preferences?: Partial<Preferences> } = {}): Guest {
  const { preferences, ...rest } = overrides;
  return {
    restaurantId: RESTAURANTS.stPete.id,
    firstName: 'Anne',
    lastName: 'Smith',
    email: uniqueEmail(),
    phone: '5551234567',
    partySize: 4,
    ...rest, // anything the test passed in replaces the default above
    preferences: {
      seating: 'no_preference',
      highChair: false,
      wheelchair: false,
      notes: '',
      ...preferences, // the same for preferences, field by field
    },
  };
}
