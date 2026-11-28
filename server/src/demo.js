// Test data and test scenarios with mock users.
//
// - resetDemo(): (re)creates the mock accounts (@safetrip.test), their contacts,
//   favourite places and a trip history.
// - Scenarios: a mock traveller (Yassine) does a scripted trip through the real API
//   (normal trip, long stop without answer, detour, SOS, help request), and a mock
//   contact (Sana) can ask "Are you OK?" on your own trip.
//
// Only active when ENABLE_TEST_SCENARIOS=1, and only usable by @safetrip.test accounts.
// Command line:  node src/demo.js reset

const crypto = require('node:crypto');
const { db, tx } = require('./db');
const geo = require('./geo');

const TEST_DOMAIN = '@safetrip.test';
const PASSWORD = 'SafeTrip2026';
const USERS = [
  { key: 'amira', name: 'Amira Ben Ali', phone: '+21620000001' },
  { key: 'sana', name: 'Sana Ben Ali', phone: '+21620000002' },
  { key: 'yassine', name: 'Yassine Trabelsi', phone: '+21620000003' },
  { key: 'mehdi', name: 'Mehdi Gharbi', phone: '+21620000004' },
  { key: 'rana', name: 'Rana Jaziri', phone: '+21620000005' },
];
const email = (key) => `${key}${TEST_DOMAIN}`;

// Places in Tunis.
const P = {
  maison: { label: 'Maison — El Menzah 6', lat: 36.8452, lng: 10.1734 },
  campus: { label: 'Campus — Université El Manar', lat: 36.8336, lng: 10.1475 },
  travail: { label: 'Travail — Lac 2', lat: 36.8476, lng: 10.2752 },
  centre: { label: 'Avenue Habib Bourguiba', lat: 36.7999, lng: 10.1866 },
  cafe: { label: 'Café — La Marsa', lat: 36.8782, lng: 10.3247 },
};

const now = () => Date.now();
const hashPassword = (pw) => {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
};

async function routeOrLine(a, b, mode = 'pied') {
  try {
    return await geo.route([a.lat, a.lng], [b.lat, b.lng], mode);
  } catch {
    const d = Math.hypot((a.lat - b.lat) * 111000, (a.lng - b.lng) * 90000);
    return { points: [[a.lat, a.lng], [b.lat, b.lng]], distance_m: d, duration_s: d / 1.3 };
  }
}

