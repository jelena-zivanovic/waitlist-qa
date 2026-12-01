import { test, expect } from '../../src/fixtures';
import { env } from '../../src/config/env';
import { buildGuest, RESTAURANTS } from '../../src/data/testData';
import { HostDashboardPage } from '../../src/pages/HostDashboardPage';

const { hoboken, stPete } = RESTAURANTS;

test.describe('Edge cases real guests hit', () => {
  test('searching a zip code that starts with zero finds the restaurant', async ({ guestPage }) => {
    await guestPage.goto();
    await guestPage.searchByZip(hoboken.zip);
    await expect(guestPage.restaurantResult(hoboken.name)).toBeVisible();
  });

  test('a name with an apostrophe shows correctly for the host', async ({ createParty, browser }) => {
    await createParty({ restaurantId: stPete.id, firstName: 'Sean', lastName: "O'Brien" });

    const hostContext = await browser.newContext({ storageState: env.hostStorageState });
    const host = new HostDashboardPage(await hostContext.newPage());
    await host.goto();
    await host.selectRestaurant(stPete.name);
    await expect(host.partyRow("Sean O'Brien")).toBeVisible();
    await hostContext.close();
  });

  test('names with accents and hyphens are kept exactly', async ({ createParty, api }) => {
    const { party } = await createParty({ firstName: 'José', lastName: 'García-López' });
    const stored = await (await api.getParty(party.id)).json();
    expect(`${stored.firstName} ${stored.lastName}`).toBe('José García-López');
  });

  test('double-clicking "Join waitlist" creates only one party', async ({ guestPage, db, api, hostToken }) => {
    const guest = buildGuest({ firstName: 'Double' });
    await guestPage.goto();
    await guestPage.searchByZip(stPete.zip);
    await guestPage.chooseRestaurant(stPete.name);
    await guestPage.fillGuestDetails(guest);
    await guestPage.joinButton.dblclick();

    await expect(guestPage.confirmation).toBeVisible();
    const rows = await db.findPartiesByEmail(guest.email);
    expect(rows).toHaveLength(1);
    await api.cancelParty(rows[0].id, hostToken);
  });

  test('the page shows a friendly error when the server fails', async ({ guestPage, page }) => {
    // Network mocking: force the API to fail, and check the user still gets a clear message.
    await page.route('**/api/parties', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Something went wrong' }) }));

    await guestPage.goto();
    await guestPage.searchByZip(stPete.zip);
    await guestPage.chooseRestaurant(stPete.name);
    await guestPage.fillGuestDetails(buildGuest());
    await guestPage.submit();

    await expect(guestPage.formErrors).toHaveText('Something went wrong');
    await expect(guestPage.confirmation).toBeHidden();
  });
});
