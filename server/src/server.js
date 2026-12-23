// SafeTrip API server.
// Runs on the Oracle server behind Caddy (which adds HTTPS).
const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { db, tx, tokenHash } = require('./db');
const geo = require('./geo');
const { trackPage } = require('./trackPage');

const PORT = Number(process.env.PORT || 3000);
// Online, only Caddy talks to this server, from the same machine. HOST=0.0.0.0 opens it to the
// local network, to try the app on a phone with a server running on your own computer.
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, '');

// Business rules (from the UML file, "Règles de gestion et paramètres").
const RULES = {
  positionEverySec: 5,
  confirmTimeoutSec: 60,
  accidentTimeoutSec: 30, // possible crash: shorter countdown
  detourM: 300,
  stopMin: 5,
  delayMin: 10,
  shareExtraMin: 60, // sharing stays open until planned arrival + this margin
};

const app = express();
const hooks = {}; // filled by features.js (e.g. volunteers)
app.set('trust proxy', 'loopback');
app.disable('x-powered-by');
// Security headers on every answer. The tracking page sets its own content policy.
app.use((_req, res, next) => {
  res.set({
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  next();
});
app.use(express.json({ limit: '200kb' }));

// ---------- helpers ----------
const now = () => Date.now();
const all = (sql, ...p) => db.prepare(sql).all(...p);
const get = (sql, ...p) => db.prepare(sql).get(...p);
const run = (sql, ...p) => db.prepare(sql).run(...p);

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
const fail = (status, code) => {
  throw new HttpError(status, code);
};

function str(v, { max = 200, required = false } = {}) {
  if (v == null || v === '') {
    if (required) fail(400, 'champ_manquant');
    return null;
  }
  if (typeof v !== 'string') fail(400, 'champ_invalide');
  const s = v.trim();
  if (required && !s) fail(400, 'champ_manquant');
  return s.slice(0, max) || null;
}
function num(v, { required = true, min = -Infinity, max = Infinity } = {}) {
  if (v == null || v === '') {
    if (required) fail(400, 'champ_manquant');
    return null;
  }
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) fail(400, 'champ_invalide');
  return n;
}
const lat = (v, required = true) => num(v, { required, min: -90, max: 90 });
const lng = (v, required = true) => num(v, { required, min: -180, max: 180 });
const normEmail = (e) => (e ? e.toLowerCase() : null);
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}
function checkPassword(pw, stored) {
  const [, saltHex, hashHex] = stored.split('$');
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}
const newToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
// The database only keeps a fingerprint of each session token: a stolen copy of the
// database cannot be used to log in as someone else.
const SESSION_MAX_AGE = 90 * 86400e3;
function openSession(userId) {
  const token = newToken();
  run('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)', tokenHash(token), userId, now());
  return token;
}

// The person's real address. Requests that come through the Cloudflare relay (used because
// some networks, e.g. a university Wi-Fi, block this server's IP) all arrive from Cloudflare,
// so the relay passes the real address in x-client-ip. It is trusted only with the shared
// secret RELAY_KEY (server setting + Cloudflare secret, never in the code).
const RELAY_KEY = process.env.RELAY_KEY || '';
function clientIp(req) {
  const key = req.get('x-relay-key') || '';
  if (RELAY_KEY && key.length === RELAY_KEY.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(RELAY_KEY))) {
    return req.get('x-client-ip') || req.ip;
  }
  return req.ip;
}

// Tiny rate limiter (login and register per IP, PIN per account).
// RATE_LIMIT_FACTOR is only for the automated tests, which create many accounts at once.
const LIMIT_FACTOR = Number(process.env.RATE_LIMIT_FACTOR) || 1;
const hits = new Map();
function limit(key, max, windowMs, factor = LIMIT_FACTOR) {
  const t = now();
  const h = hits.get(key) || { n: 0, reset: t + windowMs };
  if (t > h.reset) Object.assign(h, { n: 0, reset: t + windowMs });
  h.n++;
  hits.set(key, h);
  if (h.n > max * factor) fail(429, 'trop_de_tentatives');
}
setInterval(() => {
  const t = now();
  for (const [k, h] of hits) if (t > h.reset) hits.delete(k);
}, 600e3).unref();

const wrap = (fn) => (req, res, next) => {
  try {
    const r = fn(req, res, next);
    if (r && typeof r.then === 'function') r.catch(next);
  } catch (e) {
    next(e);
  }
};

function auth(req, _res, next) {
  const h = req.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  const row =
    token &&
    get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.created_at > ?', tokenHash(token), now() - SESSION_MAX_AGE);
  if (!row) return next(new HttpError(401, 'non_connecte'));
  req.user = row;
  req.token = token;
  next();
}

const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  phone: u.phone,
  pin_enabled: !!u.safe_pin_hash,
  duress_enabled: !!u.duress_pin_hash,
  is_volunteer: !!u.is_volunteer,
});

// "I'm OK" can require a PIN. The duress PIN looks like a normal confirmation
// to anyone watching, but silently alerts the trusted contacts.
// Returns 'none' (no PIN set), 'ok', 'duress' or 'bad'.
function checkPin(user, pin) {
  if (!user.safe_pin_hash) return 'none';
  const p = typeof pin === 'string' ? pin : '';
  // A 4-digit PIN must not be guessable: 10 tries per 15 minutes. While blocked, the alert stays open.
  if (p) limit('pin:' + user.id, 10, 900e3, 1);
  if (p && checkPassword(p, user.safe_pin_hash)) return 'ok';
  if (p && user.duress_pin_hash && checkPassword(p, user.duress_pin_hash)) return 'duress';
  return 'bad';
}

function notify(userIds, kind, data) {
  const t = now();
  const stmt = db.prepare('INSERT INTO notifications (user_id, kind, data, created_at) VALUES (?, ?, ?, ?)');
  for (const id of new Set(userIds)) if (id) stmt.run(id, kind, JSON.stringify(data), t);
}

