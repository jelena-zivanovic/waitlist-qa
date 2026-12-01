import { test, expect } from '../../src/fixtures';
import { env } from '../../src/config/env';
import { RESTAURANTS } from '../../src/data/testData';

const restaurantId = RESTAURANTS.stPete.id;

test.describe('Authentication and permissions', () => {
  test('host can log in and gets a token', { tag: '@smoke' }, async ({ request }) => {
    const res = await request.post('/api/login', { data: { username: env.host.username, password: env.host.password } });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.role).toBe('host');
    expect(body.token).toMatch(/^[a-f0-9]{48}$/);
  });

  test('a wrong password returns 401', async ({ request }) => {
    const res = await request.post('/api/login', { data: { username: env.host.username, password: 'nope' } });
    expect(res.status()).toBe(401);
  });

  test('host endpoints return 401 with no token', async ({ api }) => {
    expect((await api.listParties(restaurantId)).status()).toBe(401);
  });

  test('host endpoints return 401 with an invalid token', async ({ api }) => {
    expect((await api.listParties(restaurantId, 'not-a-real-token')).status()).toBe(401);
  });

  test('a guest token cannot list parties (403)', async ({ api, guestToken }) => {
    expect((await api.listParties(restaurantId, guestToken)).status()).toBe(403);
  });

  test('a guest token cannot update a party (403)', async ({ api, guestToken, createParty }) => {
    const { party } = await createParty();
    expect((await api.updateParty(party.id, { partySize: 2 }, guestToken)).status()).toBe(403);
  });

  test('a guest token cannot cancel someone else\'s party (403)', async ({ api, guestToken, createParty }) => {
    const { party } = await createParty();
    expect((await api.cancelParty(party.id, guestToken)).status()).toBe(403);
    expect((await (await api.getParty(party.id)).json()).status).toBe('waiting');
  });
});
