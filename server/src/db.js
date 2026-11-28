// SQLite database (built into Node.js, no extra install needed).
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'safetrip.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);

-- A trusted contact ("ContactConfiance"). If the email belongs to a SafeTrip
-- account, contact_user_id is set and that person gets an invitation.
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  contact_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'EN_ATTENTE', -- EN_ATTENTE | ACCEPTEE | REFUSEE
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  address TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  icon TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS trips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dest_label TEXT NOT NULL,
  dest_lat REAL NOT NULL,
  dest_lng REAL NOT NULL,
  start_lat REAL,
  start_lng REAL,
  mode TEXT NOT NULL,
  route TEXT,                -- JSON array of [lat, lng]
  distance_m REAL,
  duration_s REAL,
  eta INTEGER,               -- planned arrival time (ms)
  status TEXT NOT NULL,      -- EN_COURS | TERMINE | ANNULE
  safety TEXT NOT NULL DEFAULT 'OK', -- OK | VERIFICATION | ALERTE
  end_reason TEXT,           -- ARRIVE | MANUEL
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  share_token TEXT NOT NULL UNIQUE,
  share_until INTEGER NOT NULL,
  share_active INTEGER NOT NULL DEFAULT 1,
  last_lat REAL, last_lng REAL, last_acc REAL, last_speed REAL,
  last_battery REAL, last_at INTEGER
);

CREATE TABLE IF NOT EXISTS trip_contacts (
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  PRIMARY KEY (trip_id, contact_id)
);

CREATE TABLE IF NOT EXISTS positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  lat REAL NOT NULL, lng REAL NOT NULL, acc REAL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_positions_trip ON positions(trip_id, at);

CREATE TABLE IF NOT EXISTS anomalies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  type TEXT NOT NULL,        -- DETOUR | ARRET | RETARD
  value REAL,                -- metres off route / minutes stopped / minutes late
  lat REAL, lng REAL,
  created_at INTEGER NOT NULL,
  deadline INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'EN_ATTENTE', -- EN_ATTENTE | EN_SECURITE | AIDE | SANS_REPONSE
  answered_at INTEGER
);

CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trip_id INTEGER REFERENCES trips(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,        -- SOS | SANS_REPONSE | AIDE
  anomaly_id INTEGER REFERENCES anomalies(id),
  lat REAL, lng REAL, pos_at INTEGER,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);

-- In-app notifications (Expo Go cannot receive remote push on Android).
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  read INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, id);
`);

// Columns added after the first version (ignored if they already exist).
for (const col of ['last_ping_at INTEGER', 'last_ping_from TEXT', 'last_reassure_at INTEGER']) {
  try {
    db.exec(`ALTER TABLE trips ADD COLUMN ${col}`);
  } catch {
    // already there
  }
}

function tx(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { db, tx };
