// Extra features: medical ID, PINs (safe / duress), volunteer first-aiders,
// community danger zones, places nearby, weather, trip media (photos, audio, video),
// breakdown / low-battery messages, group trips.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');

const MEDIA_DIR = path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'media');
fs.mkdirSync(MEDIA_DIR, { recursive: true });

const ZONE_TYPES = ['eclairage', 'agression', 'accident', 'route', 'inondation', 'autre'];
const MEDIA_KINDS = ['plaque', 'audio', 'video', 'photo'];
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/aac': 'aac', 'video/mp4': 'mp4', 'video/quicktime': 'mov' };

function register(app, c) {
  const { auth, wrap, fail, str, num, lat, lng, all, get, run, tx, now, notify, followerIds, canFollow, ownTrip, hashPassword, hooks, geo, limit, clientIp } = c;

  // ---------- medical ID ----------
  const MED_FIELDS = ['blood', 'allergies', 'medications', 'conditions', 'notes', 'emergency_name', 'emergency_phone'];
  app.get('/me/medical', auth, (req, res) => {
    res.json({ medical: req.user.medical ? JSON.parse(req.user.medical) : {}, share: !!req.user.share_medical });
  });
  app.put(
    '/me/medical',
    auth,
    wrap((req, res) => {
      const m = {};
      for (const f of MED_FIELDS) m[f] = str(req.body.medical?.[f], { max: 400 });
      run('UPDATE users SET medical = ?, share_medical = ? WHERE id = ?', JSON.stringify(m), req.body.share ? 1 : 0, req.user.id);
      res.json({ medical: m, share: !!req.body.share });
    }),
  );

  // ---------- PINs: safe PIN to confirm "I'm OK", duress PIN for a silent alert ----------
  app.put(
    '/me/pins',
    auth,
    wrap((req, res) => {
      const isPin = (p) => typeof p === 'string' && /^\d{4,8}$/.test(p);
      if (req.body.safe_pin === null) {
        run('UPDATE users SET safe_pin_hash = NULL, duress_pin_hash = NULL WHERE id = ?', req.user.id);
        return res.json({ pin_enabled: false, duress_enabled: false });
      }
      if (!isPin(req.body.safe_pin)) fail(400, 'code_invalide');
      if (req.body.duress_pin != null && (!isPin(req.body.duress_pin) || req.body.duress_pin === req.body.safe_pin)) fail(400, 'code_contrainte_invalide');
      run(
        'UPDATE users SET safe_pin_hash = ?, duress_pin_hash = ? WHERE id = ?',
        hashPassword(req.body.safe_pin),
        req.body.duress_pin ? hashPassword(req.body.duress_pin) : null,
        req.user.id,
      );
      res.json({ pin_enabled: true, duress_enabled: !!req.body.duress_pin });
    }),
  );

  // ---------- volunteer first-aiders ----------
  app.put(
    '/me/volunteer',
    auth,
    wrap((req, res) => {
      run('UPDATE users SET is_volunteer = ? WHERE id = ?', req.body.enabled ? 1 : 0, req.user.id);
      res.json({ is_volunteer: !!req.body.enabled });
    }),
  );
  app.post(
    '/me/volunteer/location',
    auth,
    wrap((req, res) => {
      if (!req.user.is_volunteer) return res.json({ ok: false });
      run('UPDATE users SET vol_lat = ?, vol_lng = ?, vol_at = ? WHERE id = ?', lat(req.body.lat), lng(req.body.lng), now(), req.user.id);
      res.json({ ok: true });
    }),
  );
  // When an alert happens on a trip that allows it, nearby volunteers (seen in the last
  // 20 minutes, within 2 km) get an anonymous message with the position.
  hooks.onAlert = (t, data) => {
    const opts = t.options ? JSON.parse(t.options) : {};
    if (!opts.volunteers || data.lat == null) return;
    const followers = new Set(followerIds(t.id));
    const vols = all(`SELECT id, vol_lat, vol_lng FROM users WHERE is_volunteer = 1 AND vol_at > ? AND id != ?`, now() - 20 * 60e3, t.user_id);
    for (const v of vols) {
      if (followers.has(v.id)) continue;
      const d = geo.metres([v.vol_lat, v.vol_lng], [data.lat, data.lng]);
      if (d <= 2000) notify([v.id], 'volontaire_alerte', { type: data.type, lat: data.lat, lng: data.lng, distance_m: Math.round(d), at: now() });
    }
  };

  // ---------- places nearby and weather ----------
  app.get(
    '/geo/places',
    wrap(async (req, res) => {
      // Public: the emergency screens work without an account.
      limit('geo:' + clientIp(req), 300, 3600e3);
      const cat = str(req.query.cat, { max: 20, required: true });
      try {
        res.json({ places: await geo.places(lat(req.query.lat), lng(req.query.lng), cat) });
      } catch {
        fail(502, 'service_carte_indisponible');
      }
    }),
  );
  app.get(
    '/geo/weather',
    auth,
    wrap(async (req, res) => {
      try {
        res.json(await geo.weather(lat(req.query.lat), lng(req.query.lng)));
      } catch {
        fail(502, 'meteo_indisponible');
      }
    }),
  );

  // ---------- community danger zones ----------
  const zoneView = (z, userId) => ({
    id: z.id,
    type: z.type,
    comment: z.comment,
    lat: z.lat,
    lng: z.lng,
    confirmations: z.confirmations,
    created_at: z.created_at,
    mine: z.user_id === userId,
  });
  app.get(
    '/zones',
    auth,
    wrap((req, res) => {
      const la = lat(req.query.lat);
      const ln = lng(req.query.lng);
      const d = 0.06; // ~6 km box
      const rows = all(
        `SELECT * FROM zones WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ? AND created_at > ? ORDER BY confirmations DESC LIMIT 200`,
        la - d, la + d, ln - d, ln + d, now() - 180 * 86400e3,
      );
      res.json({ zones: rows.map((z) => zoneView(z, req.user.id)) });
    }),
  );
  app.post(
    '/zones',
    auth,
    wrap((req, res) => {
      const type = str(req.body.type, { max: 20, required: true });
      if (!ZONE_TYPES.includes(type)) fail(400, 'type_invalide');
      const r = run(
        'INSERT INTO zones (user_id, type, comment, lat, lng, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        req.user.id, type, str(req.body.comment, { max: 200 }), lat(req.body.lat), lng(req.body.lng), now(),
      );
      res.status(201).json({ zone: zoneView(get('SELECT * FROM zones WHERE id = ?', Number(r.lastInsertRowid)), req.user.id) });
    }),
  );
  app.post(
    '/zones/:id/confirm',
    auth,
    wrap((req, res) => {
      const id = Number(req.params.id);
      if (!get('SELECT 1 FROM zones WHERE id = ?', id)) fail(404, 'introuvable');
      const added = run('INSERT OR IGNORE INTO zone_votes (zone_id, user_id) VALUES (?, ?)', id, req.user.id).changes;
      if (added) run('UPDATE zones SET confirmations = confirmations + 1 WHERE id = ?', id);
      res.json({ ok: true });
    }),
  );
  app.delete('/zones/:id', auth, (req, res) => {
    run('DELETE FROM zones WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
    res.json({ ok: true });
  });

  // ---------- trip media: taxi plate photo, alert audio / video, photos ----------
  const canSeeTrip = (userId, t) => t && (t.user_id === userId || canFollow(userId, t.id));
  app.post(
    '/trips/:id/media',
    auth,
    express.raw({ type: ['image/*', 'audio/*', 'video/*', 'application/octet-stream'], limit: '80mb' }),
    wrap((req, res) => {
      const t = ownTrip(req);
      const kind = String(req.query.kind || '');
      if (!MEDIA_KINDS.includes(kind)) fail(400, 'type_invalide');
      if (!Buffer.isBuffer(req.body) || !req.body.length) fail(400, 'fichier_vide');
      // Only photos, audio and video (no SVG or HTML, which a browser could run as a page).
      const mime = (req.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!/^(image\/(jpeg|png|webp|heic|heif)|audio\/[\w.+-]+|video\/[\w.+-]+|application\/octet-stream)$/.test(mime)) fail(415, 'type_fichier_refuse');
      const file = `${crypto.randomUUID()}.${EXT[mime] || 'bin'}`;
      fs.writeFileSync(path.join(MEDIA_DIR, file), req.body);
      const r = run(
        'INSERT INTO media (trip_id, user_id, kind, mime, file, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        t.id, req.user.id, kind, mime, file, req.body.length, now(),
      );
      const id = Number(r.lastInsertRowid);
      if (kind !== 'photo') notify(followerIds(t.id), 'media_ajoute', { trip_id: t.id, traveler: req.user.name, kind, media_id: id });
      res.status(201).json({ media: { id, kind, mime, created_at: now() } });
    }),
  );
  // Media files: allowed for the traveller and the contacts following the trip.
  // A browser or player cannot send the session token, so the app asks for a link that is
  // signed for this one file and works for 5 minutes. The session token never goes in a URL
  // (URLs end up in browser history and server logs).
  const MEDIA_KEY = crypto.randomBytes(32); // new key at each start: old links simply stop working
  const LINK_MS = 5 * 60e3;
  const signMedia = (id, exp) => crypto.createHmac('sha256', MEDIA_KEY).update(`${id}:${exp}`).digest('base64url');
  const validLink = (id, exp, sig) => {
    const good = Buffer.from(signMedia(id, exp));
    const given = Buffer.from(String(sig || ''));
    return Number(exp) > now() && given.length === good.length && crypto.timingSafeEqual(given, good);
  };
  const mediaFor = (req) => {
    const m = get('SELECT * FROM media WHERE id = ?', Number(req.params.id));
    if (!m) fail(404, 'introuvable');
    if (!canSeeTrip(req.user.id, get('SELECT * FROM trips WHERE id = ?', m.trip_id))) fail(403, 'acces_refuse');
    return m;
  };
  const sendMedia = (res, m) => {
    res.type(m.mime);
    res.set('Cache-Control', 'private, max-age=300');
    res.set('Content-Security-Policy', "default-src 'none'; media-src 'self'; img-src 'self'; sandbox");
    res.sendFile(path.join(MEDIA_DIR, m.file));
  };
  app.post(
    '/media/:id/link',
    auth,
    wrap((req, res) => {
      const m = mediaFor(req);
      const exp = now() + LINK_MS;
      res.json({ path: `/media/${m.id}?exp=${exp}&sig=${signMedia(m.id, exp)}`, expires_at: exp });
    }),
  );
  app.get(
    '/media/:id',
    (req, res, next) => (req.query.sig ? next() : auth(req, res, next)),
    wrap((req, res) => {
      if (!req.query.sig) return sendMedia(res, mediaFor(req));
      if (!validLink(Number(req.params.id), String(req.query.exp || ''), req.query.sig)) fail(401, 'lien_expire');
      const m = get('SELECT * FROM media WHERE id = ?', Number(req.params.id));
      if (!m) fail(404, 'introuvable');
      return sendMedia(res, m);
    }),
  );

  // ---------- positions recorded while offline (sent in one batch) ----------
  app.post(
    '/trips/:id/positions',
    auth,
    wrap((req, res) => {
      const t = ownTrip(req);
      if (t.status !== 'EN_COURS') fail(409, 'trajet_non_actif');
      const pts = Array.isArray(req.body.points) ? req.body.points.slice(0, 500) : [];
      const ins = c.db.prepare('INSERT INTO positions (trip_id, lat, lng, acc, at) VALUES (?, ?, ?, ?, ?)');
      let latest = null;
      tx(() => {
        for (const p of pts) {
          const la = Number(p.lat);
          const ln = Number(p.lng);
          const at = Math.min(now(), Number(p.at) || now());
          if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) continue;
          ins.run(t.id, la, ln, Number.isFinite(Number(p.acc)) ? Number(p.acc) : null, at);
          if (!latest || at > latest.at) latest = { la, ln, at };
        }
        if (latest && latest.at > (t.last_at || 0)) run('UPDATE trips SET last_lat = ?, last_lng = ?, last_at = ? WHERE id = ?', latest.la, latest.ln, latest.at, t.id);
      });
      res.json({ ok: true, saved: pts.length });
    }),
  );

  // ---------- breakdown and low battery (messages to the contacts) ----------
  app.post(
    '/trips/:id/panne',
    auth,
    wrap((req, res) => {
      const t = ownTrip(req);
      if (t.status !== 'EN_COURS') fail(409, 'trajet_non_actif');
      notify(followerIds(t.id), 'panne', { trip_id: t.id, traveler: req.user.name, lat: num(req.body.lat, { required: false }) ?? t.last_lat, lng: num(req.body.lng, { required: false }) ?? t.last_lng });
      res.json({ ok: true });
    }),
  );
  const batteryWarned = new Set();
  app.post(
    '/trips/:id/battery',
    auth,
    wrap((req, res) => {
      const t = ownTrip(req);
      if (batteryWarned.has(t.id)) return res.json({ ok: true, already: true });
      batteryWarned.add(t.id);
      notify(followerIds(t.id), 'batterie_faible', {
        trip_id: t.id,
        traveler: req.user.name,
        level: num(req.body.level, { required: false, min: 0, max: 1 }),
        lat: t.last_lat,
        lng: t.last_lng,
        at: t.last_at,
      });
      res.json({ ok: true });
    }),
  );

  // ---------- group trips ----------
  // Members only see each other's progress (status, planned arrival), not their positions.
  function groupView(g, userId) {
    const owner = get('SELECT id, name FROM users WHERE id = ?', g.owner_id);
    const members = [
      { user_id: owner.id, name: owner.name, status: 'MEMBRE', owner: true },
      ...all(
        `SELECT m.user_id, m.status, u.name FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? ORDER BY u.name`,
        g.id,
      ),
    ].map((m) => {
      const trip = get(`SELECT id, status, safety, eta, end_reason, ended_at FROM trips WHERE group_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1`, g.id, m.user_id);
      return { ...m, me: m.user_id === userId, trip: trip || null };
    });
    return { id: g.id, name: g.name, created_at: g.created_at, closed_at: g.closed_at, owner_id: g.owner_id, members };
  }
  app.post(
    '/groups',
    auth,
    wrap((req, res) => {
      const name = str(req.body.name, { max: 60, required: true });
      const ids = Array.isArray(req.body.contact_ids) ? req.body.contact_ids.map(Number).filter(Number.isInteger) : [];
      const users = ids.length
        ? all(
            `SELECT DISTINCT contact_user_id AS id FROM contacts WHERE owner_id = ? AND status = 'ACCEPTEE' AND contact_user_id IS NOT NULL AND id IN (${ids.map(() => '?').join(',')})`,
            req.user.id, ...ids,
          )
        : [];
      if (!users.length) fail(400, 'choisir_un_contact');
      const id = tx(() => {
        const g = Number(run('INSERT INTO groups (owner_id, name, created_at) VALUES (?, ?, ?)', req.user.id, name, now()).lastInsertRowid);
        for (const u of users) run('INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)', g, u.id);
        return g;
      });
      notify(users.map((u) => u.id), 'groupe_invitation', { group_id: id, from: req.user.name, name });
      res.status(201).json({ group: groupView(get('SELECT * FROM groups WHERE id = ?', id), req.user.id) });
    }),
  );
  app.get('/groups', auth, (req, res) => {
    const rows = all(
      `SELECT DISTINCT g.* FROM groups g LEFT JOIN group_members m ON m.group_id = g.id
       WHERE (g.owner_id = ? OR m.user_id = ?) AND (g.closed_at IS NULL OR g.closed_at > ?) ORDER BY g.created_at DESC LIMIT 20`,
      req.user.id, req.user.id, now() - 86400e3,
    );
    res.json({ groups: rows.map((g) => groupView(g, req.user.id)) });
  });
  app.get(
    '/groups/:id',
    auth,
    wrap((req, res) => {
      const g = get('SELECT * FROM groups WHERE id = ?', Number(req.params.id));
      const member = g && (g.owner_id === req.user.id || get('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?', g.id, req.user.id));
      if (!member) fail(404, 'groupe_introuvable');
      res.json({ group: groupView(g, req.user.id) });
    }),
  );
  app.post(
    '/groups/:id/:action',
    auth,
    wrap((req, res) => {
      const g = get('SELECT * FROM groups WHERE id = ?', Number(req.params.id));
      if (!g) fail(404, 'groupe_introuvable');
      const action = req.params.action;
      if (action === 'rejoindre') run(`UPDATE group_members SET status = 'MEMBRE' WHERE group_id = ? AND user_id = ?`, g.id, req.user.id);
      else if (action === 'quitter') run('DELETE FROM group_members WHERE group_id = ? AND user_id = ?', g.id, req.user.id);
      else if (action === 'fermer' && g.owner_id === req.user.id) run('UPDATE groups SET closed_at = ? WHERE id = ?', now(), g.id);
      else fail(404, 'introuvable');
      res.json({ ok: true });
    }),
  );
  // Group members are told when someone arrives (hooked into trip end by the client poll).
}

module.exports = { register };
