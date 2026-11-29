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
// Free public servers that are sometimes busy: try the main one, then mirrors.
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
let overpassBusy = Promise.resolve();
async function overpass(query) {
  // One query at a time (Overpass asks clients to be gentle).
  const run = overpassBusy.then(async () => {
    let lastErr;
    for (const url of OVERPASS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(25000),
        });
        if (res.ok) return await res.json();
        lastErr = new Error('overpass ' + res.status);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  });
  overpassBusy = run.catch(() => {});
  return run;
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
const POI_QUERIES = {
  hopital: '["amenity"~"^(hospital|clinic)$"]',
  pharmacie: '["amenity"="pharmacy"]',
  police: '["amenity"="police"]',
  carburant: '["amenity"="fuel"]',
  refuge: '["amenity"~"^(cafe|restaurant|fast_food)$"]["opening_hours"]',
  aire: '["highway"~"^(rest_area|services)$"]',
};
async function places(lat, lng, cat, radius = 4000) {
  const sel = POI_QUERIES[cat];
  if (!sel) return [];
  const withDistance = (list) =>
    list.map((p) => ({ ...p, distance_m: Math.round(metres([lat, lng], [p.lat, p.lng])) })).sort((a, b) => a.distance_m - b.distance_m);
  const key = `p:${cat}:${lat.toFixed(2)}:${lng.toFixed(2)}`;
  const hit = cached(key);
  if (hit) return withDistance(hit);
  const q = `[out:json][timeout:25];(node${sel}(around:${radius},${lat},${lng});way${sel}(around:${radius},${lat},${lng}););out center 60;`;
  const d = await overpass(q);
  const out = d.elements
    .map((el) => ({
      id: `${el.type}/${el.id}`,
      name: el.tags?.name || el.tags?.['name:fr'] || el.tags?.['name:ar'] || null,
      lat: el.lat ?? el.center?.lat,
      lng: el.lon ?? el.center?.lon,
      phone: el.tags?.phone || el.tags?.['contact:phone'] || null,
      opening_hours: el.tags?.opening_hours || null,
      emergency: el.tags?.emergency === 'yes',
    }))
    .filter((p) => p.lat != null);
  store(key, out, 30 * 60e3);
  return withDistance(out);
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

module.exports = { search, reverse, route, safeRoute, places, weather, metres, MODE_PROFILE };
