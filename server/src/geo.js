// Address search and route calculation, using free OpenStreetMap services.
// The phone never calls them directly: our server does, so we can respect their
// usage rules (max 1 request per second, identify ourselves, cache answers).

const USER_AGENT = 'SafeTrip/1.0 (student project)';
const NOMINATIM = 'https://nominatim.openstreetmap.org';
// FOSSGIS routing servers: separate profiles for walking, cycling and driving.
const ROUTERS = {
  foot: 'https://routing.openstreetmap.de/routed-foot',
  bike: 'https://routing.openstreetmap.de/routed-bike',
  car: 'https://routing.openstreetmap.de/routed-car',
};

const cache = new Map();
const CACHE_MAX = 500;
function cached(key) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  return undefined;
}
function store(key, value, ttlMs) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { value, until: Date.now() + ttlMs });
}

// Nominatim allows 1 request per second: queue our calls.
let nextSlot = 0;
async function nominatim(pathAndQuery) {
  const wait = Math.max(0, nextSlot - Date.now());
  nextSlot = Math.max(nextSlot, Date.now()) + 1100;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  const res = await fetch(NOMINATIM + pathAndQuery, {
    headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'fr,ar,en' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('geocoder ' + res.status);
  return res.json();
}

function shortLabel(item) {
  const a = item.address || {};
  const first = item.name || [a.house_number, a.road].filter(Boolean).join(' ') || a.road;
  const city = a.city || a.town || a.village || a.suburb || a.state;
  return [first, city].filter(Boolean).join(', ') || item.display_name;
}

async function search(q, lat, lng) {
  const key = `s:${q.toLowerCase()}:${lat ? lat.toFixed(1) : ''}:${lng ? lng.toFixed(1) : ''}`;
  const hit = cached(key);
  if (hit) return hit;
  const params = new URLSearchParams({ q, format: 'jsonv2', addressdetails: '1', limit: '6' });
  if (lat != null && lng != null) {
    // Prefer results near the user (about 50 km around), without excluding others.
    const d = 0.5;
    params.set('viewbox', `${lng - d},${lat + d},${lng + d},${lat - d}`);
  }
  const data = await nominatim('/search?' + params);
  const out = data.map((it) => ({
    label: shortLabel(it),
    address: it.display_name,
    lat: Number(it.lat),
    lng: Number(it.lon),
  }));
  store(key, out, 24 * 3600e3);
  return out;
}

async function reverse(lat, lng) {
  const key = `r:${lat.toFixed(4)}:${lng.toFixed(4)}`;
  const hit = cached(key);
  if (hit) return hit;
  const params = new URLSearchParams({ lat, lon: lng, format: 'jsonv2', addressdetails: '1', zoom: '17' });
  const it = await nominatim('/reverse?' + params);
  const out = it && !it.error ? { label: shortLabel(it), address: it.display_name } : { label: null, address: null };
  store(key, out, 24 * 3600e3);
  return out;
}

// Travel modes offered in the app: on foot, bicycle, car / motorcycle.
const MODE_PROFILE = { pied: 'foot', velo: 'bike', voiture: 'car' };
// Keep cycling times realistic for a city: between 10 and 20 km/h on average.
const BIKE_KMH = { min: 10, max: 20 };

async function route(from, to, mode) {
  const profile = MODE_PROFILE[mode] || 'foot';
  const key = `t:${profile}:${from.map((x) => x.toFixed(5))}:${to.map((x) => x.toFixed(5))}`;
  let base = cached(key);
  if (!base) {
    const url = `${ROUTERS[profile]}/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`;
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error('router ' + res.status);
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.length) {
      const err = new Error('no route');
      err.status = 404;
      throw err;
    }
    const r = data.routes[0];
    base = {
      points: r.geometry.coordinates.map(([lng, lat]) => [round5(lat), round5(lng)]),
      distance_m: r.distance,
      duration_s: r.duration,
    };
    store(key, base, 3600e3);
  }
  if (profile === 'bike' && base.duration_s > 0) {
    const kmh = (base.distance_m / base.duration_s) * 3.6;
    const clamped = Math.min(BIKE_KMH.max, Math.max(BIKE_KMH.min, kmh));
    return { ...base, duration_s: (base.distance_m / clamped) * 3.6 };
  }
  return base;
}

const round5 = (x) => Math.round(x * 1e5) / 1e5;

// ---------- Overpass (OpenStreetMap data queries) ----------
// Free public servers that are sometimes slow or busy: ask them all at once and
// keep the first good answer, with a short time limit.
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
async function overpass(query, timeoutMs = 12000) {
  const controllers = OVERPASS.map(() => new AbortController());
  const attempts = OVERPASS.map(async (url, i) => {
    const timer = setTimeout(() => controllers[i].abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
        signal: controllers[i].signal,
      });
      if (!res.ok) throw new Error('overpass ' + res.status);
      const data = await res.json();
      if (!Array.isArray(data.elements)) throw new Error('overpass bad data');
      return data;
    } finally {
      clearTimeout(timer);
    }
  });
  const data = await Promise.any(attempts);
  controllers.forEach((c) => c.abort()); // stop the slower ones
  return data;
}

