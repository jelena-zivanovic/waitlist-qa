import { Pool } from 'pg';
import { env } from '../config/env';

/**
 * The shape of one party row as it is stored in the database.
 * Column names use snake_case (first_name), like in the SQL tables,
 * while the API uses camelCase (firstName).
 */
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
 * Read-only SQL helpers for checking what the app really stored.
 *
 * Why: an API can return "201 Created" and still save the wrong data. These
 * helpers let a test look in the database directly, as an independent
 * source of truth.
 *
 * Tests only READ from the database. All changes go through the app (UI or API),
 * so the tests check the app's real behaviour.
 *
 * It uses the `pg` library (node-postgres), the Node.js equivalent of JDBC in Java.
 */
export class Database {
  /**
   * A small pool of database connections, reused by every query.
   * The connection string comes from the DATABASE_URL environment variable (see src/config/env.ts).
   */
  private readonly pool = new Pool({ connectionString: env.databaseUrl, max: 2 });

  /**
   * Finds every party saved with this email, together with its preferences.
   *
   * The SQL JOINs two tables: `parties` (name, size, status) and
   * `party_preferences` (seating, high chair, wheelchair, notes),
   * matched on the party ID.
   *
   * It returns a list, so a test can also check there is exactly one row
   * (no duplicates). The email is lower-cased, because the app stores it that way.
   * `$1` is a query parameter, which keeps the query safe from SQL injection.
   */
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

  /**
   * Returns the zip code stored for one restaurant.
   * Used to check that zip codes like '07030' keep their leading zero,
   * which only works if they are stored as text, not as numbers.
   */
  async restaurantZip(id: number): Promise<string> {
    const { rows } = await this.pool.query<{ zip: string }>('SELECT zip FROM restaurants WHERE id = $1', [id]);
    return rows[0]?.zip;
  }

  /** Closes all database connections. Called once at the end, by the `db` fixture. */
  async close(): Promise<void> {
    await this.pool.end();
  }
}
