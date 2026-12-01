const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { pool, migrate } = require('./db');

// ---------------------------------------------------------------------------
// Seeded defects
// ---------------------------------------------------------------------------
// The eval in /evals starts the app with SEEDED_DEFECT=<name> to plant one
// known bug, then checks whether the test suite catches it. In normal use
// this variable is empty and the app behaves correctly.
const DEFECT = process.env.SEEDED_DEFECT || '';
const has = (name) => DEFECT === name;

// ---------------------------------------------------------------------------
// Users and tokens (in memory; good enough for a demo app)
// ---------------------------------------------------------------------------
const USERS = {
  [process.env.HOST_USERNAME || 'host']: { password: process.env.HOST_PASSWORD || 'host-password', role: 'host' },
  [process.env.GUEST_USERNAME || 'guest']: { password: process.env.GUEST_PASSWORD || 'guest-password', role: 'guest' },
};
const tokens = new Map(); // token -> { username, role }

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\d{10}$/;
const SEATING = ['indoor', 'outdoor', 'no_preference'];
const MAX_PARTY = 20;
const MINUTES_PER_PARTY = 10;

function auth(requiredRole) {
  return (req, res, next) => {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const session = tokens.get(token);
    if (!session) return res.status(401).json({ error: 'Authentication required' });
    const allowed = requiredRole === 'host' && has('guest_can_cancel') && req.method === 'DELETE'
      ? true
      : session.role === requiredRole;
    if (!allowed) return res.status(403).json({ error: 'You do not have permission to do this' });
    req.user = session;
    next();
  };
}

function cleanName(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function validatePreferences(prefs, errors) {
  if (prefs === undefined) return;
  if (typeof prefs !== 'object' || prefs === null) {
    errors.push('preferences must be an object');
    return;
  }
  if (prefs.seating !== undefined && !SEATING.includes(prefs.seating)) {
    errors.push(`preferences.seating must be one of: ${SEATING.join(', ')}`);
  }
  for (const key of ['highChair', 'wheelchair']) {
    if (prefs[key] !== undefined && typeof prefs[key] !== 'boolean') errors.push(`preferences.${key} must be true or false`);
  }
  if (prefs.notes !== undefined && (typeof prefs.notes !== 'string' || prefs.notes.length > 250)) {
    errors.push('preferences.notes must be text of 250 characters or fewer');
  }
}

function validatePartySize(size, errors) {
  const max = has('party_size_off_by_one') ? MAX_PARTY + 1 : MAX_PARTY;
  if (!Number.isInteger(size) || size < 1 || size > max) {
    errors.push(`partySize must be a whole number from 1 to ${MAX_PARTY}`);
  }
}

function validateNewParty(body) {
  const errors = [];
  for (const field of ['firstName', 'lastName']) {
    const v = cleanName(body[field]);
    if (typeof v !== 'string' || v.length < 1 || v.length > 50) errors.push(`${field} is required (1 to 50 characters)`);
  }
  if (typeof body.email !== 'string' || !EMAIL_RE.test(body.email.trim())) errors.push('email must be a valid email address');
  if (typeof body.phone !== 'string' || !PHONE_RE.test(body.phone)) errors.push('phone must be exactly 10 digits');
  if (!Number.isInteger(body.restaurantId)) errors.push('restaurantId is required');
  validatePartySize(body.partySize, errors);
  validatePreferences(body.preferences, errors);
  return errors;
}

async function loadParty(id, client = pool) {
  const { rows } = await client.query(
    `SELECT p.*, pr.seating, pr.high_chair, pr.wheelchair, pr.notes,
            (SELECT COUNT(*) FROM parties q
              WHERE q.restaurant_id = p.restaurant_id
                AND q.id <= p.id
                AND ${has('wait_counts_cancelled') ? "q.status <> 'seated'" : "q.status = 'waiting'"})::int AS position
       FROM parties p
       JOIN party_preferences pr ON pr.party_id = p.id
      WHERE p.id = $1`,
    [id],
  );
  return rows[0];
}

function toJson(row, { forHostList = false } = {}) {
  const waiting = row.status === 'waiting';
  let lastName = row.last_name;
  if (forHostList && has('apostrophe_dropped_on_host_list')) lastName = lastName.replace(/'/g, '');
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    firstName: row.first_name,
    lastName,
    email: row.email,
    phone: row.phone,
    partySize: row.party_size,
    status: row.status,
    position: waiting ? row.position : null,
    estimatedWaitMinutes: waiting ? row.position * MINUTES_PER_PARTY : null,
    preferences: {
      seating: row.seating,
      highChair: row.high_chair,
      wheelchair: row.wheelchair,
      notes: row.notes,
    },
    createdAt: row.created_at,
  };
}

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = USERS[username];
  if (!user || user.password !== password) return res.status(401).json({ error: 'Invalid username or password' });
  const token = crypto.randomBytes(24).toString('hex');
  tokens.set(token, { username, role: user.role });
  res.json({ token, role: user.role });
});

