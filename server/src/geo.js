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

module.exports = { search, reverse, route, MODE_PROFILE };
