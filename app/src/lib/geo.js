// Small distance helpers (metres).
const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;

export function distance(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Shortest distance from point p to the route (array of [lat, lng]).
export function distanceToRoute(p, route) {
  if (!route || route.length === 0) return 0;
  if (route.length === 1) return distance(p, { lat: route[0][0], lng: route[0][1] });
  // Local flat projection around p (accurate enough at city scale).
  const kx = Math.cos(rad(p.lat)) * R * (Math.PI / 180);
  const ky = R * (Math.PI / 180);
  let best = Infinity;
  for (let i = 0; i < route.length - 1; i++) {
    const ax = (route[i][1] - p.lng) * kx;
    const ay = (route[i][0] - p.lat) * ky;
    const bx = (route[i + 1][1] - p.lng) * kx;
    const by = (route[i + 1][0] - p.lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? -(ax * dx + ay * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    best = Math.min(best, Math.hypot(cx, cy));
  }
  return best;
}

// Remaining distance along the route from the closest point (approximation).
export function remainingDistance(p, route, dest) {
  if (!route || route.length < 2) return distance(p, dest);
  let bestI = 0;
  let bestD = Infinity;
  for (let i = 0; i < route.length; i++) {
    const d = distance(p, { lat: route[i][0], lng: route[i][1] });
    if (d < bestD) {
      bestD = d;
      bestI = i;
    }
  }
  let sum = bestD;
  for (let i = bestI; i < route.length - 1; i++) {
    sum += distance({ lat: route[i][0], lng: route[i][1] }, { lat: route[i + 1][0], lng: route[i + 1][1] });
  }
  return sum;
}

export const fmtDistance = (m) => (m == null ? '—' : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);
export const fmtDuration = (s) => {
  if (s == null) return '—';
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
};

// Index of the route point closest to p.
export function nearestIndex(p, route) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < (route?.length || 0); i++) {
    const d = distance(p, { lat: route[i][0], lng: route[i][1] });
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// Point at `meters` along the route (used by the movement simulator).
export function pointAlong(route, meters) {
  let left = meters;
  for (let i = 0; i < route.length - 1; i++) {
    const a = { lat: route[i][0], lng: route[i][1] };
    const b = { lat: route[i + 1][0], lng: route[i + 1][1] };
    const seg = distance(a, b);
    if (left <= seg) {
      const f = seg ? left / seg : 0;
      return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, done: false };
    }
    left -= seg;
  }
  const last = route[route.length - 1];
  return { lat: last[0], lng: last[1], done: true };
}
