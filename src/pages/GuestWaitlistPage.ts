import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { Guest, Seating } from '../data/testData';

/**
 * Maps the seating value used in the data ('indoor') to the label the guest
 * sees on the screen ('Indoor'), so the test can click the right radio button.
 */
const SEATING_LABELS: Record<Seating, string> = {
  indoor: 'Indoor',
  outdoor: 'Outdoor',
  no_preference: 'No preference',
};

/**
 * Page object for the guest side of the app (the home page, '/').
 *
 * What a guest does here: search for a restaurant by zip code, choose one,
 * fill in their details and preferences, submit, and see a confirmation.
 *
 * All locators are defined once, in the constructor. Tests never use selectors
 * directly; they call the methods below. If the page changes, only this file
 * needs updating.
 *
 * Locators use roles and labels (getByRole, getByLabel), the way a real user
 * or a screen reader finds things, so they do not break when styling changes.
 */
export class GuestWaitlistPage extends BasePage {
  /** This page lives at the root of the site. */
  protected readonly path = '/';

  // ---- Locators: every element the tests need on this page ----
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

  /**
   * Defines all the locators for the page.
   * A locator is only a description of how to find an element; Playwright
   * looks for the element when a test actually uses it, and waits for it
   * automatically.
   */
  constructor(page: Page) {
    super(page);
    this.zipInput = page.getByLabel('Zip code');
    this.searchButton = page.getByRole('button', { name: 'Search' });
    this.searchError = page.locator('#search-error'); // message shown when the search fails
    this.results = page.getByRole('list', { name: 'Restaurants' }).getByRole('listitem'); // every restaurant in the results
    this.firstName = page.getByLabel('First name');
    this.lastName = page.getByLabel('Last name');
    this.email = page.getByLabel('Email');
    this.phone = page.getByLabel('Phone');
    this.partySize = page.getByLabel('Party size');
    this.notes = page.getByLabel('Special requests (optional)');
    // exact: true, so it does not also match the "Join waitlist at <restaurant>" buttons
    this.joinButton = page.getByRole('button', { name: 'Join waitlist', exact: true });
    this.formErrors = page.locator('#form-errors'); // validation errors under the form
    this.confirmation = page.getByRole('status'); // the green "You're on the waitlist" banner
  }

  /**
   * Types a zip code into the search box and clicks Search.
   * Example: searchByZip('07030')
   */
  async searchByZip(zip: string): Promise<void> {
    await this.zipInput.fill(zip);
    await this.searchButton.click();
  }

  /**
   * Returns one restaurant from the search results, found by its name.
   * It filters the result list down to the item whose heading matches the name.
   * Used in assertions, e.g. expect(guestPage.restaurantResult('Sunrise Cafe Hoboken')).toBeVisible()
   */
  restaurantResult(name: string): Locator {
    return this.results.filter({ has: this.page.getByRole('heading', { name }) });
  }

  /**
   * Clicks "Join waitlist" for one restaurant in the search results,
   * which opens the guest form for that restaurant.
   */
  async chooseRestaurant(name: string): Promise<void> {
    await this.page.getByRole('button', { name: `Join waitlist at ${name}` }).click();
  }

  /**
   * Fills in the whole guest form from a Guest object:
   * name, email, phone, party size, seating, wheelchair, high chair and notes.
   * It does not submit the form, so a test can change a field before submitting.
   */
  async fillGuestDetails(guest: Guest): Promise<void> {
    await this.firstName.fill(guest.firstName);
    await this.lastName.fill(guest.lastName);
    await this.email.fill(guest.email);
    await this.phone.fill(guest.phone);
    await this.partySize.fill(String(guest.partySize)); // input fields take text, so the number is converted
    await this.page.getByRole('radio', { name: SEATING_LABELS[guest.preferences.seating] }).check();
    // setChecked(true/false) ticks or unticks the box, depending on the test data
    await this.page.getByRole('checkbox', { name: 'Wheelchair accessible table' }).setChecked(guest.preferences.wheelchair);
    await this.page.getByRole('checkbox', { name: 'High chair' }).setChecked(guest.preferences.highChair);
    await this.notes.fill(guest.preferences.notes);
  }

  /** Clicks the "Join waitlist" button at the bottom of the form to submit it. */
  async submit(): Promise<void> {
    await this.joinButton.click();
  }

  /**
   * The full happy path in one call: search, choose the restaurant,
   * fill in the form and submit.
   * Used by tests that only need a guest on the waitlist and are not testing each step.
   */
  async joinWaitlist(zip: string, restaurantName: string, guest: Guest): Promise<void> {
    await this.searchByZip(zip);
    await this.chooseRestaurant(restaurantName);
    await this.fillGuestDetails(guest);
    await this.submit();
  }
}