// SafeTrip users who accepted to follow this trip (RG1: consent first).
function followerIds(tripId) {
  return all(
    `SELECT c.contact_user_id AS id FROM trip_contacts tc
     JOIN contacts c ON c.id = tc.contact_id
     WHERE tc.trip_id = ? AND c.status = 'ACCEPTEE' AND c.contact_user_id IS NOT NULL`,
    tripId,
  ).map((r) => r.id);
}

function tripView(t) {
  const contacts = all(
    `SELECT c.id, c.name, c.phone, c.status, c.contact_user_id IS NOT NULL AS has_account
     FROM trip_contacts tc JOIN contacts c ON c.id = tc.contact_id WHERE tc.trip_id = ?`,
    t.id,
  ).map((c) => ({ ...c, has_account: !!c.has_account }));
  return {
    id: t.id,
    dest: { label: t.dest_label, lat: t.dest_lat, lng: t.dest_lng },
    start: t.start_lat != null ? { lat: t.start_lat, lng: t.start_lng } : null,
    mode: t.mode,
    kind: t.kind || 'trajet',
    group_id: t.group_id || null,
    options: t.options ? JSON.parse(t.options) : {},
    route: t.route ? JSON.parse(t.route) : [],
    distance_m: t.distance_m,
    duration_s: t.duration_s,
    eta: t.eta,
    status: t.status,
    safety: t.safety,
    end_reason: t.end_reason,
    started_at: t.started_at,
    ended_at: t.ended_at,
    share_until: t.share_until,
    share_active: !!t.share_active,
    share_url: `${PUBLIC_URL}/t/${t.share_token}`,
    ping: t.last_ping_at ? { at: t.last_ping_at, from: t.last_ping_from } : null,
    reassured_at: t.last_reassure_at || null,
    last:
      t.last_at != null
        ? { lat: t.last_lat, lng: t.last_lng, acc: t.last_acc, speed: t.last_speed, battery: t.last_battery, at: t.last_at }
        : null,
    contacts,
  };
}

const openAnomaly = (tripId) =>
  get(`SELECT * FROM anomalies WHERE trip_id = ? AND status = 'EN_ATTENTE' ORDER BY id DESC LIMIT 1`, tripId) || null;
const openAlerts = (tripId, { includeSilent = true } = {}) =>
  all(
    `SELECT * FROM alerts WHERE trip_id = ? AND resolved_at IS NULL ${includeSilent ? '' : "AND type != 'CONTRAINTE' AND hidden_from_owner = 0"} ORDER BY id`,
    tripId,
  );

// Duress PIN: from now on the open alerts no longer show on the traveller's phone.
const hideAlertsFromOwner = (tripId) => run('UPDATE alerts SET hidden_from_owner = 1 WHERE trip_id = ? AND resolved_at IS NULL', tripId);

