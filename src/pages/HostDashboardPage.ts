import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * Page object for the host side of the app ('/host.html').
 *
 * What a host does here: log in, choose a restaurant, see the parties that are
 * waiting, and seat or cancel them.
 *
 * Most host tests start already logged in, using the saved session from
 * tests/auth.setup.ts, so they skip the login form.
 */
export class HostDashboardPage extends BasePage {
  /** The host dashboard lives at this path. */
  protected readonly path = '/host.html';

  // ---- Locators: every element the tests need on this page ----
  readonly username: Locator;
  readonly password: Locator;
  readonly loginButton: Locator;
  readonly loginError: Locator;
  readonly heading: Locator;
  readonly restaurantSelect: Locator;
  readonly refreshButton: Locator;
  readonly rows: Locator;
  readonly emptyMessage: Locator;

  /** Defines all the locators for the login form and the dashboard. */
  constructor(page: Page) {
    super(page);
    this.username = page.getByLabel('Username');
    this.password = page.getByLabel('Password');
    this.loginButton = page.getByRole('button', { name: 'Log in' });
    this.loginError = page.getByRole('alert'); // error message after a failed login
    this.heading = page.getByRole('heading', { name: 'Host Dashboard' }); // visible only when logged in
    this.restaurantSelect = page.getByLabel('Restaurant'); // dropdown to pick which restaurant's waitlist to see
    this.refreshButton = page.getByRole('button', { name: 'Refresh' });
    // Every party row in the table. The header row is left out, because only party rows have a row header (the guest's name).
    this.rows = page.getByRole('table', { name: 'Waiting parties' }).getByRole('row').filter({ has: page.getByRole('rowheader') });
    this.emptyMessage = page.getByText('No parties are waiting.');
  }

  /**
   * Logs in through the login form: types the username and password, then clicks "Log in".
   * Used by auth.setup.ts and by the login tests.
   */
  async login(username: string, password: string): Promise<void> {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.loginButton.click();
  }

  /** Chooses a restaurant from the dropdown, using the name the host sees. */
  async selectRestaurant(name: string): Promise<void> {
    await this.restaurantSelect.selectOption({ label: name });
  }

  /**
   * Clicks "Refresh" to reload the list of waiting parties.
   * Used after a party is created through the API or by a guest, so the host sees it.
   */
  async refresh(): Promise<void> {
    await this.refreshButton.click();
  }

  /**
   * Returns the table row for one guest, found by the full name a host reads,
   * for example "Sean O'Brien". exact: true, so "Anne Smith" does not match "Anne Smithson".
   * Tests use it to check what is in that row, e.g. toContainText('Indoor').
   */
  partyRow(fullName: string): Locator {
    return this.rows.filter({ has: this.page.getByRole('rowheader', { name: fullName, exact: true }) });
  }

  /** Clicks the "Cancel" button in the row of one guest, removing them from the waitlist. */
  async cancelParty(fullName: string): Promise<void> {
    await this.page.getByRole('button', { name: `Cancel ${fullName}` }).click();
  }

  /** Clicks the "Seat" button in the row of one guest, marking their party as seated. */
  async seatParty(fullName: string): Promise<void> {
    await this.page.getByRole('button', { name: `Seat ${fullName}` }).click();
  }
}
