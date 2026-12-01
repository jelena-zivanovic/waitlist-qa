import { test as base, expect } from '@playwright/test';
import { WaitlistApi, Party } from '../api/WaitlistApi';
import { env } from '../config/env';
import { Database } from '../db/Database';
import { buildGuest, Guest } from '../data/testData';
import { GuestWaitlistPage } from '../pages/GuestWaitlistPage';
import { HostDashboardPage } from '../pages/HostDashboardPage';

type TestFixtures = {
  guestPage: GuestWaitlistPage;
  hostPage: HostDashboardPage;
  api: WaitlistApi;
  /** Creates parties through the API and cancels them after the test, even if it fails. */
  createParty: (overrides?: Parameters<typeof buildGuest>[0]) => Promise<{ guest: Guest; party: Party }>;
};

type WorkerFixtures = {
  hostToken: string;
  guestToken: string;
  db: Database;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // One login per worker, shared by every test in that worker.
  hostToken: [async ({ playwright }, use) => {
    const request = await playwright.request.newContext({ baseURL: env.baseUrl });
    await use(await new WaitlistApi(request).login(env.host.username, env.host.password));
    await request.dispose();
  }, { scope: 'worker' }],

  guestToken: [async ({ playwright }, use) => {
    const request = await playwright.request.newContext({ baseURL: env.baseUrl });
    await use(await new WaitlistApi(request).login(env.guest.username, env.guest.password));
    await request.dispose();
  }, { scope: 'worker' }],

  db: [async ({}, use) => {
    const db = new Database();
    await use(db);
    await db.close();
  }, { scope: 'worker' }],

  api: async ({ request }, use) => {
    await use(new WaitlistApi(request));
  },

  guestPage: async ({ page }, use) => {
    await use(new GuestWaitlistPage(page));
  },

  hostPage: async ({ page }, use) => {
    await use(new HostDashboardPage(page));
  },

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