function ownTrip(req) {
  const t = get('SELECT * FROM trips WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  if (!t) fail(404, 'trajet_introuvable');
  return t;
}

function canFollow(userId, tripId) {
  return !!get(
    `SELECT 1 FROM trip_contacts tc JOIN contacts c ON c.id = tc.contact_id
     WHERE tc.trip_id = ? AND c.contact_user_id = ? AND c.status = 'ACCEPTEE'`,
    tripId,
    userId,
  );
}

function recentTrail(tripId, n = 300) {
  return all('SELECT lat, lng, at FROM positions WHERE trip_id = ? ORDER BY at DESC LIMIT ?', tripId, n)
    .reverse()
    .map((p) => [p.lat, p.lng]);
}

// Live data for the traveller, a follower, or the public tracking page.
// Medical ID shown to the contacts only during an alert, and only if the traveller allows it.
function medicalFor(t) {
  if (!openAlerts(t.id).length) return {};
  const u = get('SELECT medical, share_medical FROM users WHERE id = ?', t.user_id);
  return u?.share_medical && u.medical ? { medical: JSON.parse(u.medical) } : {};
}

function liveView(t, { forOwner = false } = {}) {
  const owner = get('SELECT id, name, phone FROM users WHERE id = ?', t.user_id);
  const media = all(`SELECT id, kind, mime, created_at FROM media WHERE trip_id = ? ORDER BY id`, t.id);
  const trip = tripView(t);
  const duress = !forOwner && openAlerts(t.id).some((x) => x.type === 'CONTRAINTE');
  if (duress) trip.safety = 'ALERTE';
  return {
    trip,
    traveler: owner,
    trail: recentTrail(t.id),
    anomaly: openAnomaly(t.id),
    alerts: openAlerts(t.id, { includeSilent: !forOwner }),
    media,
    ...(duress ? { duress: true } : {}),
    ...(!forOwner ? medicalFor(t) : {}),
    server_time: now(),
    rules: RULES,
  };
}

function createAlert(t, type, anomalyId, latV, lngV, { silent = false } = {}) {
  const useLat = latV ?? t.last_lat;
  const useLng = lngV ?? t.last_lng;
  const posAt = latV != null ? now() : t.last_at;
  const r = run(
    `INSERT INTO alerts (trip_id, user_id, type, anomaly_id, lat, lng, pos_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    t.id,
    t.user_id,
    type,
    anomalyId,
    useLat,
    useLng,
    posAt,
    now(),
  );
  if (!silent) run(`UPDATE trips SET safety = 'ALERTE' WHERE id = ?`, t.id);
  const traveler = get('SELECT name, phone, medical, share_medical FROM users WHERE id = ?', t.user_id);
  const data = {
    alert_id: Number(r.lastInsertRowid),
    trip_id: t.id,
    type,
    traveler: traveler.name,
    phone: traveler.phone,
    lat: useLat,
    lng: useLng,
    pos_at: posAt,
    share_url: `${PUBLIC_URL}/t/${t.share_token}`,
    medical: traveler.share_medical && traveler.medical ? JSON.parse(traveler.medical) : null,
  };
  notify(followerIds(t.id), 'alerte', data);
  if (!silent) notify([t.user_id], 'alerte_envoyee', data);
  hooks.onAlert?.(t, data);
  return data;
}

function refreshSafety(tripId) {
  if (openAlerts(tripId, { includeSilent: false }).length) run(`UPDATE trips SET safety = 'ALERTE' WHERE id = ?`, tripId);
  else if (openAnomaly(tripId)) run(`UPDATE trips SET safety = 'VERIFICATION' WHERE id = ?`, tripId);
  else run(`UPDATE trips SET safety = 'OK' WHERE id = ?`, tripId);
}

function endTrip(t, reason) {
  tx(() => {
    run(
      `UPDATE trips SET status = 'TERMINE', end_reason = ?, ended_at = ?, share_active = 0 WHERE id = ?`,
      reason,
      now(),
      t.id,
    );
    // Ending the trip answers any pending check: the traveller is responsive.
    run(`UPDATE anomalies SET status = 'EN_SECURITE', answered_at = ? WHERE trip_id = ? AND status = 'EN_ATTENTE'`, now(), t.id);
    if (reason === 'ARRIVE') run(`UPDATE alerts SET resolved_at = ? WHERE trip_id = ? AND resolved_at IS NULL`, now(), t.id);
    refreshSafety(t.id);
    const traveler = get('SELECT name FROM users WHERE id = ?', t.user_id);
    const kind = reason === 'ARRIVE' ? 'arrive' : reason === 'EXPIRE' ? 'partage_expire' : 'trajet_termine';
    notify(followerIds(t.id), kind, { trip_id: t.id, traveler: traveler.name, dest: t.dest_label });
    // Group trip: tell the other members when someone has arrived.
    if (t.group_id && reason === 'ARRIVE') {
      const g = get('SELECT * FROM groups WHERE id = ?', t.group_id);
      if (g) {
        const others = [g.owner_id, ...all(`SELECT user_id FROM group_members WHERE group_id = ? AND status = 'MEMBRE'`, g.id).map((m) => m.user_id)].filter((id) => id !== t.user_id);
        notify(others, 'groupe_arrive', { group_id: g.id, group: g.name, traveler: traveler.name });
      }
    }
    if (reason === 'EXPIRE') notify([t.user_id], 'partage_expire', { trip_id: t.id, dest: t.dest_label });
  });
}

// ---------- health ----------
app.get('/health', (_req, res) => res.json({ ok: true, time: now() }));
app.get('/config', (_req, res) => res.json({ rules: RULES, public_url: PUBLIC_URL }));

// ---------- accounts ----------
app.post(
  '/auth/register',
  wrap((req, res) => {
    limit('reg:' + clientIp(req), 10, 3600e3);
    const name = str(req.body.name, { max: 60, required: true });
    const email = normEmail(str(req.body.email, { max: 120, required: true }));
    const phone = str(req.body.phone, { max: 30 });
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!isEmail(email)) fail(400, 'email_invalide');
    if (password.length < 8) fail(400, 'mot_de_passe_court');
    if (get('SELECT 1 FROM users WHERE email = ?', email)) fail(409, 'email_deja_utilise');
    let token;
    const user = tx(() => {
      const r = run(
        'INSERT INTO users (email, name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
        email,
        name,
        phone,
        hashPassword(password),
        now(),
      );
      const id = Number(r.lastInsertRowid);
      token = openSession(id);
      // People who already added this email as a trusted contact now get the invitation.
      const pending = all(
        `SELECT c.id, c.owner_id, u.name AS owner_name FROM contacts c JOIN users u ON u.id = c.owner_id
         WHERE c.email = ? AND c.contact_user_id IS NULL AND c.owner_id != ?`,
        email,
        id,
      );
      for (const c of pending) {
        run(`UPDATE contacts SET contact_user_id = ?, status = 'EN_ATTENTE' WHERE id = ?`, id, c.id);
        notify([id], 'invitation', { contact_id: c.id, from: c.owner_name });
      }
      return get('SELECT * FROM users WHERE id = ?', id);
    });
    res.status(201).json({ token, user: publicUser(user) });
  }),
);

app.post(
  '/auth/login',
  wrap((req, res) => {
    limit('login:' + clientIp(req), 20, 900e3);
    const email = normEmail(str(req.body.email, { max: 120, required: true }));
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = get('SELECT * FROM users WHERE email = ?', email);
    if (!user || !checkPassword(password, user.password_hash)) fail(401, 'identifiants_incorrects');
    const token = openSession(user.id);
    res.json({ token, user: publicUser(user) });
  }),
);

app.post('/auth/logout', auth, (req, res) => {
  run('DELETE FROM sessions WHERE token = ?', tokenHash(req.token));
  res.json({ ok: true });
});

app.get('/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

app.patch(
  '/me',
  auth,
  wrap((req, res) => {
    const name = str(req.body.name, { max: 60 }) ?? req.user.name;
    const phone = req.body.phone !== undefined ? str(req.body.phone, { max: 30 }) : req.user.phone;
    run('UPDATE users SET name = ?, phone = ? WHERE id = ?', name, phone, req.user.id);
    res.json({ user: publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)) });
  }),
);

app.delete('/me', auth, (req, res) => {
  // Delete the account's photos and recordings from the disk too (the rows go with the account).
  for (const m of all('SELECT file FROM media WHERE user_id = ?', req.user.id)) {
    fs.rm(path.join(DATA_DIR, 'media', path.basename(m.file)), { force: true }, () => {});
  }
  run('DELETE FROM users WHERE id = ?', req.user.id);
  res.json({ ok: true });
});

// ---------- trusted contacts ----------
const contactView = (c) => ({
  id: c.id,
  name: c.name,
  phone: c.phone,
  email: c.email,
  status: c.status,
  has_account: c.contact_user_id != null,
});

app.get('/contacts', auth, (req, res) => {
  res.json({ contacts: all('SELECT * FROM contacts WHERE owner_id = ? ORDER BY name COLLATE NOCASE', req.user.id).map(contactView) });
});

app.post(
  '/contacts',
  auth,
  wrap((req, res) => {
    const name = str(req.body.name, { max: 60, required: true });
    const phone = str(req.body.phone, { max: 30 });
    const email = normEmail(str(req.body.email, { max: 120 }));
    // Alerts are delivered inside SafeTrip, so the contact is identified by their account email.
    if (!email) fail(400, 'email_requis');
    if (!isEmail(email)) fail(400, 'email_invalide');
    if (email && email === req.user.email) fail(400, 'pas_soi_meme');
    if (email && get('SELECT 1 FROM contacts WHERE owner_id = ? AND email = ?', req.user.id, email)) fail(409, 'contact_existe');
    const linked = email ? get('SELECT id FROM users WHERE email = ?', email) : null;
    const r = run(
      'INSERT INTO contacts (owner_id, name, phone, email, contact_user_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      req.user.id,
      name,
      phone,
      email,
      linked ? linked.id : null,
      'EN_ATTENTE',
      now(),
    );
    const id = Number(r.lastInsertRowid);
    if (linked) notify([linked.id], 'invitation', { contact_id: id, from: req.user.name });
    res.status(201).json({ contact: contactView(get('SELECT * FROM contacts WHERE id = ?', id)) });
  }),
);

app.patch(
  '/contacts/:id',
  auth,
  wrap((req, res) => {
    const c = get('SELECT * FROM contacts WHERE id = ? AND owner_id = ?', Number(req.params.id), req.user.id);
    if (!c) fail(404, 'contact_introuvable');
    const name = str(req.body.name, { max: 60 }) ?? c.name;
    const phone = req.body.phone !== undefined ? str(req.body.phone, { max: 30 }) : c.phone;
    run('UPDATE contacts SET name = ?, phone = ? WHERE id = ?', name, phone, c.id);
    res.json({ contact: contactView(get('SELECT * FROM contacts WHERE id = ?', c.id)) });
  }),
);

app.delete('/contacts/:id', auth, (req, res) => {
  run('DELETE FROM contacts WHERE id = ? AND owner_id = ?', Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

// Invitations: people who added me as their trusted contact.
app.get('/invitations', auth, (req, res) => {
  const rows = all(
    `SELECT c.id, c.status, c.created_at, u.name AS from_name, u.phone AS from_phone, u.email AS from_email
     FROM contacts c JOIN users u ON u.id = c.owner_id
     WHERE c.contact_user_id = ? ORDER BY c.status = 'EN_ATTENTE' DESC, c.created_at DESC`,
    req.user.id,
  );
  res.json({ invitations: rows });
});

app.post(
  '/invitations/:id/:answer',
  auth,
  wrap((req, res) => {
    const answer = req.params.answer;
    if (!['accepter', 'refuser'].includes(answer)) fail(404, 'introuvable');
    const c = get('SELECT * FROM contacts WHERE id = ? AND contact_user_id = ?', Number(req.params.id), req.user.id);
    if (!c) fail(404, 'invitation_introuvable');
    const status = answer === 'accepter' ? 'ACCEPTEE' : 'REFUSEE';
    run('UPDATE contacts SET status = ? WHERE id = ?', status, c.id);
    notify([c.owner_id], 'invitation_reponse', { contact_id: c.id, name: req.user.name, status });
    res.json({ ok: true, status });
  }),
);

// ---------- favourite places ----------
app.get('/favorites', auth, (req, res) => {
  res.json({ favorites: all('SELECT id, label, address, lat, lng, icon FROM favorites WHERE user_id = ? ORDER BY id', req.user.id) });
});

app.post(
  '/favorites',
  auth,
  wrap((req, res) => {
    const label = str(req.body.label, { max: 40, required: true });
    const address = str(req.body.address, { max: 300 });
    const icon = str(req.body.icon, { max: 20 });
    const r = run(
      'INSERT INTO favorites (user_id, label, address, lat, lng, icon, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      req.user.id,
      label,
      address,
      lat(req.body.lat),
      lng(req.body.lng),
      icon,
      now(),
    );
    res.status(201).json({ favorite: get('SELECT id, label, address, lat, lng, icon FROM favorites WHERE id = ?', Number(r.lastInsertRowid)) });
  }),
);

app.delete('/favorites/:id', auth, (req, res) => {
  run('DELETE FROM favorites WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

// ---------- maps ----------
app.get(
  '/geo/search',
  auth,
  wrap(async (req, res) => {
    const q = str(req.query.q, { max: 120, required: true });
    if (q.length < 3) return res.json({ results: [] });
    const results = await geo.search(q, lat(req.query.lat, false), lng(req.query.lng, false));
    res.json({ results });
  }),
);

app.get(
  '/geo/reverse',
  wrap(async (req, res) => {
    limit('geo:' + clientIp(req), 300, 3600e3); // public (used by the emergency screens without an account)
    res.json(await geo.reverse(lat(req.query.lat), lng(req.query.lng)));
  }),
);

app.post(
  '/geo/route',
  auth,
  wrap(async (req, res) => {
    const mode = str(req.body.mode, { max: 20 }) || 'pied';
    if (!geo.MODE_PROFILE[mode]) fail(400, 'mode_invalide');
    const from = [lat(req.body.from?.lat), lng(req.body.from?.lng)];
    const to = [lat(req.body.to?.lat), lng(req.body.to?.lng)];
    const r = req.body.safe ? await geo.safeRoute(from, to, mode) : await geo.route(from, to, mode);
    res.json(r);
  }),
);

// ---------- trips ----------
app.post(
  '/trips',
  auth,
  wrap(async (req, res) => {
    if (get(`SELECT 1 FROM trips WHERE user_id = ? AND status = 'EN_COURS'`, req.user.id)) fail(409, 'trajet_deja_en_cours');
    // kind: 'trajet' (to a destination), 'minuterie' (check-in timer, no destination), 'groupe' (trip inside a group)
    const kind = ['trajet', 'minuterie', 'groupe'].includes(req.body.kind) ? req.body.kind : 'trajet';
    const sLat = lat(req.body.start?.lat);
    const sLng = lng(req.body.start?.lng);
    const isTimer = kind === 'minuterie';
    const destLabel = isTimer ? str(req.body.dest?.label, { max: 200 }) || 'Minuterie' : str(req.body.dest?.label, { max: 200, required: true });
    const dLat = isTimer ? sLat : lat(req.body.dest?.lat);
    const dLng = isTimer ? sLng : lng(req.body.dest?.lng);
    const opts = req.body.options && typeof req.body.options === 'object' ? req.body.options : {};
    const options = {
      safeRoute: !!opts.safeRoute,
      crash: !!opts.crash,
      record: ['off', 'audio', 'video'].includes(opts.record) ? opts.record : 'off',
      volunteers: !!opts.volunteers,
      plate: !!opts.plate,
    };
    let groupId = null;
    if (kind === 'groupe') {
      groupId = num(req.body.group_id);
      const okGroup = get(
        `SELECT 1 FROM groups g WHERE g.id = ? AND g.closed_at IS NULL AND (g.owner_id = ? OR EXISTS
           (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ? AND m.status = 'MEMBRE'))`,
        groupId, req.user.id, req.user.id,
      );
      if (!okGroup) fail(403, 'groupe_introuvable');
    }
    const mode = str(req.body.mode, { max: 20 }) || 'pied';
    if (!geo.MODE_PROFILE[mode]) fail(400, 'mode_invalide');
    const marginMin = num(req.body.margin_min ?? 0, { min: 0, max: 120 });
    // The traveller may set the trip duration themselves (minutes); otherwise we use the route's.
    const customMin = num(req.body.duration_min, { required: false, min: 1, max: 600 });
    const contactIds = Array.isArray(req.body.contact_ids) ? req.body.contact_ids.map(Number).filter(Number.isInteger) : [];
    const own = contactIds.length
      ? all(`SELECT id FROM contacts WHERE owner_id = ? AND id IN (${contactIds.map(() => '?').join(',')})`, req.user.id, ...contactIds)
      : [];
    if (!own.length) fail(400, 'choisir_un_contact');

    let r;
    if (isTimer) {
      if (!customMin) fail(400, 'duree_requise');
      r = { points: [], distance_m: 0, duration_s: customMin * 60 };
    } else {
      try {
        r = options.safeRoute ? await geo.safeRoute([sLat, sLng], [dLat, dLng], mode) : await geo.route([sLat, sLng], [dLat, dLng], mode);
      } catch (e) {
        if (e.status === 404) fail(422, 'itineraire_introuvable');
        fail(502, 'service_carte_indisponible');
      }
    }
    const t0 = now();
    const durationS = customMin ? customMin * 60 : r.duration_s;
    const eta = t0 + Math.round(durationS * 1000) + marginMin * 60e3;
    const shareUntil = eta + RULES.shareExtraMin * 60e3;
    const token = newToken(12);
    const id = tx(() => {
      const ins = run(
        `INSERT INTO trips (user_id, dest_label, dest_lat, dest_lng, start_lat, start_lng, mode, route, distance_m, duration_s,
          eta, status, started_at, share_token, share_until, last_lat, last_lng, last_at, kind, group_id, options)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EN_COURS', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        req.user.id, destLabel, dLat, dLng, sLat, sLng, mode, JSON.stringify(r.points), r.distance_m, durationS,
        eta, t0, token, shareUntil, sLat, sLng, t0, kind, groupId, JSON.stringify(options),
      );
      const tid = Number(ins.lastInsertRowid);
      const stmt = db.prepare('INSERT INTO trip_contacts (trip_id, contact_id) VALUES (?, ?)');
      for (const c of own) stmt.run(tid, c.id);
      run('INSERT INTO positions (trip_id, lat, lng, acc, at) VALUES (?, ?, ?, ?, ?)', tid, sLat, sLng, null, t0);
      return tid;
    });
    const t = get('SELECT * FROM trips WHERE id = ?', id);
    notify(followerIds(id), 'trajet_demarre', { trip_id: id, traveler: req.user.name, dest: destLabel, eta });
    res.status(201).json(liveView(t, { forOwner: true }));
  }),
);