const metres = (a, b) => {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// ---------- Safe route: prefer lit, busy streets (night walking) ----------
// Ask the router for alternatives, then score each one by the share of its length
// that runs along streets mapped as lit or as main roads.
async function safeRoute(from, to, mode) {
  const profile = MODE_PROFILE[mode] || 'foot';
  const url = `${ROUTERS[profile]}/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson&alternatives=3`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('router ' + res.status);
  const data = await res.json();
  if (data.code !== 'Ok' || !data.routes?.length) {
    const err = new Error('no route');
    err.status = 404;
    throw err;
  }
  const routes = data.routes.map((r) => ({
    points: r.geometry.coordinates.map(([x, y]) => [round5(y), round5(x)]),
    distance_m: r.distance,
    duration_s: r.duration,
  }));
  const bikeFix = (r) => {
    if (profile !== 'bike' || !(r.duration_s > 0)) return r;
    const kmh = Math.min(BIKE_KMH.max, Math.max(BIKE_KMH.min, (r.distance_m / r.duration_s) * 3.6));
    return { ...r, duration_s: (r.distance_m / kmh) * 3.6 };
  };
  // Bounding box around all alternatives (+200 m).
  const pts = routes.flatMap((r) => r.points);
  const pad = 0.002;
  const s = Math.min(...pts.map((p) => p[0])) - pad;
  const n = Math.max(...pts.map((p) => p[0])) + pad;
  const w = Math.min(...pts.map((p) => p[1])) - pad;
  const e = Math.max(...pts.map((p) => p[1])) + pad;
  let safeNodes = [];
  try {
    const q = `[out:json][timeout:25];(way["lit"="yes"](${s},${w},${n},${e});way["highway"~"^(primary|secondary|tertiary|trunk|pedestrian|living_street)$"](${s},${w},${n},${e}););out geom;`;
    const d = await overpass(q);
    safeNodes = d.elements.flatMap((el) => (el.geometry || []).map((g) => [g.lat, g.lon]));
  } catch {
    // No lighting data available: fall back to the normal route.
    return { ...bikeFix(routes[0]), safe_score: null };
  }
  // Grid index (~50 m cells) for fast "is there a safe street nearby" checks.
  const cell = (p) => [Math.floor(p[0] / 0.0005), Math.floor(p[1] / 0.0005)];
  const grid = new Map();
  for (const p of safeNodes) {
    const [ci, cj] = cell(p);
    const k = ci + ':' + cj;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(p);
  }
  const nearSafe = (p) => {
    const [ci, cj] = cell(p);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const q of grid.get(ci + i + ':' + (cj + j)) || []) if (metres(p, q) < 30) return true;
      }
    }
    return false;
  };
  const scored = routes.map((r) => {
    let safeLen = 0;
    let total = 0;
    for (let i = 0; i < r.points.length - 1; i++) {
      const d = metres(r.points[i], r.points[i + 1]);
      total += d;
      if (nearSafe(r.points[i])) safeLen += d;
    }
    return { ...r, safe_score: total ? safeLen / total : 0 };
  });
  // Best lit share, but never more than 30% longer than the shortest route.
  const shortest = Math.min(...scored.map((r) => r.distance_m));
  const ok = scored.filter((r) => r.distance_m <= shortest * 1.3);
  ok.sort((a, b) => b.safe_score - a.safe_score);
  return bikeFix(ok[0]);
}

