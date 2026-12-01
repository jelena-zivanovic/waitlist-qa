import { Page } from '@playwright/test';

/** Shared behaviour for every page object. */
export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  protected abstract readonly path: string;

  async goto(): Promise<void> {
    await this.page.goto(this.path);
  }
}
