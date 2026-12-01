-- Schema and seed data for the Waitlist demo app.
-- The app runs this file on start-up, so it must be safe to run more than once.

CREATE TABLE IF NOT EXISTS restaurants (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  city       TEXT NOT NULL,
  zip        TEXT NOT NULL            -- stored as TEXT on purpose: 07030 must keep its leading zero
);

CREATE TABLE IF NOT EXISTS parties (
  id             SERIAL PRIMARY KEY,
  restaurant_id  INTEGER NOT NULL REFERENCES restaurants(id),
  first_name     TEXT NOT NULL,
  last_name      TEXT NOT NULL,
  email          TEXT NOT NULL,
  phone          TEXT NOT NULL,
  party_size     INTEGER NOT NULL CHECK (party_size BETWEEN 1 AND 20),
  status         TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'seated', 'cancelled')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS party_preferences (
  party_id     INTEGER PRIMARY KEY REFERENCES parties(id) ON DELETE CASCADE,
  seating      TEXT NOT NULL DEFAULT 'no_preference' CHECK (seating IN ('indoor', 'outdoor', 'no_preference')),
  high_chair   BOOLEAN NOT NULL DEFAULT false,
  wheelchair   BOOLEAN NOT NULL DEFAULT false,
  notes        TEXT NOT NULL DEFAULT ''
);

INSERT INTO restaurants (id, name, city, zip)
VALUES
  (1, 'Sunrise Cafe Hoboken', 'Hoboken, NJ', '07030'),
  (2, 'Sunrise Cafe St. Pete', 'St. Petersburg, FL', '33701'),
  (3, 'Sunrise Cafe Boston', 'Boston, MA', '02108'),
  (4, 'Sunrise Cafe Tampa', 'Tampa, FL', '33602')
ON CONFLICT (id) DO NOTHING;
