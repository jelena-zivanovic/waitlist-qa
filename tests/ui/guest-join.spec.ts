import { test, expect } from '../../src/fixtures';
import { buildGuest, RESTAURANTS } from '../../src/data/testData';

const { stPete } = RESTAURANTS;

test.describe('Guest joins the waitlist', () => {
  test.beforeEach(async ({ guestPage }) => {
    await guestPage.goto();
  });

  test('guest can search, join and see a confirmation', { tag: '@smoke' }, async ({ guestPage, db, api, hostToken }) => {
    const guest = buildGuest({ firstName: 'Maria', preferences: { seating: 'outdoor', highChair: true } });

    await guestPage.searchByZip(stPete.zip);
    await expect(guestPage.restaurantResult(stPete.name)).toContainText(/Current wait: about \d+ minutes/);

    await guestPage.chooseRestaurant(stPete.name);
    await guestPage.fillGuestDetails(guest);
    await guestPage.submit();

    await expect(guestPage.confirmation).toContainText("You're on the waitlist, Maria!");
    await expect(guestPage.confirmation).toContainText(/number \d+ in line\. Estimated wait: \d+ minutes/);

    // The UI said yes; now confirm the backend really stored it, with the preferences.
    const [stored] = await db.findPartiesByEmail(guest.email);
    expect(stored).toMatchObject({ first_name: 'Maria', party_size: 4, seating: 'outdoor', high_chair: true, status: 'waiting' });

    await api.cancelParty(stored.id, hostToken); // cleanup
  });

  test('shows a message when no restaurant matches the zip code', async ({ guestPage }) => {
    await guestPage.searchByZip('99999');
    await expect(guestPage.searchError).toHaveText('No restaurants found near 99999.');
    await expect(guestPage.results).toHaveCount(0);
  });

  test('asks for a 5-digit zip code', async ({ guestPage }) => {
    await guestPage.searchByZip('3370');
    await expect(guestPage.searchError).toHaveText('Please enter a 5-digit zip code.');
  });

  test('shows validation errors and does not create a party', async ({ guestPage, db }) => {
    const guest = buildGuest({ phone: '555123' });
    await guestPage.searchByZip(stPete.zip);
    await guestPage.chooseRestaurant(stPete.name);
    await guestPage.fillGuestDetails(guest);
    await guestPage.email.fill('anne@');
    await guestPage.submit();

    await expect(guestPage.formErrors).toContainText('email must be a valid email address');
    await expect(guestPage.formErrors).toContainText('phone must be exactly 10 digits');
    await expect(guestPage.confirmation).toBeHidden();
    expect(await db.findPartiesByEmail('anne@')).toHaveLength(0);
  });

  test('search section has the expected accessible structure', async ({ guestPage, page }) => {
    // An ARIA snapshot checks structure (headings, labels, buttons), not pixels,
    // so it does not break on font or OS differences the way screenshots can.
    await expect(page.getByRole('main')).toMatchAriaSnapshot(`
      - heading "Join the waitlist" [level=1]
      - region "Find a restaurant":
        - heading "Find a restaurant" [level=2]
        - textbox "Zip code"
        - button "Search"
        - list "Restaurants"
    `);
  });
});
