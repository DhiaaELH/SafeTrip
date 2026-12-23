// End-to-end tests of the SafeTrip API.
//
// Each run starts the real server (src/server.js) on a free local port, with an empty
// temporary database that is deleted at the end. Nothing touches the production server.
//
//   cd server && npm install && npm test
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const TUNIS = { lat: 36.8065, lng: 10.1815 };
let base;
let child;
let dataDir;
let db; // same SQLite file as the server, to move a deadline forward instead of waiting

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(token, method, url, body, headers = {}) {
  const res = await fetch(base + url, {
    method,
    headers: {
      ...(body && !Buffer.isBuffer(body) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body == null ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // not JSON (tracking page, media file)
  }
  return { status: res.status, data, text, headers: res.headers };
}

let n = 0;
async function newUser(name = 'Test') {
  n += 1;
  const email = `user${n}@example.test`;
  // Each account comes from its own address, so the anti-abuse limit does not block the tests.
  const r = await call(null, 'POST', '/auth/register', { name, email, password: 'motdepasse1', phone: '+21620000000' });
  assert.equal(r.status, 201);
  return { token: r.data.token, id: r.data.user.id, email, name };
}

// A traveller with one contact who accepted, and a running timer trip (no map service needed).
async function travellerWithFollower() {
  const traveller = await newUser('Amira');
  const follower = await newUser('Sana');
  const c = await call(traveller.token, 'POST', '/contacts', { name: 'Sana', email: follower.email });
  assert.equal(c.status, 201);
  await call(follower.token, 'POST', `/invitations/${c.data.contact.id}/accepter`);
  const t = await call(traveller.token, 'POST', '/trips', {
    kind: 'minuterie', start: TUNIS, duration_min: 30, contact_ids: [c.data.contact.id],
  });
  assert.equal(t.status, 201);
  return { traveller, follower, contactId: c.data.contact.id, trip: t.data.trip };
}

const kinds = async (user) => (await call(user.token, 'GET', '/notifications')).data.notifications.map((x) => x.kind);

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'safetrip-test-'));
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'src', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, PUBLIC_URL: base, RATE_LIMIT_FACTOR: '100', ENABLE_TEST_SCENARIOS: '' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/health')).ok) break;
    } catch {
      await sleep(100);
    }
  }
  db = new DatabaseSync(path.join(dataDir, 'safetrip.db'));
  db.exec('PRAGMA busy_timeout = 3000');
});

