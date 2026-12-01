import { APIRequestContext, APIResponse } from '@playwright/test';
import { env } from '../config/env';
import { Guest, Preferences } from '../data/testData';

export interface Party {
  id: number;
  restaurantId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  partySize: number;
  status: 'waiting' | 'seated' | 'cancelled';
  position: number | null;
  estimatedWaitMinutes: number | null;
  preferences: Preferences;
  createdAt: string;
}

/**
 * A thin client for the Waitlist REST API.
 * Tests use it for setup and cleanup (fast and reliable), and the API specs
 * use the raw responses to check status codes and bodies.
 */
export class WaitlistApi {
  private token?: string;

  constructor(private readonly request: APIRequestContext) {}

  async login(username = env.host.username, password = env.host.password): Promise<string> {
    const res = await this.request.post('/api/login', { data: { username, password } });
    if (!res.ok()) throw new Error(`Login failed for ${username}: ${res.status()}`);
    this.token = (await res.json()).token;
    return this.token!;
  }

  private authHeaders(token = this.token): Record<string, string> {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  searchRestaurants(params: { zip?: string; q?: string }): Promise<APIResponse> {
    return this.request.get('/api/restaurants', { params });
  }

  createPartyRaw(body: unknown): Promise<APIResponse> {
    return this.request.post('/api/parties', { data: body });
  }

  async createParty(guest: Guest): Promise<Party> {
    const res = await this.createPartyRaw(guest);
    if (res.status() !== 201) throw new Error(`Could not create party: ${res.status()} ${await res.text()}`);
    return res.json();
  }

  getParty(id: number): Promise<APIResponse> {
    return this.request.get(`/api/parties/${id}`);
  }

  listParties(restaurantId: number, token?: string): Promise<APIResponse> {
    return this.request.get('/api/parties', { params: { restaurantId }, headers: this.authHeaders(token) });
  }

  updateParty(id: number, changes: Record<string, unknown>, token?: string): Promise<APIResponse> {
    return this.request.patch(`/api/parties/${id}`, { data: changes, headers: this.authHeaders(token) });
  }

  cancelParty(id: number, token?: string): Promise<APIResponse> {
    return this.request.delete(`/api/parties/${id}`, { headers: this.authHeaders(token) });
  }
}
