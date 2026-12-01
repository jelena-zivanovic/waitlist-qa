import { defineConfig, devices } from '@playwright/test';
import { env } from './src/config/env';

const isCI = !!process.env.CI;
const crossBrowser = !!process.env.CROSS_BROWSER;
const isEval = !!process.env.EVAL_RUN; // set by evals/run-defect-eval.mjs
const sharded = !!process.env.BLOB_REPORT; // sharded CI runs write blob reports that are merged later

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI, // a stray test.only must never slip into CI
  retries: isCI && !isEval ? 1 : 0, // the eval needs honest first-try results
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 5_000 },

  reporter: sharded
    ? [['blob'], ['github']]
    : isCI
      ? [['html', { open: 'never' }], ['github'], ['list']]
      : [['html', { open: 'never' }], ['list']],

  use: {
    baseURL: env.baseUrl,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    testIdAttribute: 'data-testid',
  },

  projects: [
    // Logs in once as the host and saves the session for the host UI tests.
    { name: 'setup', testMatch: /auth\.setup\.ts/ },

    // API and database tests: no browser needed.
    { name: 'api', testMatch: /tests\/(api|db)\/.*\.spec\.ts/ },

    {
      name: 'chromium',
      testMatch: /tests\/(ui|edge|a11y)\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },

    // Responsive check of the guest flow on a phone-sized screen.
    {
      name: 'mobile-chrome',
      testMatch: /tests\/ui\/guest-.*\.spec\.ts/,
      use: { ...devices['Pixel 7'] },
    },

    // Firefox and WebKit run in the nightly regression (CROSS_BROWSER=1).
    ...(crossBrowser
      ? [
          { name: 'firefox', testMatch: /tests\/ui\/.*\.spec\.ts/, use: { ...devices['Desktop Firefox'] }, dependencies: ['setup'] },
          { name: 'webkit', testMatch: /tests\/ui\/.*\.spec\.ts/, use: { ...devices['Desktop Safari'] }, dependencies: ['setup'] },
        ]
      : []),
  ],

  // Starts the app before the tests (or reuses one that is already running locally).
  webServer: {
    command: 'node app/server.js',
    url: `${env.baseUrl}/health`,
    reuseExistingServer: !isCI && !isEval,
    timeout: 30_000,
    env: {
      DATABASE_URL: env.databaseUrl,
      PORT: String(env.port),
      SEEDED_DEFECT: process.env.SEEDED_DEFECT || '', // empty in normal runs
    },
  },
});
