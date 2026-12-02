import { test as base, expect } from '@playwright/test';
import { WaitlistApi, Party } from '../api/WaitlistApi';
import { env } from '../config/env';
import { Database } from '../db/Database';
import { buildGuest, Guest } from '../data/testData';
import { GuestWaitlistPage } from '../pages/GuestWaitlistPage';
import { HostDashboardPage } from '../pages/HostDashboardPage';

/**
 * Custom fixtures.
 *
 * A fixture is something a test needs, prepared for it automatically. A test
 * just asks for it by name, for example:
 *
 *   test('...', async ({ guestPage, createParty, db }) => { ... })
 *
 * Playwright sets up only the fixtures that test asks for, and cleans them up
 * afterwards, even if the test fails.
 *
 * Every spec file imports `test` and `expect` from here, instead of from
 * '@playwright/test', so these fixtures are available everywhere.
 */

/** Fixtures created fresh for every single test. */
type TestFixtures = {
  guestPage: GuestWaitlistPage;
  hostPage: HostDashboardPage;
  api: WaitlistApi;
  /** Creates parties through the API and cancels them after the test, even if it fails. */
  createParty: (overrides?: Parameters<typeof buildGuest>[0]) => Promise<{ guest: Guest; party: Party }>;
};

/**
 * Fixtures created once per worker (a worker is one parallel process running
 * tests), then shared by every test in that worker. Good for slow things,
 * like logging in or opening database connections.
 */
type WorkerFixtures = {
  hostToken: string;
  guestToken: string;
  db: Database;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  /**
   * hostToken: logs in once as the host through the API and gives tests the token.
   * Used for host-only API calls, like listing, updating and cancelling parties.
   * Everything before `use(...)` is setup; everything after it is cleanup.
   */
  hostToken: [async ({ playwright }, use) => {
    const request = await playwright.request.newContext({ baseURL: env.baseUrl });
    await use(await new WaitlistApi(request).login(env.host.username, env.host.password));
    await request.dispose(); // cleanup: close the request context
  }, { scope: 'worker' }],

  /**
   * guestToken: logs in once as a guest (not a host).
   * Used in permission tests, to check that a guest gets 403 on host-only endpoints.
   */
  guestToken: [async ({ playwright }, use) => {
    const request = await playwright.request.newContext({ baseURL: env.baseUrl });
    await use(await new WaitlistApi(request).login(env.guest.username, env.guest.password));
    await request.dispose();
  }, { scope: 'worker' }],

  /**
   * db: opens the database helper once per worker and closes the connections at the end.
   * Used in tests that check what was really saved, with SQL.
   */
  db: [async ({}, use) => {
    const db = new Database();
    await use(db);
    await db.close(); // cleanup: close the database connections
  }, { scope: 'worker' }],

  /** api: an API client for this test, built on Playwright's built-in `request` fixture. */
  api: async ({ request }, use) => {
    await use(new WaitlistApi(request));
  },

  /** guestPage: the guest page object, ready to use, on this test's browser tab. */
  guestPage: async ({ page }, use) => {
    await use(new GuestWaitlistPage(page));
  },

  /** hostPage: the Host Dashboard page object, ready to use, on this test's browser tab. */
  hostPage: async ({ page }, use) => {
    await use(new HostDashboardPage(page));
  },

  /**
   * createParty: gives the test a function that adds a guest to the waitlist through the API.
   *
   *   const { guest, party } = await createParty({ firstName: 'Lena', partySize: 6 });
   *
   * It remembers the ID of every party it creates. When the test ends, pass or fail,
   * it cancels all of them, so no data is left behind for the next test.
   */
  createParty: async ({ api, hostToken }, use) => {
    const created: number[] = [];
    await use(async (overrides) => {
      const guest = buildGuest(overrides);
      const party = await api.createParty(guest);
      created.push(party.id);
      return { guest, party };
    });
    // Cleanup: cancel everything this test created, so no state leaks into the next test.
    for (const id of created) await api.cancelParty(id, hostToken);
  },
});

export { expect };