// ---------- Places near me (help, safe places) ----------
// The public OpenStreetMap query servers are often slow (30 s+) or down, so the server
// keeps its own copy of the useful places for all of Tunisia (hospitals, clinics,
// pharmacies, police, fuel, rest areas, cafés/restaurants with opening hours), refreshed
// every week in the background. Answers are then instant and always available.
// Outside Tunisia, a live query is used as a fallback.
const PLACE_TAGS = [
  ['hopital', (t) => t.amenity === 'hospital' || t.amenity === 'clinic'],
  ['pharmacie', (t) => t.amenity === 'pharmacy'],
  ['police', (t) => t.amenity === 'police'],
  ['carburant', (t) => t.amenity === 'fuel'],
  ['aire', (t) => t.highway === 'rest_area' || t.highway === 'services'],
  ['refuge', (t) => ['cafe', 'restaurant', 'fast_food'].includes(t.amenity) && !!t.opening_hours],
];
const SYNC_EVERY = 7 * 86400e3;
const TN_BOX = { s: 30.2, n: 37.6, w: 7.4, e: 11.7 };
let pdb = null;
function placesDb() {
  if (!pdb) {
    pdb = require('./db').db;
    pdb.exec(`
      CREATE TABLE IF NOT EXISTS places (
        id TEXT PRIMARY KEY, cat TEXT NOT NULL, name TEXT, lat REAL NOT NULL, lng REAL NOT NULL,
        phone TEXT, opening_hours TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_places_cat_pos ON places(cat, lat, lng);
      CREATE TABLE IF NOT EXISTS places_meta (k TEXT PRIMARY KEY, v TEXT);
    `);
  }
  return pdb;
}

const toPlace = (el) => {
  const t = el.tags || {};
  const cat = PLACE_TAGS.find(([, test]) => test(t))?.[0];
  const la = el.lat ?? el.center?.lat;
  const ln = el.lon ?? el.center?.lon;
  if (!cat || la == null) return null;
  return { id: `${el.type}/${el.id}`, cat, name: t.name || t['name:fr'] || t['name:ar'] || null, lat: la, lng: ln, phone: t.phone || t['contact:phone'] || null, opening_hours: t.opening_hours || null };
};

// Download every useful place in Tunisia (one query, ~1 MB, ~1–2 min) and replace the copy.
async function syncPlaces() {
  const q = `[out:json][timeout:300];area["ISO3166-1"="TN"][admin_level=2]->.tn;(nwr["amenity"~"^(hospital|clinic|pharmacy|police|fuel)$"](area.tn);nwr["highway"~"^(rest_area|services)$"](area.tn);nwr["amenity"~"^(cafe|restaurant|fast_food)$"]["opening_hours"](area.tn););out center tags;`;
  let data = null;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(330000),
      });
      if (!res.ok) continue;
      const d = await res.json();
      if (Array.isArray(d.elements) && d.elements.length > 500) {
        data = d;
        break;
      }
    } catch {
      // next server
    }
  }
  if (!data) throw new Error('places sync failed');
  return importPlaces(data.elements);
}

// Replace the local copy with a list of Overpass elements.
function importPlaces(elements) {
  const list = elements.map(toPlace).filter(Boolean);
  const db = placesDb();
  const ins = db.prepare('INSERT OR REPLACE INTO places (id, cat, name, lat, lng, phone, opening_hours) VALUES (?, ?, ?, ?, ?, ?, ?)');
  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM places');
    for (const p of list) ins.run(p.id, p.cat, p.name, p.lat, p.lng, p.phone, p.opening_hours);
    db.prepare('INSERT OR REPLACE INTO places_meta (k, v) VALUES (?, ?)').run('synced_at', String(Date.now()));
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return list.length;
}

// Start-up: sync if the copy is missing or older than a week. On failure, retry with
// growing waits (15 min, 30 min, 1 h… up to 12 h), as the Overpass servers ask.
function startPlacesSync() {
  const due = () => {
    const row = placesDb().prepare("SELECT v FROM places_meta WHERE k = 'synced_at'").get();
    return !row || Date.now() - Number(row.v) > SYNC_EVERY;
  };
  // Empty database (fresh install): load the saved copy first, if there is one.
  try {
    const seed = require('node:path').join(process.env.DATA_DIR || require('node:path').join(__dirname, '..', 'data'), 'places-seed.json');
    if (!placesDb().prepare('SELECT 1 FROM places LIMIT 1').get() && require('node:fs').existsSync(seed)) {
      console.log(`places: ${importPlaces(JSON.parse(require('node:fs').readFileSync(seed, 'utf8')).elements)} places loaded from the saved copy`);
    }
  } catch (e) {
    console.error('places seed:', e.message);
  }
  let wait = 15 * 60e3;
  const run = () => {
    if (!due()) {
      setTimeout(run, 6 * 3600e3).unref();
      return;
    }
    syncPlaces()
      .then((n) => {
        console.log(`places: ${n} Tunisian places saved`);
        wait = 15 * 60e3;
        setTimeout(run, 6 * 3600e3).unref();
      })
      .catch((e) => {
        console.error(`places sync: ${e.message} (retry in ${Math.round(wait / 60e3)} min)`);
        setTimeout(run, wait).unref();
        wait = Math.min(wait * 2, 12 * 3600e3);
      });
  };
  setTimeout(run, 5000).unref();
}

