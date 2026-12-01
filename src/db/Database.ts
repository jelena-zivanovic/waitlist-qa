import { Pool } from 'pg';
import { env } from '../config/env';

export interface StoredParty {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  party_size: number;
  status: string;
  seating: string;
  high_chair: boolean;
  wheelchair: boolean;
  notes: string;
}

/**
 * Read-only helpers for checking what the app really stored.
 * Tests never write to the database directly; all changes go through the app,
 * so the database is the independent source of truth.
 */
export class Database {
  private readonly pool = new Pool({ connectionString: env.databaseUrl, max: 2 });

  async findPartiesByEmail(email: string): Promise<StoredParty[]> {
    const { rows } = await this.pool.query<StoredParty>(
      `SELECT p.id, p.first_name, p.last_name, p.email, p.phone, p.party_size, p.status,
              pr.seating, pr.high_chair, pr.wheelchair, pr.notes
         FROM parties p
         JOIN party_preferences pr ON pr.party_id = p.id
        WHERE p.email = $1
        ORDER BY p.id`,
      [email.toLowerCase()],
    );
    return rows;
  }

  async restaurantZip(id: number): Promise<string> {
    const { rows } = await this.pool.query<{ zip: string }>('SELECT zip FROM restaurants WHERE id = $1', [id]);
    return rows[0]?.zip;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