// ---------- reset / seed ----------
async function resetDemo() {
  // Fetch routes first (network), then write everything in one transaction.
  const r1 = await routeOrLine(P.campus, P.maison, 'pied');
  const r2 = await routeOrLine(P.maison, P.centre, 'voiture');
  const r3 = await routeOrLine(P.cafe, P.maison, 'voiture');

  tx(() => {
    db.prepare(`DELETE FROM users WHERE email LIKE ?`).run('%' + TEST_DOMAIN);
    const ids = {};
    const insUser = db.prepare('INSERT INTO users (email, name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?)');
    for (const u of USERS) ids[u.key] = Number(insUser.run(email(u.key), u.name, u.phone, hashPassword(PASSWORD), now() - 7 * 86400e3).lastInsertRowid);

    const insContact = db.prepare(
      'INSERT INTO contacts (owner_id, name, phone, email, contact_user_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    const contact = (owner, who, status) => {
      const u = USERS.find((x) => x.key === who);
      return Number(insContact.run(ids[owner], u.name, u.phone, email(who), ids[who], status, now() - 6 * 86400e3).lastInsertRowid);
    };
    // Amira's trusted contacts: Sana accepted, Mehdi hasn't answered yet.
    const cSana = contact('amira', 'sana', 'ACCEPTEE');
    contact('amira', 'mehdi', 'EN_ATTENTE');
    // Yassine shares his trips with Amira (accepted) and Sana (accepted).
    contact('yassine', 'amira', 'ACCEPTEE');
    contact('yassine', 'sana', 'ACCEPTEE');
    // Rana invited Amira: the invitation is waiting for Amira's answer.
    contact('rana', 'amira', 'EN_ATTENTE');
    // Sana shares her trips with Amira.
    contact('sana', 'amira', 'ACCEPTEE');

    const insFav = db.prepare('INSERT INTO favorites (user_id, label, address, lat, lng, icon, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    insFav.run(ids.amira, 'Maison', P.maison.label, P.maison.lat, P.maison.lng, 'home', now());
    insFav.run(ids.amira, 'Campus', P.campus.label, P.campus.lat, P.campus.lng, 'study', now());
    insFav.run(ids.amira, 'Travail', P.travail.label, P.travail.lat, P.travail.lng, 'work', now());

    // Amira's history: 3 finished trips.
    const insTrip = db.prepare(`INSERT INTO trips (user_id, dest_label, dest_lat, dest_lng, start_lat, start_lng, mode, route, distance_m, duration_s,
      eta, status, safety, end_reason, started_at, ended_at, share_token, share_until, share_active, last_lat, last_lng, last_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'TERMINE', 'OK', 'ARRIVE', ?, ?, ?, ?, 0, ?, ?, ?)`);
    const insPos = db.prepare('INSERT INTO positions (trip_id, lat, lng, acc, at) VALUES (?, ?, ?, ?, ?)');
    const insTC = db.prepare('INSERT INTO trip_contacts (trip_id, contact_id) VALUES (?, ?)');
    const pastTrip = (from, to, r, mode, startedAt) => {
      const dur = r.duration_s * 1000;
      const end = r.points[r.points.length - 1];
      const id = Number(
        insTrip.run(ids.amira, to.label, to.lat, to.lng, from.lat, from.lng, mode, JSON.stringify(r.points), r.distance_m, r.duration_s,
          startedAt + dur + 5 * 60e3, startedAt, startedAt + dur, crypto.randomBytes(12).toString('base64url'),
          startedAt + dur + 3600e3, end[0], end[1], startedAt + dur).lastInsertRowid,
      );
      r.points.forEach((pt, i) => insPos.run(id, pt[0], pt[1], 6, startedAt + (dur * i) / r.points.length));
      insTC.run(id, cSana);
      return { id, mid: r.points[Math.floor(r.points.length / 2)], startedAt, dur };
    };
    const day = 86400e3;
    pastTrip(P.campus, P.maison, r1, 'pied', now() - 3 * day);
    const t2 = pastTrip(P.maison, P.centre, r2, 'voiture', now() - 2 * day);
    const t3 = pastTrip(P.cafe, P.maison, r3, 'voiture', now() - 1 * day);
    // Trip 2: a long stop, confirmed "I'm OK".
    const a2 = t2.startedAt + t2.dur / 2;
    db.prepare(`INSERT INTO anomalies (trip_id, type, value, lat, lng, created_at, deadline, status, answered_at) VALUES (?, 'ARRET', 6, ?, ?, ?, ?, 'EN_SECURITE', ?)`)
      .run(t2.id, t2.mid[0], t2.mid[1], a2, a2 + 60e3, a2 + 20e3);
    // Trip 3: manual SOS, then "I'm safe now".
    const a3 = t3.startedAt + t3.dur / 2;
    db.prepare(`INSERT INTO alerts (trip_id, user_id, type, lat, lng, pos_at, created_at, resolved_at) VALUES (?, ?, 'SOS', ?, ?, ?, ?, ?)`)
      .run(t3.id, ids.amira, t3.mid[0], t3.mid[1], a3, a3, a3 + 4 * 60e3);
  });
  return USERS.map((u) => ({ name: u.name, email: email(u.key), password: PASSWORD }));
}

// ---------- scenarios ----------
const SCENARIOS = ['trajet_normal', 'arret_sans_reponse', 'detour', 'sos', 'demande_aide', 'sana_demande'];
let running = null; // { id, cancel }

function apiClient(PORT) {
  const base = `http://127.0.0.1:${PORT}`;
  return async (token, method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${method} ${path}: ${data.error || res.status}`);
    return data;
  };
}

const sleep = (ms, state) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    state.onCancel = () => {
      clearTimeout(t);
      reject(new Error('cancelled'));
    };
  });

function offsetPoint(p, metersNorth, metersEast) {
  return { lat: p.lat + metersNorth / 111000, lng: p.lng + metersEast / (111000 * Math.cos((p.lat * Math.PI) / 180)) };
}

function pointAlong(route, meters) {
  let left = meters;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i];
    const b = route[i + 1];
    const seg = Math.hypot((b[0] - a[0]) * 111000, (b[1] - a[1]) * 111000 * Math.cos((a[0] * Math.PI) / 180));
    if (left <= seg) {
      const f = seg ? left / seg : 0;
      return { lat: a[0] + (b[0] - a[0]) * f, lng: a[1] + (b[1] - a[1]) * f, done: false };
    }
    left -= seg;
  }
  const last = route[route.length - 1];
  return { lat: last[0], lng: last[1], done: true };
}

async function runScenario(id, caller, near, PORT, state) {
  const call = apiClient(PORT);
  const login = async (key) => (await call(null, 'POST', '/auth/login', { email: email(key), password: PASSWORD })).token;

  if (id === 'sana_demande') {
    // Sana asks "Are you OK?" on the caller's running trip.
    const tok = await login('sana');
    const f = await call(tok, 'GET', '/following');
    const trip = f.trips.find((x) => x.traveler.name === caller.name);
    if (!trip) throw new Error('no_trip_shared_with_sana');
    await call(tok, 'POST', `/trips/${trip.id}/ping`);
    return;
  }

  const tok = await login('yassine');
  // Make sure the caller follows Yassine (any test account can run the scenarios).
  const contacts = (await call(tok, 'GET', '/contacts')).contacts;
  let c = contacts.find((x) => x.email === caller.email);
  if (!c) c = (await call(tok, 'POST', '/contacts', { name: caller.name, email: caller.email })).contact;
  db.prepare(`UPDATE contacts SET status = 'ACCEPTEE' WHERE id = ?`).run(c.id);
  const others = contacts.filter((x) => x.status === 'ACCEPTEE' && x.id !== c.id).map((x) => x.id);

  const active = await call(tok, 'GET', '/trips/active');
  if (active.trip) await call(tok, 'POST', `/trips/${active.trip.id}/end`, { reason: 'MANUEL' });

  // A ~1.2 km walk near the caller (or in central Tunis).
  const start = near || P.centre;
  const dest = offsetPoint(start, 900, 700);
  const created = await call(tok, 'POST', '/trips', {
    dest: { label: 'Destination de test', lat: dest.lat, lng: dest.lng },
    start,
    mode: 'pied',
    margin_min: 5,
    contact_ids: [c.id, ...others],
  });
  const tripId = created.trip.id;
  let route = created.trip.route;
  let meters = 0;
  let pos = start;
  const STEP = 40; // metres per tick
  const TICK = 3000;

  const send = (p) => call(tok, 'POST', `/trips/${tripId}/position`, { lat: p.lat, lng: p.lng, acc: 6, battery: 0.62 });
  const answerPings = async () => {
    const a = await call(tok, 'GET', '/trips/active');
    const t = a.trip;
    if (t?.ping && (!t.reassured_at || t.reassured_at < t.ping.at)) await call(tok, 'POST', `/trips/${tripId}/reassure`);
  };
  const walk = async (ticks) => {
    for (let i = 0; i < ticks; i++) {
      meters += STEP;
      const p = pointAlong(route, meters);
      pos = p;
      await send(p);
      await answerPings();
      if (p.done) return true;
      await sleep(TICK, state);
    }
    return false;
  };
  const stay = async (ms) => {
    const until = now() + ms;
    while (now() < until) {
      await send(pos);
      await answerPings();
      await sleep(TICK, state);
    }
  };
  const finish = async () => {
    while (!(await walk(1)));
    await call(tok, 'POST', `/trips/${tripId}/end`, { reason: 'ARRIVE' });
  };

  await sleep(2000, state);
  switch (id) {
    case 'trajet_normal':
      await finish();
      break;
    case 'arret_sans_reponse': {
      await walk(8);
      await stay(6000);
      await call(tok, 'POST', `/trips/${tripId}/anomaly`, { type: 'ARRET', value: 5, lat: pos.lat, lng: pos.lng });
      await stay(75000); // no answer: the server alerts the contacts after 60 s
      await call(tok, 'POST', `/trips/${tripId}/resolve`);
      await finish();
      break;
    }
    case 'detour': {
      await walk(6);
      for (let i = 1; i <= 5; i++) {
        pos = offsetPoint(pos, -60, 80);
        await send(pos);
        await sleep(TICK, state);
      }
      const a = await call(tok, 'POST', `/trips/${tripId}/anomaly`, { type: 'DETOUR', value: 420, lat: pos.lat, lng: pos.lng });
      await stay(15000);
      await call(tok, 'POST', `/anomalies/${a.anomaly.id}/respond`, { answer: 'EN_SECURITE', lat: pos.lat, lng: pos.lng });
      const rr = await call(tok, 'POST', `/trips/${tripId}/reroute`, { lat: pos.lat, lng: pos.lng });
      route = rr.route;
      meters = 0;
      await finish();
      break;
    }
    case 'sos':
      await walk(8);
      await call(tok, 'POST', `/trips/${tripId}/sos`, { lat: pos.lat, lng: pos.lng });
      await stay(60000);
      await call(tok, 'POST', `/trips/${tripId}/resolve`);
      await call(tok, 'POST', `/trips/${tripId}/end`, { reason: 'MANUEL' });
      break;
    case 'demande_aide': {
      await walk(6);
      const a = await call(tok, 'POST', `/trips/${tripId}/anomaly`, { type: 'RETARD', value: 12, lat: pos.lat, lng: pos.lng });
      await stay(8000);
      await call(tok, 'POST', `/anomalies/${a.anomaly.id}/respond`, { answer: 'AIDE', lat: pos.lat, lng: pos.lng });
      await stay(60000);
      await call(tok, 'POST', `/trips/${tripId}/resolve`);
      await finish();
      break;
    }
    default:
      break;
  }
}

function register(app, { auth, wrap, fail, PORT }) {
  const testOnly = (req) => {
    if (!req.user.email.endsWith(TEST_DOMAIN)) fail(403, 'comptes_test_uniquement');
  };

  app.get('/dev/scenarios', auth, (req, res) => {
    res.json({ enabled: req.user.email.endsWith(TEST_DOMAIN), scenarios: SCENARIOS, running: running?.id || null });
  });

  app.post(
    '/dev/scenarios/:id',
    auth,
    wrap((req, res) => {
      testOnly(req);
      const id = req.params.id;
      if (!SCENARIOS.includes(id)) fail(404, 'scenario_inconnu');
      const lat = Number(req.body?.lat);
      const lng = Number(req.body?.lng);
      const near = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
      if (id !== 'sana_demande') {
        running?.state.onCancel?.();
        const state = {};
        running = { id, state };
        runScenario(id, req.user, near, PORT, state)
          .catch((e) => e.message !== 'cancelled' && console.error('scenario', id, e.message))
          .finally(() => {
            if (running?.state === state) running = null;
          });
        return res.json({ ok: true, started: id });
      }
      runScenario(id, req.user, near, PORT, {})
        .then(() => res.json({ ok: true, started: id }))
        .catch((e) => res.status(409).json({ error: e.message }));
    }),
  );

  app.post(
    '/dev/reset',
    auth,
    wrap(async (req, res) => {
      testOnly(req);
      running?.state.onCancel?.();
      running = null;
      res.json({ ok: true, accounts: await resetDemo() });
    }),
  );

  // Sana accepts invitations from test accounts automatically (after a few seconds).
  setInterval(() => {
    const sana = db.prepare('SELECT id FROM users WHERE email = ?').get(email('sana'));
    if (!sana) return;
    db.prepare(
      `UPDATE contacts SET status = 'ACCEPTEE' WHERE contact_user_id = ? AND status = 'EN_ATTENTE' AND created_at < ?
       AND owner_id IN (SELECT id FROM users WHERE email LIKE ?)`,
    ).run(sana.id, now() - 4000, '%' + TEST_DOMAIN);
  }, 5000).unref();
}

module.exports = { register, resetDemo, PASSWORD };

if (require.main === module && process.argv[2] === 'reset') {
  resetDemo()
    .then((accounts) => {
      console.table(accounts);
      process.exit(0);
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
