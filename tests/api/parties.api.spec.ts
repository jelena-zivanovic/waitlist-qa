import { test, expect } from '../../src/fixtures';
import { buildGuest, RESTAURANTS } from '../../src/data/testData';

test.describe('Parties API', () => {
  test('POST /api/parties creates a party and returns it', { tag: '@smoke' }, async ({ api, hostToken }) => {
    const guest = buildGuest({ preferences: { seating: 'outdoor', highChair: true, notes: 'Birthday' } });

    const res = await api.createPartyRaw(guest);
    expect(res.status()).toBe(201);
    const party = await res.json();

    expect(party).toMatchObject({
      restaurantId: guest.restaurantId,
      firstName: guest.firstName,
      lastName: guest.lastName,
      email: guest.email,
      partySize: guest.partySize,
      status: 'waiting',
      preferences: { seating: 'outdoor', highChair: true, wheelchair: false, notes: 'Birthday' },
    });
    expect(party.id).toEqual(expect.any(Number));
    expect(party.position).toBeGreaterThan(0);
    expect(party.estimatedWaitMinutes).toBe(party.position * 10);

    await api.cancelParty(party.id, hostToken);
  });

  test('GET /api/parties/:id returns the same data that was created', async ({ api, createParty }) => {
    const { party } = await createParty({ preferences: { wheelchair: true } });
    const res = await api.getParty(party.id);
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ id: party.id, email: party.email, preferences: { wheelchair: true } });
  });

  test('returns 404 for a party that does not exist', async ({ api }) => {
    const res = await api.getParty(999999);
    expect(res.status()).toBe(404);
    expect(await res.json()).toEqual({ error: 'Party not found' });
  });

  test('returns 404 for a restaurant that does not exist', async ({ api }) => {
    const res = await api.createPartyRaw(buildGuest({ restaurantId: 999 }));
    expect(res.status()).toBe(404);
  });

  test('returns 400 with clear details when required fields are missing', async ({ api }) => {
    const res = await api.createPartyRaw({ restaurantId: 2, firstName: 'Anne' });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('Validation failed');
    expect(body.details).toEqual(expect.arrayContaining([
      expect.stringContaining('lastName'),
      expect.stringContaining('email'),
      expect.stringContaining('phone'),
      expect.stringContaining('partySize'),
    ]));
  });

  test('returns 400, not 500, for a body that is not valid JSON', async ({ request }) => {
    const res = await request.post('/api/parties', { headers: { 'Content-Type': 'application/json' }, data: '{bad json' });
    expect(res.status()).toBe(400);
  });

  test('returns 409 when the same email joins the same restaurant twice', async ({ api, createParty }) => {
    const { guest } = await createParty();
    const res = await api.createPartyRaw({ ...guest, firstName: 'Someone else' });
    expect(res.status()).toBe(409);
  });

  test('PATCH updates only the fields that were sent', async ({ api, createParty, hostToken }) => {
    const { party } = await createParty({ partySize: 4, preferences: { seating: 'outdoor', highChair: true, notes: 'Window please' } });

    const res = await api.updateParty(party.id, { partySize: 6 }, hostToken);
    expect(res.status()).toBe(200);

    // Re-read it, instead of trusting the PATCH response alone.
    const updated = await (await api.getParty(party.id)).json();
    expect(updated.partySize).toBe(6);
    expect(updated.preferences).toEqual({ seating: 'outdoor', highChair: true, wheelchair: false, notes: 'Window please' });
  });

  test('DELETE cancels a party and removes it from the host list', async ({ api, createParty, hostToken }) => {
    const { party } = await createParty();

    const res = await api.cancelParty(party.id, hostToken);
    expect(res.status()).toBe(204);

    expect((await (await api.getParty(party.id)).json()).status).toBe('cancelled');
    const list = await (await api.listParties(party.restaurantId, hostToken)).json();
    expect(list.map((p: { id: number }) => p.id)).not.toContain(party.id);
  });

  test('cancelling a party moves the guests behind it up the line', async ({ api, createParty, hostToken }) => {
    // Boston is used only by this test, so no other test can change its queue mid-test.
    const { boston } = RESTAURANTS;
    const { party: first } = await createParty({ restaurantId: boston.id });
    const { party: second } = await createParty({ restaurantId: boston.id });
    expect(second.position).toBe(first.position! + 1);

    await api.cancelParty(first.id, hostToken);

    const after = await (await api.getParty(second.id)).json();
    expect(after.position).toBe(second.position! - 1);
    expect(after.estimatedWaitMinutes).toBe(second.estimatedWaitMinutes! - 10);
  });

  test('two guests joining at the same moment are both saved', async ({ api, createParty }) => {
    const [a, b] = await Promise.all([createParty(), createParty()]);
    expect(a.party.id).not.toBe(b.party.id);
    expect((await api.getParty(a.party.id)).status()).toBe(200);
    expect((await api.getParty(b.party.id)).status()).toBe(200);
  });
});
