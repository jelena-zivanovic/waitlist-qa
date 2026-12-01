import { test, expect } from '../../src/fixtures';
import { env } from '../../src/config/env';
import { buildGuest, RESTAURANTS } from '../../src/data/testData';
import { GuestWaitlistPage } from '../../src/pages/GuestWaitlistPage';
import { HostDashboardPage } from '../../src/pages/HostDashboardPage';

const { tampa } = RESTAURANTS;

test.describe('Host Dashboard', () => {
  test.use({ storageState: env.hostStorageState }); // already logged in (see auth.setup.ts)

  test.beforeEach(async ({ hostPage }) => {
    await hostPage.goto();
    await expect(hostPage.heading).toBeVisible();
    await hostPage.selectRestaurant(tampa.name);
  });

  test('host sees a new party with its preferences', { tag: '@smoke' }, async ({ hostPage, createParty }) => {
    const { guest } = await createParty({
      restaurantId: tampa.id,
      firstName: 'Lena',
      lastName: 'Park',
      partySize: 6,
      preferences: { seating: 'indoor', wheelchair: true, highChair: true },
    });

    await hostPage.refresh();
    const row = hostPage.partyRow(`${guest.firstName} ${guest.lastName}`);
    await expect(row).toContainText('6');
    await expect(row).toContainText('Indoor');
    await expect(row).toContainText('Wheelchair, High chair');
  });

  test('host can cancel a party, and it leaves the waitlist', async ({ hostPage, createParty, api }) => {
    const { guest, party } = await createParty({ restaurantId: tampa.id, firstName: 'Omar', lastName: 'Diaz' });
    const name = `${guest.firstName} ${guest.lastName}`;

    await hostPage.refresh();
    await expect(hostPage.partyRow(name)).toBeVisible();
    await hostPage.cancelParty(name);
    await expect(hostPage.partyRow(name)).toHaveCount(0);

    const res = await api.getParty(party.id);
    expect((await res.json()).status).toBe('cancelled');
  });
});

test.describe('Guest and host at the same time', () => {
  test('a party a guest submits shows up for the host', { tag: '@smoke' }, async ({ browser, db, api, hostToken }) => {
    // Two isolated browser contexts: one anonymous guest, one logged-in host.
    const guestContext = await browser.newContext();
    const hostContext = await browser.newContext({ storageState: env.hostStorageState });
    const guestPage = new GuestWaitlistPage(await guestContext.newPage());
    const hostPage = new HostDashboardPage(await hostContext.newPage());

    const guest = buildGuest({ restaurantId: tampa.id, firstName: 'Priya', lastName: 'Shah', partySize: 3 });

    try {
      await hostPage.goto();
      await hostPage.selectRestaurant(tampa.name);

      await guestPage.goto();
      await guestPage.joinWaitlist(tampa.zip, tampa.name, guest);
      await expect(guestPage.confirmation).toContainText("You're on the waitlist, Priya!");

      await hostPage.refresh();
      await expect(hostPage.partyRow('Priya Shah')).toContainText('3');
    } finally {
      for (const p of await db.findPartiesByEmail(guest.email)) await api.cancelParty(p.id, hostToken);
      await guestContext.close();
      await hostContext.close();
    }
  });
});

test.describe('Host login', () => {
  test('a guest account cannot open the Host Dashboard', async ({ hostPage }) => {
    await hostPage.goto();
    await hostPage.login(env.guest.username, env.guest.password);
    await expect(hostPage.loginError).toHaveText('Only hosts can use the dashboard.');
    await expect(hostPage.heading).toBeHidden();
  });

  test('a wrong password shows an error', async ({ hostPage }) => {
    await hostPage.goto();
    await hostPage.login(env.host.username, 'wrong-password');
    await expect(hostPage.loginError).toHaveText('Invalid username or password');
  });
});
