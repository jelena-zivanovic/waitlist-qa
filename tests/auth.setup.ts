import { test as setup, expect } from '@playwright/test';
import { env } from '../src/config/env';
import { HostDashboardPage } from '../src/pages/HostDashboardPage';

// Logs in through the real login form once, then saves the session.
// Host UI tests load this file, so they start already logged in.
setup('log in as host', async ({ page }) => {
  const host = new HostDashboardPage(page);
  await host.goto();
  await host.login(env.host.username, env.host.password);
  await expect(host.heading).toBeVisible();
  await page.context().storageState({ path: env.hostStorageState });
});
