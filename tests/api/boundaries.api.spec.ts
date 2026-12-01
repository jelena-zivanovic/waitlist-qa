import { test, expect } from '../../src/fixtures';
import { buildGuest } from '../../src/data/testData';

// Data-driven boundary tests: one test definition, many values.
// Each case checks the value at the limit and just past it.

const partySizes = [
  { value: 0, valid: false },
  { value: 1, valid: true },
  { value: 20, valid: true },
  { value: 21, valid: false },
  { value: 2.5, valid: false },
];

const nameLengths = [
  { length: 1, valid: true },
  { length: 50, valid: true },
  { length: 51, valid: false },
];

const phones = [
  { value: '555123456', valid: false }, // 9 digits
  { value: '5551234567', valid: true }, // 10 digits
  { value: '55512345678', valid: false }, // 11 digits
  { value: '555123456a', valid: false },
];

const notes = [
  { length: 250, valid: true },
  { length: 251, valid: false },
];

test.describe('Boundary values when joining the waitlist', () => {
  for (const { value, valid } of partySizes) {
    test(`party size ${value} is ${valid ? 'accepted' : 'rejected'}`, async ({ api, hostToken }) => {
      const res = await api.createPartyRaw(buildGuest({ partySize: value }));
      expect(res.status()).toBe(valid ? 201 : 400);
      if (valid) await api.cancelParty((await res.json()).id, hostToken);
    });
  }

  for (const { length, valid } of nameLengths) {
    test(`first name of ${length} characters is ${valid ? 'accepted' : 'rejected'}`, async ({ api, hostToken }) => {
      const res = await api.createPartyRaw(buildGuest({ firstName: 'A'.repeat(length) }));
      expect(res.status()).toBe(valid ? 201 : 400);
      if (valid) await api.cancelParty((await res.json()).id, hostToken);
    });
  }

  for (const { value, valid } of phones) {
    test(`phone "${value}" is ${valid ? 'accepted' : 'rejected'}`, async ({ api, hostToken }) => {
      const res = await api.createPartyRaw(buildGuest({ phone: value }));
      expect(res.status()).toBe(valid ? 201 : 400);
      if (valid) await api.cancelParty((await res.json()).id, hostToken);
    });
  }

  for (const { length, valid } of notes) {
    test(`special request of ${length} characters is ${valid ? 'accepted' : 'rejected'}`, async ({ api, hostToken }) => {
      const res = await api.createPartyRaw(buildGuest({ preferences: { notes: 'x'.repeat(length) } }));
      expect(res.status()).toBe(valid ? 201 : 400);
      if (valid) await api.cancelParty((await res.json()).id, hostToken);
    });
  }

  test('PATCH applies the same party size limit as create', async ({ api, createParty, hostToken }) => {
    const { party } = await createParty();
    expect((await api.updateParty(party.id, { partySize: 21 }, hostToken)).status()).toBe(400);
    expect((await api.updateParty(party.id, { partySize: 20 }, hostToken)).status()).toBe(200);
  });
});

test.describe('Restaurant search by zip code', () => {
  test('a zip code that starts with zero still finds the restaurant', async ({ api }) => {
    const res = await api.searchRestaurants({ zip: '07030' });
    expect(res.status()).toBe(200);
    const results = await res.json();
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ name: 'Sunrise Cafe Hoboken', zip: '07030' });
  });

  for (const zip of ['0703', '070300', 'abcde']) {
    test(`zip "${zip}" is rejected with 400`, async ({ api }) => {
      expect((await api.searchRestaurants({ zip })).status()).toBe(400);
    });
  }
});