after(async () => {
  db?.close();
  const closed = new Promise((r) => child.once('exit', r));
  child.kill();
  await closed;
  fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

describe('Comptes et sessions', () => {
  test('le serveur répond et publie ses règles de sécurité', async () => {
    assert.equal((await call(null, 'GET', '/health')).data.ok, true);
    const { rules } = (await call(null, 'GET', '/config')).data;
    assert.equal(rules.confirmTimeoutSec, 60);
    assert.equal(rules.accidentTimeoutSec, 30);
    assert.equal(rules.detourM, 300);
  });

  test("l'inscription refuse un e-mail invalide, un mot de passe court et un doublon", async () => {
    const reg = (b) => call(null, 'POST', '/auth/register', { name: 'A', email: 'a@example.test', password: 'motdepasse1', ...b });
    assert.equal((await reg({ email: 'pas-un-email' })).data.error, 'email_invalide');
    assert.equal((await reg({ password: 'court' })).data.error, 'mot_de_passe_court');
    assert.equal((await reg({})).status, 201);
    assert.equal((await reg({})).status, 409);
  });

  test('connexion : mauvais mot de passe refusé, la déconnexion invalide le jeton', async () => {
    const u = await newUser();
    assert.equal((await call(null, 'POST', '/auth/login', { email: u.email, password: 'mauvais-mdp' })).status, 401);
    const { token } = (await call(null, 'POST', '/auth/login', { email: u.email, password: 'motdepasse1' })).data;
    assert.equal((await call(token, 'GET', '/me')).status, 200);
    await call(token, 'POST', '/auth/logout');
    assert.equal((await call(token, 'GET', '/me')).status, 401);
  });

  test('sans jeton, une route protégée répond 401', async () => {
    for (const url of ['/me', '/contacts', '/trips', '/notifications', '/me/medical']) {
      assert.equal((await call(null, 'GET', url)).status, 401, url);
    }
  });

  test('le mot de passe est haché et le jeton de session n’est pas lisible dans la base', async () => {
    const u = await newUser();
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(u.id);
    assert.match(row.password_hash, /^scrypt\$/);
    assert.ok(!row.password_hash.includes('motdepasse1'));
    const s = db.prepare('SELECT token FROM sessions WHERE user_id = ?').get(u.id);
    assert.notEqual(s.token, u.token);
  });

  test('les réponses portent les en-têtes de sécurité', async () => {
    const h = (await call(null, 'GET', '/t/jeton-inexistant')).headers;
    assert.match(h.get('strict-transport-security'), /max-age=31536000/);
    assert.equal(h.get('x-frame-options'), 'DENY');
    assert.equal(h.get('x-powered-by'), null);
    assert.match(h.get('content-security-policy'), /default-src 'none'/);
  });

  test('une session trop ancienne expire', async () => {
    const u = await newUser();
    assert.equal((await call(u.token, 'GET', '/me')).status, 200);
    db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now() - 91 * 86400e3, u.id);
    assert.equal((await call(u.token, 'GET', '/me')).status, 401);
  });
});

describe('Consentement et accès aux trajets', () => {
  test("RG1 : un proche ne voit rien tant qu'il n'a pas accepté", async () => {
    const amira = await newUser('Amira');
    const mehdi = await newUser('Mehdi');
    const c = (await call(amira.token, 'POST', '/contacts', { name: 'Mehdi', email: mehdi.email })).data.contact;
    const t = (await call(amira.token, 'POST', '/trips', { kind: 'minuterie', start: TUNIS, duration_min: 20, contact_ids: [c.id] })).data.trip;
    assert.equal((await call(mehdi.token, 'GET', `/trips/${t.id}/live`)).status, 403);
    await call(mehdi.token, 'POST', `/invitations/${c.id}/accepter`);
    assert.equal((await call(mehdi.token, 'GET', `/trips/${t.id}/live`)).status, 200);
  });

  test("un inconnu ne peut ni lire ni modifier le trajet d'un autre", async () => {
    const { trip } = await travellerWithFollower();
    const intrus = await newUser('Intrus');
    assert.equal((await call(intrus.token, 'GET', `/trips/${trip.id}/live`)).status, 403);
    assert.equal((await call(intrus.token, 'GET', `/trips/${trip.id}`)).status, 404);
    assert.equal((await call(intrus.token, 'POST', `/trips/${trip.id}/position`, TUNIS)).status, 404);
    assert.equal((await call(intrus.token, 'POST', `/trips/${trip.id}/end`)).status, 404);
  });

  test('la position publiée arrive chez le proche', async () => {
    const { traveller, follower, trip } = await travellerWithFollower();
    const p = { lat: 36.81, lng: 10.19, acc: 5, battery: 0.8 };
    assert.equal((await call(traveller.token, 'POST', `/trips/${trip.id}/position`, p)).status, 200);
    const live = (await call(follower.token, 'GET', `/trips/${trip.id}/live`)).data;
    assert.equal(live.trip.last.lat, p.lat);
    assert.deepEqual(live.trail.at(-1), [p.lat, p.lng]);
  });

  test('une position impossible est refusée', async () => {
    const { traveller, trip } = await travellerWithFollower();
    assert.equal((await call(traveller.token, 'POST', `/trips/${trip.id}/position`, { lat: 200, lng: 10 })).status, 400);
  });

  test("RG2 : à l'arrivée, le partage s'arrête et le proche est prévenu", async () => {
    const { traveller, follower, trip } = await travellerWithFollower();
    await call(traveller.token, 'POST', `/trips/${trip.id}/end`, { reason: 'ARRIVE' });
    const live = (await call(follower.token, 'GET', `/trips/${trip.id}/live`)).data;
    assert.equal(live.ended, true);
    assert.equal(live.trip.last, undefined);
    assert.ok((await kinds(follower)).includes('arrive'));
    assert.equal((await call(traveller.token, 'POST', `/trips/${trip.id}/position`, TUNIS)).status, 409);
  });

  test('le lien public ne révèle pas les autres contacts du voyageur', async () => {
    const { trip } = await travellerWithFollower();
    const shareToken = trip.share_url.split('/t/')[1];
    const r = await call(null, 'GET', `/t/${shareToken}/data`);
    assert.equal(r.status, 200);
    assert.equal(r.data.active, true);
    assert.equal(r.data.trip.contacts, undefined);
    assert.equal(r.data.media, undefined);
    assert.equal((await call(null, 'GET', '/t/jeton-inexistant/data')).status, 404);
  });
});

describe('Anomalies, alertes et SOS', () => {
  const anomaly = (u, trip, type = 'ARRET') => call(u.token, 'POST', `/trips/${trip.id}/anomaly`, { type, value: 5, ...TUNIS });

  test("RG3 : une anomalie déclenche une question, pas une alerte", async () => {
    const { traveller, follower, trip } = await travellerWithFollower();
    const a = (await anomaly(traveller, trip)).data.anomaly;
    assert.equal(a.status, 'EN_ATTENTE');
    assert.equal(a.deadline - a.created_at, 60000);
    assert.ok(!(await kinds(follower)).includes('alerte'));
    await call(traveller.token, 'POST', `/anomalies/${a.id}/respond`, { answer: 'EN_SECURITE' });
    const live = (await call(follower.token, 'GET', `/trips/${trip.id}/live`)).data;
    assert.equal(live.trip.safety, 'OK');
    assert.equal(live.alerts.length, 0);
  });

  test('après un choc, le délai de réponse passe à 30 secondes', async () => {
    const { traveller, trip } = await travellerWithFollower();
    const a = (await anomaly(traveller, trip, 'ACCIDENT')).data.anomaly;
    assert.equal(a.deadline - a.created_at, 30000);
  });

  test("RG4 : sans réponse avant la fin du délai, le serveur alerte les proches tout seul", async () => {
    const { traveller, follower, trip } = await travellerWithFollower();
    const a = (await anomaly(traveller, trip)).data.anomaly;
    // The 60 s deadline is moved to the past; the server's own 5 s check does the rest.
    db.prepare('UPDATE anomalies SET deadline = ? WHERE id = ?').run(Date.now() - 1000, a.id);
    let live;
    for (let i = 0; i < 16; i++) {
      await sleep(500);
      live = (await call(follower.token, 'GET', `/trips/${trip.id}/live`)).data;
      if (live.alerts.length) break;
    }
    assert.equal(live.alerts[0].type, 'SANS_REPONSE');
    assert.equal(live.trip.safety, 'ALERTE');
    assert.ok((await kinds(follower)).includes('alerte'));
  });

  test('RG5 : le SOS alerte immédiatement avec la position', async () => {
    const { traveller, follower, trip } = await travellerWithFollower();
    const r = await call(traveller.token, 'POST', `/trips/${trip.id}/sos`, { lat: 36.82, lng: 10.2 });
    assert.equal(r.status, 201);
    const notif = (await call(follower.token, 'GET', '/notifications')).data.notifications.find((x) => x.kind === 'alerte');
    assert.equal(notif.data.type, 'SOS');
    assert.equal(notif.data.lat, 36.82);
  });

  test('code de contrainte : le téléphone affiche « tout va bien », les proches voient l’alerte', async () => {
    const { traveller, follower, trip } = await travellerWithFollower();
    await call(traveller.token, 'PUT', '/me/pins', { safe_pin: '1234', duress_pin: '9999' });
    await call(traveller.token, 'POST', `/trips/${trip.id}/sos`, TUNIS);
    assert.equal((await call(traveller.token, 'POST', `/trips/${trip.id}/resolve`, { pin: '0000' })).status, 403);
    assert.equal((await call(traveller.token, 'POST', `/trips/${trip.id}/resolve`, { pin: '9999' })).status, 200);
    const mine = (await call(traveller.token, 'GET', `/trips/${trip.id}/live`)).data;
    assert.equal(mine.alerts.length, 0);
    assert.equal(mine.trip.safety, 'OK');
    const theirs = (await call(follower.token, 'GET', `/trips/${trip.id}/live`)).data;
    assert.equal(theirs.duress, true);
    assert.equal(theirs.trip.safety, 'ALERTE');
  });

  test('le code ne peut pas être deviné : blocage après 10 essais', async () => {
    const { traveller, trip } = await travellerWithFollower();
    await call(traveller.token, 'PUT', '/me/pins', { safe_pin: '4821' });
    await call(traveller.token, 'POST', `/trips/${trip.id}/sos`, TUNIS);
    const guess = (pin) => call(traveller.token, 'POST', `/trips/${trip.id}/resolve`, { pin });
    for (let i = 0; i < 10; i++) assert.equal((await guess(`000${i}`)).status, 403);
    assert.equal((await guess('4821')).status, 429);
    assert.equal((await call(traveller.token, 'GET', `/trips/${trip.id}/live`)).data.alerts.length, 1); // still open
  });

  test("la fiche médicale n'est visible que pendant une alerte, et si le voyageur l'a permis", async () => {
    const { traveller, follower, trip } = await travellerWithFollower();
    const live = async () => (await call(follower.token, 'GET', `/trips/${trip.id}/live`)).data;
    await call(traveller.token, 'PUT', '/me/medical', { medical: { blood: 'O+' }, share: true });
    assert.equal((await live()).medical, undefined);
    await call(traveller.token, 'POST', `/trips/${trip.id}/sos`, TUNIS);
    assert.equal((await live()).medical.blood, 'O+');
    await call(traveller.token, 'PUT', '/me/medical', { medical: { blood: 'O+' }, share: false });
    assert.equal((await live()).medical, undefined);
  });
});

describe('Fichiers (photos, enregistrements)', () => {
  const upload = (u, trip, mime, body) =>
    call(u.token, 'POST', `/trips/${trip.id}/media?kind=plaque`, Buffer.from(body), { 'Content-Type': mime });

  test('un fichier exécutable par un navigateur (SVG, HTML) est refusé', async () => {
    const { traveller, trip } = await travellerWithFollower();
    assert.equal((await upload(traveller, trip, 'image/svg+xml', '<svg onload="alert(1)"/>')).status, 415);
    assert.ok((await upload(traveller, trip, 'text/html', '<script>1</script>')).status >= 400);
  });

  test("le fichier s'ouvre avec un lien temporaire, jamais avec le jeton de session", async () => {
    const { traveller, follower, trip } = await travellerWithFollower();
    const intrus = await newUser('Intrus');
    const id = (await upload(traveller, trip, 'image/jpeg', 'fausse-photo')).data.media.id;
    assert.equal((await call(intrus.token, 'POST', `/media/${id}/link`)).status, 403);
    const link = (await call(follower.token, 'POST', `/media/${id}/link`)).data;
    assert.ok(!link.path.includes(follower.token));
    const ok = await call(null, 'GET', link.path);
    assert.equal(ok.status, 200);
    assert.equal(ok.text, 'fausse-photo');
    assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
    // Tampered signature, or a link used for another file: refused.
    assert.equal((await call(null, 'GET', link.path.replace(/sig=./, 'sig=~'))).status, 401);
    assert.equal((await call(null, 'GET', link.path.replace(`/media/${id}`, `/media/${id + 1}`))).status, 401);
  });
});