app.get('/api/restaurants', wrap(async (req, res) => {
  const zip = typeof req.query.zip === 'string' ? req.query.zip.trim() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (zip && !/^\d{5}$/.test(zip)) return res.status(400).json({ error: 'zip must be 5 digits' });

  const zipToSearch = has('zip_leading_zero') ? String(Number(zip)) : zip;
  const { rows } = await pool.query(
    `SELECT r.id, r.name, r.city, r.zip,
            (SELECT COUNT(*) FROM parties p WHERE p.restaurant_id = r.id AND p.status = 'waiting')::int AS waiting
       FROM restaurants r
      WHERE ($1 = '' OR r.zip = $1)
        AND ($2 = '' OR r.name ILIKE '%' || $2 || '%')
      ORDER BY r.id`,
    [zipToSearch, q],
  );
  res.json(rows.map((r) => ({
    id: r.id,
    name: r.name,
    city: r.city,
    zip: r.zip,
    partiesWaiting: r.waiting,
    estimatedWaitMinutes: (r.waiting + 1) * MINUTES_PER_PARTY,
  })));
}));

app.post('/api/parties', wrap(async (req, res) => {
  const body = req.body || {};
  const errors = validateNewParty(body);
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });

  const restaurant = await pool.query('SELECT id FROM restaurants WHERE id = $1', [body.restaurantId]);
  if (!restaurant.rowCount) return res.status(404).json({ error: 'Restaurant not found' });

  const email = body.email.trim().toLowerCase();
  const duplicate = await pool.query(
    "SELECT id FROM parties WHERE restaurant_id = $1 AND email = $2 AND status = 'waiting'",
    [body.restaurantId, email],
  );
  if (duplicate.rowCount) return res.status(409).json({ error: 'This email is already on the waitlist for this restaurant' });

  const prefs = body.preferences || {};
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO parties (restaurant_id, first_name, last_name, email, phone, party_size)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [body.restaurantId, cleanName(body.firstName), cleanName(body.lastName), email, body.phone, body.partySize],
    );
    const id = rows[0].id;
    await client.query(
      `INSERT INTO party_preferences (party_id, seating, high_chair, wheelchair, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, prefs.seating || 'no_preference', prefs.highChair === true, prefs.wheelchair === true, prefs.notes || ''],
    );
    await client.query('COMMIT');
    res.status(201).json(toJson(await loadParty(id)));
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

app.get('/api/parties/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'id must be a number' });
  const row = await loadParty(id);
  if (!row) return res.status(404).json({ error: 'Party not found' });
  res.json(toJson(row));
}));

app.get('/api/parties', auth('host'), wrap(async (req, res) => {
  const restaurantId = Number(req.query.restaurantId);
  if (!Number.isInteger(restaurantId)) return res.status(400).json({ error: 'restaurantId is required' });
  const { rows } = await pool.query(
    "SELECT id FROM parties WHERE restaurant_id = $1 AND status = 'waiting' ORDER BY id",
    [restaurantId],
  );
  const parties = await Promise.all(rows.map((r) => loadParty(r.id)));
  res.json(parties.map((p) => toJson(p, { forHostList: true })));
}));

app.patch('/api/parties/:id', auth('host'), wrap(async (req, res) => {
  const id = Number(req.params.id);
  const body = req.body || {};
  const errors = [];
  if (body.partySize !== undefined) validatePartySize(body.partySize, errors);
  if (body.status !== undefined && !['waiting', 'seated', 'cancelled'].includes(body.status)) {
    errors.push('status must be waiting, seated or cancelled');
  }
  validatePreferences(body.preferences, errors);
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });

  const existing = await loadParty(id);
  if (!existing) return res.status(404).json({ error: 'Party not found' });

  await pool.query(
    'UPDATE parties SET party_size = COALESCE($2, party_size), status = COALESCE($3, status) WHERE id = $1',
    [id, body.partySize ?? null, body.status ?? null],
  );

  const prefs = body.preferences || {};
  if (has('patch_wipes_preferences')) {
    // Seeded defect: behaves like PUT and resets anything that was not sent.
    await pool.query(
      'UPDATE party_preferences SET seating = $2, high_chair = $3, wheelchair = $4, notes = $5 WHERE party_id = $1',
      [id, prefs.seating || 'no_preference', prefs.highChair === true, prefs.wheelchair === true, prefs.notes || ''],
    );
  } else {
    await pool.query(
      `UPDATE party_preferences
          SET seating = COALESCE($2, seating), high_chair = COALESCE($3, high_chair),
              wheelchair = COALESCE($4, wheelchair), notes = COALESCE($5, notes)
        WHERE party_id = $1`,
      [id, prefs.seating ?? null, prefs.highChair ?? null, prefs.wheelchair ?? null, prefs.notes ?? null],
    );
  }
  res.json(toJson(await loadParty(id)));
}));

app.delete('/api/parties/:id', auth('host'), wrap(async (req, res) => {
  const id = Number(req.params.id);
  const { rowCount } = await pool.query("UPDATE parties SET status = 'cancelled' WHERE id = $1", [id]);
  if (!rowCount) return res.status(404).json({ error: 'Party not found' });
  res.status(204).end();
}));

// Unknown API routes and unexpected errors
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body must be valid JSON' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

const port = Number(process.env.PORT || 3000);
migrate()
  .then(() => app.listen(port, () => {
    console.log(`Waitlist app running on http://localhost:${port}${DEFECT ? ` (seeded defect: ${DEFECT})` : ''}`);
  }))
  .catch((err) => {
    console.error('Could not start the app. Is the database running?', err.message);
    process.exit(1);
  });
