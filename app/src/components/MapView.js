// Map (OpenStreetMap) shown in a WebView with Leaflet.
// - Map images come through our own server (no API key needed).
// - Leaflet is bundled in the app (no download needed).
// - Zoom buttons, re-center, and a full-screen mode.
// - "picker" mode: the map reports its center so a pin in the middle can select a place.
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Icon } from './ui';
import { LEAFLET_CSS, LEAFLET_JS } from './leafletAssets';
import { API_URL } from '../lib/config';
import { lockedWebView } from '../lib/webview';
import { colors, makeStyles, radius, space, useTheme } from '../lib/theme';

// The map always uses the light OpenStreetMap style, whatever the app theme.
const MAP_BG = '#e8edf2';

const safe = (s) => s.replace(/<\/(script|style)/gi, '<\\/$1');

const buildHtml = (init) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>${safe(LEAFLET_CSS)}</style>
<style>
html,body,#m{margin:0;height:100%;background:${MAP_BG}}
.leaflet-container{background:${MAP_BG}}
.leaflet-control-attribution{font-size:9px;background:rgba(255,255,255,.8)!important;color:#777;border-radius:8px 0 0 0}
.leaflet-control-attribution a{color:#888}
/* Map pins: circles that pop in; live ones pulse. */
.pin{position:relative}
.pin .dot{position:absolute;inset:0;border-radius:50%;background:var(--c);border:3px solid #fff;
  box-shadow:0 2px 8px rgba(0,0,0,.35);animation:pop .5s cubic-bezier(.34,1.56,.64,1) both}
.pin .pulse{position:absolute;inset:0;border-radius:50%;background:var(--c);animation:pulse 1.8s ease-out infinite}
@keyframes pop{0%{transform:scale(0)}100%{transform:scale(1)}}
@keyframes pulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(3.2);opacity:0}}
</style></head><body><div id="m"></div>
<script>${safe(LEAFLET_JS)}</script>
<script>
var post = function (o) { window.ReactNativeWebView.postMessage(JSON.stringify(o)); };
var init = ${JSON.stringify(init)};
var map = L.map('m', { zoomControl: false, attributionControl: true })
  .setView([init.lat, init.lng], init.zoom);