app.get('/trips', auth, (req, res) => {
  const rows = all(
    `SELECT t.*,
       (SELECT COUNT(*) FROM anomalies a WHERE a.trip_id = t.id) AS n_anomalies,
       (SELECT COUNT(*) FROM alerts al WHERE al.trip_id = t.id) AS n_alerts
     FROM trips t WHERE t.user_id = ? ORDER BY t.started_at DESC LIMIT 100`,
    req.user.id,
  );
  res.json({
    trips: rows.map((t) => {
      const v = tripView(t);
      delete v.route;
      return { ...v, n_anomalies: t.n_anomalies, n_alerts: t.n_alerts };
    }),
  });
});

app.get('/trips/active', auth, (req, res) => {
  const t = get(`SELECT * FROM trips WHERE user_id = ? AND status = 'EN_COURS' ORDER BY id DESC LIMIT 1`, req.user.id);
  res.json(t ? liveView(t, { forOwner: true }) : { trip: null });
});

// Full detail of one of my trips (history).
app.get(
  '/trips/:id',
  auth,
  wrap((req, res) => {
    const t = ownTrip(req);
    const positions = all('SELECT lat, lng FROM positions WHERE trip_id = ? ORDER BY at', t.id);
    const step = Math.max(1, Math.ceil(positions.length / 400));
    res.json({
      trip: tripView(t),
      trail: positions.filter((_, i) => i % step === 0).map((p) => [p.lat, p.lng]),
      anomalies: all('SELECT * FROM anomalies WHERE trip_id = ? ORDER BY id', t.id),
      alerts: all(`SELECT * FROM alerts WHERE trip_id = ? ${t.status === 'EN_COURS' ? "AND type != 'CONTRAINTE' AND hidden_from_owner = 0" : ''} ORDER BY id`, t.id),
      media: all('SELECT id, kind, mime, created_at FROM media WHERE trip_id = ? ORDER BY id', t.id),
    });
  }),
);