const live = new Map(); // fallback cache for areas outside Tunisia
async function places(lat, lng, cat) {
  if (!PLACE_TAGS.some(([c]) => c === cat)) return [];
  const inTunisia = lat > TN_BOX.s && lat < TN_BOX.n && lng > TN_BOX.w && lng < TN_BOX.e;
  const withDistance = (list, max) =>
    list
      .map((p) => ({ ...p, distance_m: Math.round(metres([lat, lng], [p.lat, p.lng])) }))
      .filter((p) => p.distance_m <= max)
      .sort((a, b) => a.distance_m - b.distance_m)
      .slice(0, 40);
  const fromDb = (km) => {
    const dLat = km / 111;
    const dLng = km / (111 * Math.cos((lat * Math.PI) / 180));
    return placesDb()
      .prepare('SELECT * FROM places WHERE cat = ? AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?')
      .all(cat, lat - dLat, lat + dLat, lng - dLng, lng + dLng);
  };
  const haveCopy = placesDb().prepare('SELECT 1 FROM places LIMIT 1').get();
  if (inTunisia && haveCopy) {
    let list = withDistance(fromDb(5), 5000);
    if (list.length < 3) list = withDistance(fromDb(15), 15000); // rural areas: look further
    return list;
  }
  // Outside Tunisia (or before the first sync): live query, cached per ~2 km area for a day.
  const key = `${Math.round(lat / 0.02)}:${Math.round(lng / 0.02)}`;
  const hit = live.get(key);
  if (hit && Date.now() - hit.at < 86400e3) return withDistance(hit.list.filter((p) => p.cat === cat), 5000);
  const sel = (k, v) => `nwr["${k}"~"^(${v})$"](around:5000,${lat},${lng});`;
  const d = await overpass(`[out:json][timeout:20];(${sel('amenity', 'hospital|clinic|pharmacy|police|fuel')}${sel('highway', 'rest_area|services')});out center tags;`, 20000);
  const list = d.elements.map(toPlace).filter(Boolean);
  live.set(key, { list, at: Date.now() });
  return withDistance(list.filter((p) => p.cat === cat), 5000);
}

// ---------- Weather alerts (Open-Meteo, free, no key) ----------
async function weather(lat, lng) {
  const key = `w:${lat.toFixed(2)}:${lng.toFixed(2)}`;
  const hit = cached(key);
  if (hit) return hit;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m&hourly=temperature_2m,precipitation,weather_code,wind_gusts_10m&forecast_hours=6&timezone=auto`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error('weather ' + res.status);
  const d = await res.json();
  const h = d.hourly || {};
  const maxOf = (arr) => Math.max(0, ...(arr || []).filter((x) => x != null));
  const codes = [d.current?.weather_code, ...(h.weather_code || [])].filter((c) => c != null);
  const alerts = [];
  if (codes.some((c) => c >= 95)) alerts.push('orage');
  if (maxOf(h.precipitation) >= 8 || (d.current?.precipitation ?? 0) >= 8) alerts.push('pluie_forte');
  if (maxOf(h.wind_gusts_10m) >= 60) alerts.push('vent_fort');
  if (maxOf(h.temperature_2m) >= 38) alerts.push('chaleur');
  if (codes.some((c) => c === 45 || c === 48)) alerts.push('brouillard');
  const out = { temperature: d.current?.temperature_2m, wind: d.current?.wind_speed_10m, code: d.current?.weather_code, alerts };
  store(key, out, 15 * 60e3);
  return out;
}

module.exports = { search, reverse, route, safeRoute, places, startPlacesSync, syncPlaces, importPlaces, weather, metres, MODE_PROFILE };
