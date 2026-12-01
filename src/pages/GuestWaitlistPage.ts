import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { Guest, Seating } from '../data/testData';

const SEATING_LABELS: Record<Seating, string> = {
  indoor: 'Indoor',
  outdoor: 'Outdoor',
  no_preference: 'No preference',
};

/**
 * The guest side: search for a restaurant, fill in the form, get a confirmation.
 * Locators use roles and labels, the way a real user (and a screen reader) finds things.
 */
export class GuestWaitlistPage extends BasePage {
  protected readonly path = '/';

  readonly zipInput: Locator;
  readonly searchButton: Locator;
  readonly searchError: Locator;
  readonly results: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly email: Locator;
  readonly phone: Locator;
  readonly partySize: Locator;
  readonly notes: Locator;
  readonly joinButton: Locator;
  readonly formErrors: Locator;
  readonly confirmation: Locator;

  constructor(page: Page) {
    super(page);
    this.zipInput = page.getByLabel('Zip code');
    this.searchButton = page.getByRole('button', { name: 'Search' });
    this.searchError = page.locator('#search-error');
    this.results = page.getByRole('list', { name: 'Restaurants' }).getByRole('listitem');
    this.firstName = page.getByLabel('First name');
    this.lastName = page.getByLabel('Last name');
    this.email = page.getByLabel('Email');
    this.phone = page.getByLabel('Phone');
    this.partySize = page.getByLabel('Party size');
    this.notes = page.getByLabel('Special requests (optional)');
    this.joinButton = page.getByRole('button', { name: 'Join waitlist', exact: true });
    this.formErrors = page.locator('#form-errors');
    this.confirmation = page.getByRole('status');
  }

  async searchByZip(zip: string): Promise<void> {
    await this.zipInput.fill(zip);
    await this.searchButton.click();
  }

  restaurantResult(name: string): Locator {
    return this.results.filter({ has: this.page.getByRole('heading', { name }) });
  }

  async chooseRestaurant(name: string): Promise<void> {
    await this.page.getByRole('button', { name: `Join waitlist at ${name}` }).click();
  }

  async fillGuestDetails(guest: Guest): Promise<void> {
    await this.firstName.fill(guest.firstName);
    await this.lastName.fill(guest.lastName);
    await this.email.fill(guest.email);
    await this.phone.fill(guest.phone);
    await this.partySize.fill(String(guest.partySize));
    await this.page.getByRole('radio', { name: SEATING_LABELS[guest.preferences.seating] }).check();
    await this.page.getByRole('checkbox', { name: 'Wheelchair accessible table' }).setChecked(guest.preferences.wheelchair);
    await this.page.getByRole('checkbox', { name: 'High chair' }).setChecked(guest.preferences.highChair);
    await this.notes.fill(guest.preferences.notes);
  }

  async submit(): Promise<void> {
    await this.joinButton.click();
  }

  /** The full happy path: search, choose, fill in and submit. */
  async joinWaitlist(zip: string, restaurantName: string, guest: Guest): Promise<void> {
    await this.searchByZip(zip);
    await this.chooseRestaurant(restaurantName);
    await this.fillGuestDetails(guest);
    await this.submit();
  }
}
