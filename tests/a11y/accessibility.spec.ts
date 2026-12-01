import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../../src/fixtures';
import { env } from '../../src/config/env';
import { RESTAURANTS } from '../../src/data/testData';

// Automated WCAG 2.1 A/AA checks with axe. These catch things like missing
// labels, low colour contrast and broken heading structure. They do not replace
// a manual keyboard and screen-reader check, but they stop regressions early.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('Accessibility (WCAG 2.1 AA)', () => {
  test('guest search page has no violations', async ({ page, guestPage }) => {
    await guestPage.goto();
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test('guest form has no violations', async ({ page, guestPage }) => {
    await guestPage.goto();
    await guestPage.searchByZip(RESTAURANTS.stPete.zip);
    await guestPage.chooseRestaurant(RESTAURANTS.stPete.name);
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test('host login has no violations', async ({ page, hostPage }) => {
    await hostPage.goto();
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test.describe('logged in', () => {
    test.use({ storageState: env.hostStorageState });

    test('host dashboard has no violations', async ({ page, hostPage, createParty }) => {
      await createParty({ restaurantId: RESTAURANTS.tampa.id });
      await hostPage.goto();
      await hostPage.selectRestaurant(RESTAURANTS.tampa.name);
      await expect(hostPage.rows.first()).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      expect(results.violations).toEqual([]);
    });
  });

  test('the guest flow works with the keyboard only', async ({ page, guestPage }) => {
    await guestPage.goto();
    await guestPage.zipInput.focus();
    await page.keyboard.type(RESTAURANTS.stPete.zip);
    await page.keyboard.press('Enter');
    const joinButton = page.getByRole('button', { name: `Join waitlist at ${RESTAURANTS.stPete.name}` });
    await joinButton.focus();
    await page.keyboard.press('Enter');
    await expect(guestPage.firstName).toBeFocused(); // focus moves into the form
  });
});