// Live view: the traveller, or a follower who accepted (RG1).
app.get(
  '/trips/:id/live',
  auth,
  wrap((req, res) => {
    const t = get('SELECT * FROM trips WHERE id = ?', Number(req.params.id));
    if (!t) fail(404, 'trajet_introuvable');
    const isOwner = t.user_id === req.user.id;
    if (!isOwner && !canFollow(req.user.id, t.id)) fail(403, 'acces_refuse');
    if (!isOwner && !t.share_active) {
      return res.json({ trip: { id: t.id, status: t.status, end_reason: t.end_reason, share_active: false, dest: { label: t.dest_label } }, ended: true });
    }
    res.json(liveView(t, { forOwner: isOwner }));
  }),
);

// GPS position published every few seconds (RG6: only while the trip is running and shared).
app.post(
  '/trips/:id/position',
  auth,
  wrap((req, res) => {
    const t = ownTrip(req);
    if (t.status !== 'EN_COURS' || !t.share_active) fail(409, 'trajet_non_actif');
    const p = {
      lat: lat(req.body.lat),
      lng: lng(req.body.lng),
      acc: num(req.body.acc, { required: false, min: 0 }),
      speed: num(req.body.speed, { required: false }),
      battery: num(req.body.battery, { required: false, min: 0, max: 1 }),
      at: Math.min(now(), num(req.body.at, { required: false }) ?? now()),
    };
    run(
      `UPDATE trips SET last_lat = ?, last_lng = ?, last_acc = ?, last_speed = ?, last_battery = ?, last_at = ? WHERE id = ?`,
      p.lat, p.lng, p.acc, p.speed, p.battery, p.at, t.id,
    );
    run('INSERT INTO positions (trip_id, lat, lng, acc, at) VALUES (?, ?, ?, ?, ?)', t.id, p.lat, p.lng, p.acc, p.at);
    const fresh = get('SELECT * FROM trips WHERE id = ?', t.id);
    res.json({
      ok: true,
      safety: fresh.safety,
      anomaly: openAnomaly(t.id),
      alerts: openAlerts(t.id, { includeSilent: false }),
      eta: fresh.eta,
      ping: fresh.last_ping_at ? { at: fresh.last_ping_at, from: fresh.last_ping_from } : null,
      reassured_at: fresh.last_reassure_at || null,
    });
  }),
);

