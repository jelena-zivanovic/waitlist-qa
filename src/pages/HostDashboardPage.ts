import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

/** The host side: log in, see waiting parties, seat or cancel them. */
export class HostDashboardPage extends BasePage {
  protected readonly path = '/host.html';

  readonly username: Locator;
  readonly password: Locator;
  readonly loginButton: Locator;
  readonly loginError: Locator;
  readonly heading: Locator;
  readonly restaurantSelect: Locator;
  readonly refreshButton: Locator;
  readonly rows: Locator;
  readonly emptyMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.username = page.getByLabel('Username');
    this.password = page.getByLabel('Password');
    this.loginButton = page.getByRole('button', { name: 'Log in' });
    this.loginError = page.getByRole('alert');
    this.heading = page.getByRole('heading', { name: 'Host Dashboard' });
    this.restaurantSelect = page.getByLabel('Restaurant');
    this.refreshButton = page.getByRole('button', { name: 'Refresh' });
    this.rows = page.getByRole('table', { name: 'Waiting parties' }).getByRole('row').filter({ has: page.getByRole('rowheader') });
    this.emptyMessage = page.getByText('No parties are waiting.');
  }

  async login(username: string, password: string): Promise<void> {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.loginButton.click();
  }

  async selectRestaurant(name: string): Promise<void> {
    await this.restaurantSelect.selectOption({ label: name });
  }

  async refresh(): Promise<void> {
    await this.refreshButton.click();
  }

  /** The table row for one guest, found by the name a host would read. */
  partyRow(fullName: string): Locator {
    return this.rows.filter({ has: this.page.getByRole('rowheader', { name: fullName, exact: true }) });
  }

  async cancelParty(fullName: string): Promise<void> {
    await this.page.getByRole('button', { name: `Cancel ${fullName}` }).click();
  }

  async seatParty(fullName: string): Promise<void> {
    await this.page.getByRole('button', { name: `Seat ${fullName}` }).click();
  }
}
