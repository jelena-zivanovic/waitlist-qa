/**
 * One place for every setting the tests need.
 * Values come from environment variables, with safe defaults for local runs.
 * The default credentials are for the local demo app only; real projects keep
 * credentials in CI secrets, never in the code.
 */
const port = Number(process.env.PORT || 3000);

export const env = {
  port,
  baseUrl: process.env.BASE_URL || `http://localhost:${port}`,
  databaseUrl: process.env.DATABASE_URL || 'postgres://waitlist:waitlist@localhost:5433/waitlist',
  host: {
    username: process.env.HOST_USERNAME || 'host',
    password: process.env.HOST_PASSWORD || 'host-password',
  },
  guest: {
    username: process.env.GUEST_USERNAME || 'guest',
    password: process.env.GUEST_PASSWORD || 'guest-password',
  },
  hostStorageState: 'playwright/.auth/host.json',
};
