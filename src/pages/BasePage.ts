import { Page } from '@playwright/test';

/**
 * BasePage: the parent class for every page object.
 *
 * It holds what all pages have in common, so it is written only once:
 * - the Playwright `page` (the browser tab the test is using)
 * - a `goto()` method that opens the page
 *
 * Each page object "extends" BasePage (inheritance) and only has to say
 * which URL path it lives at.
 */
export abstract class BasePage {
  /**
   * Saves the browser tab, so every method in the page object can use it.
   * `protected` means only page objects can use it, not the tests directly.
   */
  constructor(protected readonly page: Page) {}

  /** The URL path of the page, for example '/' or '/host.html'. Each page object sets its own. */
  protected abstract readonly path: string;

  /**
   * Opens this page in the browser.
   * The path is added to the baseURL from playwright.config.ts,
   * so '/host.html' becomes http://localhost:3000/host.html.
   */
  async goto(): Promise<void> {
    await this.page.goto(this.path);
  }
}