// The phone detected something unusual: start the 60 s "Are you safe?" check (RG3).
app.post(
  '/trips/:id/anomaly',
  auth,
  wrap((req, res) => {
    const t = ownTrip(req);
    if (t.status !== 'EN_COURS') fail(409, 'trajet_non_actif');
    const type = str(req.body.type, { max: 12, required: true });
    if (!['DETOUR', 'ARRET', 'RETARD', 'VITESSE', 'ACCIDENT'].includes(type)) fail(400, 'type_invalide');
    const existing = openAnomaly(t.id);
    if (existing) return res.json({ anomaly: existing });
    const t0 = now();
    const r = run(
      `INSERT INTO anomalies (trip_id, type, value, lat, lng, created_at, deadline) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      t.id, type, num(req.body.value, { required: false }), lat(req.body.lat, false), lng(req.body.lng, false),
      t0, t0 + (type === 'ACCIDENT' ? RULES.accidentTimeoutSec : RULES.confirmTimeoutSec) * 1000,
    );
    refreshSafety(t.id);
    res.status(201).json({ anomaly: get('SELECT * FROM anomalies WHERE id = ?', Number(r.lastInsertRowid)) });
  }),
);

app.post(
  '/anomalies/:id/respond',
  auth,
  wrap((req, res) => {
    const a = get(
      `SELECT a.*, t.user_id FROM anomalies a JOIN trips t ON t.id = a.trip_id WHERE a.id = ? AND t.user_id = ?`,
      Number(req.params.id),
      req.user.id,
    );
    if (!a) fail(404, 'anomalie_introuvable');
    const answer = str(req.body.answer, { max: 20, required: true });
    if (!['EN_SECURITE', 'AIDE'].includes(answer)) fail(400, 'reponse_invalide');
    const t = get('SELECT * FROM trips WHERE id = ?', a.trip_id);
    if (answer === 'EN_SECURITE') {
      const pin = checkPin(req.user, req.body.pin);
      if (pin === 'bad') fail(403, 'code_incorrect');
      if (pin === 'duress') {
        // Looks like "I'm OK" on the phone; the contacts get a silent alert.
        tx(() => {
          if (a.status === 'EN_ATTENTE') run('UPDATE anomalies SET status = ?, answered_at = ? WHERE id = ?', 'EN_SECURITE', now(), a.id);
          createAlert(t, 'CONTRAINTE', a.id, lat(req.body.lat, false), lng(req.body.lng, false), { silent: true });
          hideAlertsFromOwner(t.id);
          refreshSafety(t.id);
        });
        return res.json({ ok: true, status: 'EN_SECURITE' });
      }
    }
    if (a.status !== 'EN_ATTENTE') return res.json({ ok: true, status: a.status, late: true });
    let alert = null;
    tx(() => {
      run('UPDATE anomalies SET status = ?, answered_at = ? WHERE id = ?', answer, now(), a.id);
      if (answer === 'AIDE') alert = createAlert(t, 'AIDE', a.id, lat(req.body.lat, false), lng(req.body.lng, false));
      refreshSafety(t.id);
    });
    res.json({ ok: true, status: answer, alert });
  }),
);

// Manual SOS (RG5): contacts are notified immediately with the last known position.
app.post(
  '/trips/:id/sos',
  auth,
  wrap((req, res) => {
    const t = ownTrip(req);
    if (t.status !== 'EN_COURS') fail(409, 'trajet_non_actif');
    const alert = tx(() => createAlert(t, 'SOS', null, lat(req.body.lat, false), lng(req.body.lng, false)));
    res.status(201).json({ alert });
  }),
);

// "I'm safe now": close open alerts and tell the contacts.
app.post(
  '/trips/:id/resolve',
  auth,
  wrap((req, res) => {
    const t = ownTrip(req);
    const pin = checkPin(req.user, req.body.pin);
    if (pin === 'bad') fail(403, 'code_incorrect');
    if (pin === 'duress') {
      // Pretend the alert is cancelled: the phone shows everything as normal, while the
      // alerts stay open for the contacts, flagged as duress.
      tx(() => {
        createAlert(t, 'CONTRAINTE', null, lat(req.body.lat, false), lng(req.body.lng, false), { silent: true });
        hideAlertsFromOwner(t.id);
        refreshSafety(t.id);
      });
      return res.json({ ok: true });
    }
    tx(() => {
      run('UPDATE alerts SET resolved_at = ? WHERE trip_id = ? AND resolved_at IS NULL', now(), t.id);
      refreshSafety(t.id);
      notify(followerIds(t.id), 'alerte_levee', { trip_id: t.id, traveler: req.user.name });
    });
    res.json({ ok: true });
  }),
);

// Add time to the planned arrival (avoids a false "late" alert).
app.post(
  '/trips/:id/extend',
  auth,
  wrap((req, res) => {
    const t = ownTrip(req);
    if (t.status !== 'EN_COURS') fail(409, 'trajet_non_actif');
    const minutes = num(req.body.minutes, { min: 1, max: 120 });
    const eta = Math.max(t.eta, now()) + minutes * 60e3;
    run('UPDATE trips SET eta = ?, share_until = MAX(share_until, ?) WHERE id = ?', eta, eta + RULES.shareExtraMin * 60e3, t.id);
    notify(followerIds(t.id), 'eta_modifiee', { trip_id: t.id, traveler: req.user.name, eta });
    res.json({ eta });
  }),
);

app.post(
  '/trips/:id/end',
  auth,
  wrap((req, res) => {
    const t = ownTrip(req);
    if (t.status !== 'EN_COURS') return res.json({ ok: true });
    const reason = req.body.reason === 'ARRIVE' ? 'ARRIVE' : 'MANUEL';
    endTrip(t, reason);
    res.json({ ok: true, trip: tripView(get('SELECT * FROM trips WHERE id = ?', t.id)) });
  }),
);

// New route from the current position (after a confirmed detour).
app.post(
  '/trips/:id/reroute',
  auth,
  wrap(async (req, res) => {
    const t = ownTrip(req);
    if (t.status !== 'EN_COURS') fail(409, 'trajet_non_actif');
    const from = [lat(req.body.lat), lng(req.body.lng)];
    let r;
    try {
      r = await geo.route(from, [t.dest_lat, t.dest_lng], t.mode);
    } catch {
      fail(502, 'service_carte_indisponible');
    }
    // Keep the planned arrival unless the new route makes it impossible.
    const eta = Math.max(t.eta, now() + Math.round(r.duration_s * 1000));
    run('UPDATE trips SET route = ?, distance_m = ?, eta = ?, share_until = MAX(share_until, ?) WHERE id = ?',
      JSON.stringify(r.points), r.distance_m, eta, eta + RULES.shareExtraMin * 60e3, t.id);
    if (eta !== t.eta) notify(followerIds(t.id), 'eta_modifiee', { trip_id: t.id, traveler: req.user.name, eta });
    res.json({ route: r.points, distance_m: r.distance_m, eta });
  }),
);

// A follower asks "Are you OK?" (in-app message to the traveller).
app.post(
  '/trips/:id/ping',
  auth,
  wrap((req, res) => {
    const t = get('SELECT * FROM trips WHERE id = ?', Number(req.params.id));
    if (!t || !canFollow(req.user.id, t.id) || t.status !== 'EN_COURS') fail(404, 'trajet_introuvable');
    run('UPDATE trips SET last_ping_at = ?, last_ping_from = ? WHERE id = ?', now(), req.user.name, t.id);
    notify([t.user_id], 'demande_nouvelles', { trip_id: t.id, from: req.user.name });
    res.json({ ok: true });
  }),
);

// The traveller answers "All good" (in-app message to every follower).
app.post(
  '/trips/:id/reassure',
  auth,
  wrap((req, res) => {
    const t = ownTrip(req);
    if (t.status !== 'EN_COURS') fail(409, 'trajet_non_actif');
    run('UPDATE trips SET last_reassure_at = ? WHERE id = ?', now(), t.id);
    notify(followerIds(t.id), 'rassure', { trip_id: t.id, traveler: req.user.name });
    res.json({ ok: true });
  }),
);

// Trips I follow (people who added me and whose invitation I accepted).
app.get('/following', auth, (req, res) => {
  const rows = all(
    `SELECT DISTINCT t.* FROM trips t
     JOIN trip_contacts tc ON tc.trip_id = t.id
     JOIN contacts c ON c.id = tc.contact_id
     WHERE c.contact_user_id = ? AND c.status = 'ACCEPTEE' AND t.status = 'EN_COURS' AND t.share_active = 1
     ORDER BY t.started_at DESC`,
    req.user.id,
  );
  res.json({
    trips: rows.map((t) => {
      const v = tripView(t);
      delete v.route;
      if (openAlerts(t.id).some((x) => x.type === 'CONTRAINTE')) v.safety = 'ALERTE';
      const u = get('SELECT name, phone FROM users WHERE id = ?', t.user_id);
      return { ...v, traveler: u };
    }),
  });
});

// ---------- in-app notifications ----------
app.get('/notifications', auth, (req, res) => {
  const after = Number(req.query.after || 0);
  const rows = all(
    'SELECT id, kind, data, created_at, read FROM notifications WHERE user_id = ? AND id > ? ORDER BY id DESC LIMIT 50',
    req.user.id,
    after,
  ).map((n) => ({ ...n, data: JSON.parse(n.data), read: !!n.read }));
  const unread = get('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0', req.user.id).n;
  res.json({ notifications: rows, unread });
});

app.post('/notifications/read', auth, (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE user_id = ?', req.user.id);
  res.json({ ok: true });
});

// ---------- public tracking link (for contacts without the app) ----------
function publicTrip(token) {
  const t = get('SELECT * FROM trips WHERE share_token = ?', String(token).slice(0, 40));
  if (!t) return null;
  return t;
}

const TRACK_CSP =
  "default-src 'none'; script-src 'unsafe-inline' https://unpkg.com; style-src 'unsafe-inline' https://unpkg.com; img-src 'self' data: https://unpkg.com; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
app.get('/t/:token', (req, res) => {
  const t = publicTrip(req.params.token);
  res.set('Cache-Control', 'no-store');
  res.set('Content-Security-Policy', TRACK_CSP);
  res.type('html').send(trackPage(t ? req.params.token : null));
});

app.get('/t/:token/data', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const t = publicTrip(req.params.token);
  if (!t) return res.status(404).json({ error: 'introuvable' });
  const owner = get('SELECT name, phone FROM users WHERE id = ?', t.user_id);
  if (!t.share_active) {
    return res.json({ active: false, status: t.status, end_reason: t.end_reason, traveler: owner.name, dest: t.dest_label, ended_at: t.ended_at });
  }
  // Anyone holding the link can open it: only send what the tracking page shows (no contact
  // list, no recordings, no medical ID).
  const v = liveView(t);
  const { contacts, options, group_id, share_url, ...trip } = v.trip;
  res.json({ active: true, trip, trail: v.trail, anomaly: v.anomaly, alerts: v.alerts, traveler: owner, server_time: v.server_time });
});

// ---------- background checks (every 5 s) ----------
function tick() {
  const t0 = now();
  // RG4: no answer within 60 s -> alert the trusted contacts.
  for (const a of all(`SELECT * FROM anomalies WHERE status = 'EN_ATTENTE' AND deadline < ?`, t0)) {
    try {
      tx(() => {
        run(`UPDATE anomalies SET status = 'SANS_REPONSE', answered_at = ? WHERE id = ?`, t0, a.id);
        const t = get('SELECT * FROM trips WHERE id = ?', a.trip_id);
        if (t && t.status === 'EN_COURS') createAlert(t, 'SANS_REPONSE', a.id, null, null);
      });
    } catch (e) {
      console.error('tick anomaly', a.id, e);
    }
  }
  // RG2: sharing expires automatically.
  for (const t of all(`SELECT * FROM trips WHERE status = 'EN_COURS' AND share_until < ?`, t0)) {
    try {
      endTrip(t, 'EXPIRE');
    } catch (e) {
      console.error('tick expire', t.id, e);
    }
  }
}
setInterval(tick, 5000);

// Keep a local copy of useful places in Tunisia (hospitals, pharmacies, police…).
geo.startPlacesSync();

// Housekeeping: old notifications and expired sessions.
setInterval(() => {
  run('DELETE FROM notifications WHERE created_at < ?', now() - 30 * 86400e3);
  run('DELETE FROM sessions WHERE created_at < ?', now() - SESSION_MAX_AGE);
}, 3600e3).unref();

// ---------- map tiles ----------
// The app's map images come from OpenStreetMap through our server. This way the
// phone needs no API key, and we follow OSM's tile policy: we identify ourselves,
// keep a copy of each tile for 7 days, and use at most 2 connections at once.
const TILE_DIR = path.join(DATA_DIR, 'tiles');
const TILE_MAX_AGE = 7 * 86400e3;
let tileSlots = 2;
const tileQueue = [];
const takeSlot = () => (tileSlots > 0 ? (tileSlots--, Promise.resolve()) : new Promise((r) => tileQueue.push(r)));
const giveSlot = () => (tileQueue.length ? tileQueue.shift()() : tileSlots++);
const tileInflight = new Map();

async function fetchTile(z, x, y, file) {
  await takeSlot();
  try {
    const res = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, {
      headers: { 'User-Agent': 'SafeTrip/1.0 (student project, tile proxy with cache)' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error('tile ' + res.status);
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(file, buf);
    return buf;
  } finally {
    giveSlot();
  }
}

app.get(
  '/tiles/:z/:x/:y.png',
  wrap(async (req, res) => {
    const z = Number(req.params.z);
    const x = Number(req.params.x);
    const y = Number(req.params.y);
    if (![z, x, y].every(Number.isInteger) || z < 0 || z > 19 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) fail(404, 'introuvable');
    const file = path.join(TILE_DIR, String(z), String(x), `${y}.png`);
    res.set('Cache-Control', 'public, max-age=604800');
    res.type('png');
    try {
      const st = await fs.promises.stat(file);
      if (now() - st.mtimeMs < TILE_MAX_AGE) return res.sendFile(file);
    } catch {
      // not cached yet
    }
    const key = `${z}/${x}/${y}`;
    if (!tileInflight.has(key)) tileInflight.set(key, fetchTile(z, x, y, file).finally(() => tileInflight.delete(key)));
    try {
      res.send(await tileInflight.get(key));
    } catch {
      // Serve an old copy if we have one, otherwise fail.
      if (fs.existsSync(file)) return res.sendFile(file);
      res.status(502).end();
    }
  }),
);

// ---------- extra features (zones, places, weather, media, groups, volunteers, medical ID) ----------
require('./features').register(app, {
  auth, wrap, fail, str, num, lat, lng, all, get, run, tx, db, now, notify, followerIds, canFollow, ownTrip,
  hashPassword, hooks, PUBLIC_URL, geo, limit, clientIp,
});

// ---------- test scenarios (mock users) ----------
if (process.env.ENABLE_TEST_SCENARIOS === '1') require('./demo').register(app, { auth, wrap, fail, PORT });

// ---------- errors ----------
app.use((req, res) => res.status(404).json({ error: 'introuvable' }));
app.use((err, req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.code });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'json_invalide' });
  console.error(err);
  res.status(500).json({ error: 'erreur_serveur' });
});

app.listen(PORT, HOST, () => console.log(`SafeTrip API on ${HOST}:${PORT} (public: ${PUBLIC_URL})`));
