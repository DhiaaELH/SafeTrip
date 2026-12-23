// Sessions opened before tokens were stored as fingerprints must keep working.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

test("une ancienne session est convertie en empreinte, sans déconnecter l'utilisateur", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safetrip-mig-'));
  const token = crypto.randomBytes(32).toString('base64url');
  const old = new DatabaseSync(path.join(dir, 'safetrip.db'));
  old.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, name TEXT, phone TEXT, password_hash TEXT, created_at INTEGER);
    CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER NOT NULL);
    INSERT INTO users VALUES (1, 'a@example.test', 'A', NULL, 'x', 1);`);
  old.prepare('INSERT INTO sessions VALUES (?, 1, ?)').run(token, Date.now());
  old.close();

  process.env.DATA_DIR = dir;
  const { db, tokenHash } = require('../src/db');
  const rows = db.prepare('SELECT token FROM sessions').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].token, tokenHash(token));
  assert.notEqual(rows[0].token, token);
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