L.tileLayer('${API_URL}/tiles/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
function pin(color, size, pulse) {
  return L.divIcon({ className: '', iconSize: [size, size], iconAnchor: [size/2, size/2],
    html: '<div class="pin" style="--c:'+color+';width:'+size+'px;height:'+size+'px">'
      + (pulse ? '<span class="pulse"></span>' : '') + '<span class="dot"></span></div>' });
}
var C = ${JSON.stringify({ blue: colors.blue, green: colors.green, red: colors.red })};
var routeL = null, trailL = null, me = null, meColor = null, dest = null, start = null, userMoved = false, lastFitKey = '', last = {};
var markersL = L.layerGroup().addTo(map), markersKey = '';
function drawMarkers(list) {
  var key = JSON.stringify(list || []);
  if (key === markersKey) return;
  markersKey = key;
  markersL.clearLayers();
  (list || []).forEach(function (m) {
    if (m.radius) L.circle([m.lat, m.lng], { radius: m.radius, color: m.color, weight: 1, fillColor: m.color, fillOpacity: 0.18 }).addTo(markersL);
    var mk = L.marker([m.lat, m.lng], { icon: pin(m.color, m.size || 16, false) }).addTo(markersL);
    if (m.label) {
      // Names come from OpenStreetMap: show them as plain text, never as HTML.
      var tip = document.createElement('span');
      tip.textContent = m.label;
      mk.bindTooltip(tip, { direction: 'top', offset: [0, -8] });
    }
    mk.on('click', function () { post({ type: 'marker', id: m.id }); });
  });
}
map.on('dragstart', function(){ userMoved = true; });
map.on('moveend', function(){ var c = map.getCenter(); post({ type: 'center', lat: c.lat, lng: c.lng, zoom: map.getZoom() }); });
function fit(d) {
  var pts = [];
  if (d.route) pts = pts.concat(d.route);
  if (d.me) pts.push([d.me.lat, d.me.lng]);
  if (d.start) pts.push([d.start.lat, d.start.lng]);
  if (d.dest) pts.push([d.dest.lat, d.dest.lng]);
  if (d.trail) pts = pts.concat(d.trail);
  if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 16 });
  else if (pts.length === 1) map.setView(pts[0], 15);
}
window.update = function(d) {
  last = d;
  if (d.route) {
    if (!routeL) routeL = L.polyline(d.route, { color: C.blue, weight: 6, opacity: .85 }).addTo(map);
    else routeL.setLatLngs(d.route);
  } else if (routeL) { map.removeLayer(routeL); routeL = null; }
  if (d.trail && d.trail.length) {
    if (!trailL) trailL = L.polyline(d.trail, { color: C.green, weight: 5 }).addTo(map);
    else trailL.setLatLngs(d.trail);
  }
  if (d.dest) {
    if (!dest) dest = L.marker([d.dest.lat, d.dest.lng], { icon: pin(C.red, 20, true) }).addTo(map);
    else dest.setLatLng([d.dest.lat, d.dest.lng]);
  } else if (dest) { map.removeLayer(dest); dest = null; }
  if (d.start) {
    if (!start) start = L.marker([d.start.lat, d.start.lng], { icon: pin(C.blue, 16, false) }).addTo(map);
    else start.setLatLng([d.start.lat, d.start.lng]);
  } else if (start) { map.removeLayer(start); start = null; }
  if (d.me) {
    var mc = d.me.color || C.green;
    if (!me) { me = L.marker([d.me.lat, d.me.lng], { icon: pin(mc, 22, true), zIndexOffset: 1000 }).addTo(map); meColor = mc; }
    else {
      me.setLatLng([d.me.lat, d.me.lng]);
      if (mc !== meColor) { me.setIcon(pin(mc, 22, true)); meColor = mc; }
    }
  } else if (me) { map.removeLayer(me); me = null; }
  drawMarkers(d.markers);
  if (d.picker) return;
  var fitKey = JSON.stringify([d.dest, d.start, d.route ? d.route.length : 0, !!d.me]);
  if (d.follow && d.me && !userMoved && lastFitKey === fitKey) map.panTo([d.me.lat, d.me.lng], { animate: true });
  else if (fitKey !== lastFitKey) { lastFitKey = fitKey; userMoved = false; fit(d); }
};
window.zoomBy = function(dz){ map.setZoom(map.getZoom() + dz); };
window.recenter = function(){ userMoved = false; fit(last); };
window.goTo = function(lat, lng, z){ map.setView([lat, lng], z || Math.max(map.getZoom(), 16)); };
setTimeout(function(){ map.invalidateSize(); }, 300);
post({ type: 'ready' });
</script></body></html>`;

function MapControls({ onZoom, onRecenter, onExpand, onClose, expanded, top = space.m }) {
  const styles = useStyles();
  return (
    <View style={[styles.controls, { top }]} pointerEvents="box-none">
      {onClose ? (
        <Pressable style={styles.ctrl} onPress={onClose} accessibilityLabel="close" hitSlop={4}>
          <Icon name="x" size={20} color="#17162A" />
        </Pressable>
      ) : onExpand ? (
        <Pressable style={styles.ctrl} onPress={onExpand} accessibilityLabel="fullscreen" hitSlop={4}>
          <Icon name={expanded ? 'minimize-2' : 'maximize-2'} size={18} color="#17162A" />
        </Pressable>
      ) : null}
      <View style={styles.ctrlGroup}>
        <Pressable style={[styles.ctrl, styles.ctrlInGroup]} onPress={() => onZoom(1)} accessibilityLabel="zoom in" hitSlop={2}>
          <Icon name="plus" size={20} color="#17162A" />
        </Pressable>
        <View style={styles.ctrlSep} />
        <Pressable style={[styles.ctrl, styles.ctrlInGroup]} onPress={() => onZoom(-1)} accessibilityLabel="zoom out" hitSlop={2}>
          <Icon name="minus" size={20} color="#17162A" />
        </Pressable>
      </View>
      {onRecenter ? (
        <Pressable style={styles.ctrl} onPress={onRecenter} accessibilityLabel="recenter" hitSlop={4}>
          <Icon name="crosshair" size={18} color="#17162A" />
        </Pressable>
      ) : null}
    </View>
  );
}

const MapView = forwardRef(function MapView(
  { route, trail, me, dest, start, markers, onMarker, follow = false, style, expandable = true, picker = false, initialCenter, onCenter, controls = true, controlsTop, onRecenter },
  ref,
) {
  const web = useRef(null);
  const styles = useStyles();
  useTheme();
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const insets = useSafeAreaInsets();

  // Initial view: given center, else my position / start / destination, else Tunis.
  const html = useMemo(() => {
    const c = initialCenter || me || start || dest || { lat: 36.8065, lng: 10.1815 };
    return buildHtml({ lat: c.lat, lng: c.lng, zoom: initialCenter || picker ? 16 : 13 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const payload = useMemo(
    () => JSON.stringify({ route: route?.length ? route : null, trail, me, dest, start, follow, picker, markers }),
    [route, trail, me, dest, start, follow, picker, markers],
  );

  useEffect(() => {
    if (ready) web.current?.injectJavaScript(`window.update(${payload}); true;`);
  }, [payload, ready]);

  const js = (code) => web.current?.injectJavaScript(`${code}; true;`);
  useImperativeHandle(ref, () => ({
    goTo: (lat, lng, z) => js(`window.goTo(${Number(lat)}, ${Number(lng)}, ${z ? Number(z) : 0})`),
  }));

  const onMessage = (e) => {
    let m;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === 'ready') setReady(true);
    else if (m.type === 'center' && onCenter) onCenter({ lat: m.lat, lng: m.lng, zoom: m.zoom });
    else if (m.type === 'marker' && onMarker) onMarker(m.id);
  };

  return (
    <View style={[styles.wrap, style]}>
      <WebView
        ref={web}
        source={{ html, baseUrl: API_URL + '/' }}
        {...lockedWebView}
        onMessage={onMessage}
        style={styles.web}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        scrollEnabled={false}
        overScrollMode="never"
        cacheEnabled
        cacheMode="LOAD_CACHE_ELSE_NETWORK"
      />
      {controls && (
        <MapControls
          top={controlsTop}
          onZoom={(dz) => js(`window.zoomBy(${dz})`)}
          onRecenter={onRecenter || (() => js('window.recenter()'))}
          onExpand={expandable && !picker ? () => setExpanded(true) : null}
        />
      )}
      {expandable && !picker && (
        <Modal visible={expanded} animationType="fade" onRequestClose={() => setExpanded(false)} statusBarTranslucent>
          <View style={{ flex: 1, backgroundColor: colors.bg }}>
            {expanded && (
              <MapView
                route={route}
                trail={trail}
                me={me}
                dest={dest}
                start={start}
                markers={markers}
                follow={follow}
                style={{ flex: 1 }}
                expandable={false}
                controlsTop={insets.top + space.m + 56}
              />
            )}
            <FullscreenControls insetTop={insets.top} onClose={() => setExpanded(false)} />
          </View>
        </Modal>
      )}
    </View>
  );
});

// In full screen the inner map has its own zoom buttons; we add a close button above them.
function FullscreenControls({ insetTop, onClose }) {
  const styles = useStyles();
  return (
    <View style={[styles.controls, { top: insetTop + space.m }]} pointerEvents="box-none">
      <Pressable style={[styles.ctrl, styles.ctrlBig]} onPress={onClose} accessibilityLabel="close" hitSlop={4}>
        <Icon name="minimize-2" size={20} color="#17162A" />
      </Pressable>
    </View>
  );
}

export default MapView;

// Map controls are white (the map is always light).
const useStyles = makeStyles(() => ({
  wrap: { overflow: 'hidden', backgroundColor: MAP_BG },
  web: { flex: 1, backgroundColor: MAP_BG },
  controls: { position: 'absolute', right: space.m, gap: space.s, alignItems: 'flex-end' },
  ctrlGroup: { backgroundColor: '#FFFFFF', borderRadius: radius.m, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  ctrl: {
    width: 42,
    height: 42,
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  ctrlBig: { width: 48, height: 48 },
  ctrlInGroup: { borderRadius: 0, elevation: 0, shadowOpacity: 0 },
  ctrlSep: { height: 1, backgroundColor: '#ECEBF3' },
}));
