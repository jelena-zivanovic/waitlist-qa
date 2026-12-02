import { APIRequestContext, APIResponse } from '@playwright/test';
import { env } from '../config/env';
import { Guest, Preferences } from '../data/testData';

/**
 * The shape of a party as the API returns it (the JSON body, after deserialization).
 * TypeScript uses this to catch typos, like party.partySise, before the test runs.
 */
export interface Party {
  id: number;
  restaurantId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  partySize: number;
  status: 'waiting' | 'seated' | 'cancelled';
  position: number | null; // place in line; null when the party is no longer waiting
  estimatedWaitMinutes: number | null;
  preferences: Preferences;
  createdAt: string;
}

/**
 * A small client for the Waitlist REST API.
 *
 * Two uses:
 * 1. Setup and cleanup for any test: creating data through the API is much
 *    faster and more reliable than clicking through the UI.
 * 2. API tests: most methods return the raw response, so a test can check
 *    the status code and the body itself.
 *
 * It uses Playwright's APIRequestContext (the `request` fixture), which sends
 * HTTP requests directly, with no browser.
 */
export class WaitlistApi {
  /** The login token, saved after login() so later calls can use it. */
  private token?: string;

  /** Saves Playwright's request context, which sends the HTTP calls. The baseURL comes from the config. */
  constructor(private readonly request: APIRequestContext) {}

  /**
   * POST /api/login
   * Logs in and returns a token. Uses the host account unless another one is given.
   * If the login fails, it throws an error straight away, so a test never
   * continues with a missing token.
   */
  async login(username = env.host.username, password = env.host.password): Promise<string> {
    const res = await this.request.post('/api/login', { data: { username, password } });
    if (!res.ok()) throw new Error(`Login failed for ${username}: ${res.status()}`);
    this.token = (await res.json()).token;
    return this.token!;
  }

  /**
   * Builds the Authorization header: "Bearer <token>".
   * With no token, it sends no header at all, which is how the tests check
   * that protected endpoints return 401.
   */
  private authHeaders(token = this.token): Record<string, string> {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  /**
   * GET /api/restaurants?zip=...
   * Searches restaurants by zip code (or by name with q). No login needed.
   */
  searchRestaurants(params: { zip?: string; q?: string }): Promise<APIResponse> {
    return this.request.get('/api/restaurants', { params });
  }

  /**
   * POST /api/parties, with any body and no checks.
   * Returns the raw response, so API tests can send bad data on purpose
   * (missing fields, party size 21...) and check the 400 error.
   */
  createPartyRaw(body: unknown): Promise<APIResponse> {
    return this.request.post('/api/parties', { data: body });
  }

  /**
   * POST /api/parties, for setup: adds a guest to the waitlist and returns the new party.
   * If the API does not return 201 Created, it throws an error with the status
   * and the response text, so the problem is clear in the report.
   */
  async createParty(guest: Guest): Promise<Party> {
    const res = await this.createPartyRaw(guest);
    if (res.status() !== 201) throw new Error(`Could not create party: ${res.status()} ${await res.text()}`);
    return res.json();
  }

  /**
   * GET /api/parties/:id
   * Reads one party back by its ID. Tests use it to check what was really saved,
   * instead of trusting the response of the call that created or changed it.
   */
  getParty(id: number): Promise<APIResponse> {
    return this.request.get(`/api/parties/${id}`);
  }

  /**
   * GET /api/parties?restaurantId=...  (host only)
   * Lists the waiting parties for one restaurant.
   * Pass a token to choose who is calling: a host token, a guest token (403) or none (401).
   */
  listParties(restaurantId: number, token?: string): Promise<APIResponse> {
    return this.request.get('/api/parties', { params: { restaurantId }, headers: this.authHeaders(token) });
  }

  /**
   * PATCH /api/parties/:id  (host only)
   * Changes only the fields that are sent, for example { partySize: 6 } or { status: 'seated' }.
   */
  updateParty(id: number, changes: Record<string, unknown>, token?: string): Promise<APIResponse> {
    return this.request.patch(`/api/parties/${id}`, { data: changes, headers: this.authHeaders(token) });
  }

  /**
   * DELETE /api/parties/:id  (host only)
   * Cancels a party: its status becomes 'cancelled' and it leaves the waitlist.
   * Also used to clean up after tests.
   */
  cancelParty(id: number, token?: string): Promise<APIResponse> {
    return this.request.delete(`/api/parties/${id}`, { headers: this.authHeaders(token) });
  }
}
