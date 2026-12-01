import { test, expect } from '../../src/fixtures';
import { RESTAURANTS, uniqueEmail } from '../../src/data/testData';

// These tests check what the app actually stored, using SQL.
// The API saying "201 Created" is not enough on its own.

test.describe('Data stored in the database', () => {
  test('a new party is saved with every field and preference', async ({ createParty, db }) => {
    const { guest, party } = await createParty({
      firstName: 'Ana',
      lastName: 'Kovač',
      partySize: 5,
      preferences: { seating: 'indoor', wheelchair: true, highChair: false, notes: 'Quiet table' },
    });

    const rows = await db.findPartiesByEmail(guest.email);
    expect(rows).toHaveLength(1); // exactly one record, no duplicates
    expect(rows[0]).toEqual({
      id: party.id,
      first_name: 'Ana',
      last_name: 'Kovač',
      email: guest.email.toLowerCase(),
      phone: guest.phone,
      party_size: 5,
      status: 'waiting',
      seating: 'indoor',
      high_chair: false,
      wheelchair: true,
      notes: 'Quiet table',
    });
  });

  test('extra spaces are trimmed and the email is stored in lower case', async ({ createParty, db }) => {
    const email = uniqueEmail('Mixed.Case').replace('@example.test', '@Example.TEST');
    await createParty({ firstName: '  Maya  ', lastName: ' Lee ', email });

    const [row] = await db.findPartiesByEmail(email);
    expect(row.first_name).toBe('Maya');
    expect(row.last_name).toBe('Lee');
    expect(row.email).toBe(email.toLowerCase());
  });

  test('zip codes keep their leading zero', async ({ db }) => {
    expect(await db.restaurantZip(RESTAURANTS.hoboken.id)).toBe('07030');
    expect(await db.restaurantZip(RESTAURANTS.boston.id)).toBe('02108');
  });

  test('a host update changes only the intended columns', async ({ api, createParty, db, hostToken }) => {
    const { guest, party } = await createParty({ preferences: { seating: 'outdoor', highChair: true } });
    await api.updateParty(party.id, { status: 'seated' }, hostToken);

    const [row] = await db.findPartiesByEmail(guest.email);
    expect(row).toMatchObject({ status: 'seated', seating: 'outdoor', high_chair: true, party_size: guest.partySize });
  });
});
