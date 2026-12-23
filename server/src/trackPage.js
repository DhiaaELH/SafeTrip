// Web page opened from the SMS / WhatsApp link: lets a trusted contact without
// the app follow the trip in any browser. Same look as the app (dark, sharp corners).

function trackPage(token) {
  const safeToken = token && /^[A-Za-z0-9_-]{1,40}$/.test(token) ? token : null;
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>SafeTrip · Suivi de trajet</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<style>
  :root { --bg:#0B0F17; --surface:#131A26; --line:#222C3D; --text:#F2F5FA; --muted:rgba(242,245,250,.64);
          --blue:#3B82F6; --green:#22C55E; --orange:#F59E0B; --red:#EF4444; }
  * { box-sizing:border-box; border-radius:0 !important; }
  html,body { margin:0; height:100%; background:var(--bg); color:var(--text);
              font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  #map { position:absolute; inset:0 0 auto 0; height:58vh; background:#0d1320; }
  .sheet { position:absolute; left:0; right:0; bottom:0; top:58vh; overflow:auto; padding:24px 16px;
           background:var(--bg); border-top:1px solid var(--line); }
  .status { display:flex; align-items:center; gap:12px; padding:16px; background:var(--surface);
            border-left:4px solid var(--green); }
  .status.warn { border-left-color:var(--orange); } .status.alert { border-left-color:var(--red); background:#2a1215; }
  .status.done { border-left-color:var(--blue); }
  .dot { width:12px; height:12px; background:var(--green); flex:none; }
  .warn .dot { background:var(--orange); } .alert .dot { background:var(--red); } .done .dot { background:var(--blue); }
  h1 { font-size:20px; font-weight:700; margin:0; } .muted { color:var(--muted); font-size:13px; }
  .grid { display:grid; grid-template-columns:1fr 1fr; gap:1px; background:var(--line); margin-top:16px; border:1px solid var(--line); }
  .cell { background:var(--surface); padding:16px; } .big { font-size:32px; font-weight:700; font-variant-numeric:tabular-nums; }
  .val { font-size:16px; font-weight:700; font-variant-numeric:tabular-nums; margin-top:4px; }
  a.btn { display:flex; align-items:center; justify-content:center; height:56px; margin-top:16px; text-decoration:none;
          color:#fff; background:var(--blue); font-weight:700; font-size:16px; }
  a.btn.red { background:var(--red); }
  .foot { margin-top:24px; } .leaflet-control-attribution { font-size:10px; }
  .leaflet-tile-pane { filter: invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%); }
</style>
</head>
<body>
<div id="map"></div>
<div class="sheet">
  <div id="status" class="status"><div class="dot"></div><div><h1 id="title">Chargement…</h1><div id="sub" class="muted"></div></div></div>
  <div id="details"></div>
  <p class="muted foot">SafeTrip ne remplace pas les services d'urgence. En cas de danger : 197 (police), 190 (SAMU), 198 (protection civile).</p>
</div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<script>
const TOKEN = ${JSON.stringify(safeToken)};
const $ = (id) => document.getElementById(id);
const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([36.8, 10.18], 12);
L.tileLayer('/tiles/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '&copy; OpenStreetMap'
}).addTo(map);
const square = (color, size) => L.divIcon({ className: '', iconSize: [size, size],
  html: '<div style="width:' + size + 'px;height:' + size + 'px;background:' + color + ';border:3px solid #fff;box-shadow:0 0 0 6px ' + color + '33"></div>' });
let routeLine, trailLine, me, dest, fitted = false;
const fmtTime = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const ago = (ms) => { const s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 60 ? 'il y a ' + s + ' s' : 'il y a ' + Math.round(s / 60) + ' min'; };
function cell(label, value, big) {
  const c = document.createElement('div'); c.className = 'cell';
  const l = document.createElement('div'); l.className = 'muted'; l.textContent = label;
  const v = document.createElement('div'); v.className = big ? 'big' : 'val'; v.textContent = value;
  c.append(l, v); return c;
}
function setStatus(kind, title, sub) {
  $('status').className = 'status ' + kind; $('title').textContent = title; $('sub').textContent = sub || '';
}
async function load() {
  if (!TOKEN) { setStatus('done', 'Lien invalide', 'Ce lien de suivi n\\'existe pas.'); return; }
  let d;
  try { const r = await fetch('/t/' + TOKEN + '/data', { cache: 'no-store' }); d = await r.json(); if (!r.ok) throw 0; }
  catch { setStatus('warn', 'Connexion impossible', 'Nouvel essai dans quelques secondes…'); return; }
  const det = $('details'); det.textContent = '';
  if (!d.active) {
    const arrived = d.end_reason === 'ARRIVE';
    setStatus('done', arrived ? d.traveler + ' est bien arrivé(e)' : 'Partage terminé',
      (arrived ? 'Arrivée à ' : 'Fin du partage à ') + (d.ended_at ? fmtTime(d.ended_at) : '') + ' · ' + (d.dest || ''));
    clearInterval(timer); return;
  }
  const t = d.trip, last = t.last;
  const sos = d.alerts.find((a) => a.type === 'SOS');
  if (d.alerts.length) setStatus('alert', sos ? 'SOS déclenché par ' + d.traveler.name : 'Alerte : ' + d.traveler.name + ' ne répond pas',
    'Position de ' + (last ? fmtTime(last.at) : '?') + '. Contactez-le/la immédiatement.');
  else if (d.anomaly) setStatus('warn', 'Vérification en cours', 'Situation inhabituelle détectée, ' + d.traveler.name + ' doit confirmer que tout va bien.');
  else setStatus('', d.traveler.name + ' est en sécurité', 'Trajet en cours vers ' + t.dest.label);
  const g = document.createElement('div'); g.className = 'grid';
  g.append(cell('Arrivée prévue', fmtTime(t.eta), true), cell('Dernière position', last ? ago(last.at) : '—', true));
  if (last && last.battery != null) g.append(cell('Batterie', Math.round(last.battery * 100) + ' %'));
  g.append(cell('Destination', t.dest.label));
  det.append(g);
  if (d.traveler.phone) {
    const a = document.createElement('a'); a.className = 'btn' + (d.alerts.length ? ' red' : '');
    a.href = 'tel:' + d.traveler.phone.replace(/[^+0-9]/g, ''); a.textContent = 'Appeler ' + d.traveler.name; det.append(a);
  }
  const route = t.route || [];
  if (!routeLine && route.length) routeLine = L.polyline(route, { color: '#3B82F6', weight: 5, opacity: .8 }).addTo(map);
  if (trailLine) trailLine.setLatLngs(d.trail); else trailLine = L.polyline(d.trail, { color: '#22C55E', weight: 4 }).addTo(map);
  if (!dest) dest = L.marker([t.dest.lat, t.dest.lng], { icon: square('#F2F5FA', 14) }).addTo(map);
  if (last) {
    const color = d.alerts.length ? '#EF4444' : d.anomaly ? '#F59E0B' : '#22C55E';
    if (me) map.removeLayer(me);
    me = L.marker([last.lat, last.lng], { icon: square(color, 18) }).addTo(map);
    if (!fitted) { map.fitBounds(L.latLngBounds([...route, [last.lat, last.lng]]).pad(0.15)); fitted = true; }
  }
}
const timer = setInterval(load, 5000); load();
</script>
</body>
</html>`;
}

module.exports = { trackPage };
