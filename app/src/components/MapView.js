// Map (OpenStreetMap data, dark CARTO tiles, Leaflet) shown in a WebView.
// Works in Expo Go and needs no API key or billing account.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors } from '../lib/theme';

const HTML = `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
html,body,#m{margin:0;height:100%;background:#0d1320}
.leaflet-control-attribution{font-size:9px;background:rgba(11,15,23,.7)!important;color:#888}
.leaflet-control-attribution a{color:#aaa}
*{border-radius:0!important}
</style></head><body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var map = L.map('m', { zoomControl: false }).setView([36.8065, 10.1815], 13);
L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
  maxZoom: 19, subdomains: 'abcd', attribution: '&copy; OpenStreetMap &copy; CARTO'
}).addTo(map);
function sq(color, size, ring) {
  return L.divIcon({ className: '', iconSize: [size, size], iconAnchor: [size/2, size/2],
    html: '<div style="width:'+size+'px;height:'+size+'px;background:'+color+';border:3px solid #fff;box-shadow:0 0 0 '+(ring||6)+'px '+color+'40"></div>' });
}
var routeL = null, trailL = null, me = null, dest = null, start = null, userMoved = false, lastFitKey = '';
map.on('dragstart', function(){ userMoved = true; });
window.update = function(d) {
  if (d.route) {
    if (!routeL) routeL = L.polyline(d.route, { color: '#3B82F6', weight: 6, opacity: .85 }).addTo(map);
    else routeL.setLatLngs(d.route);
  } else if (routeL) { map.removeLayer(routeL); routeL = null; }
  if (d.trail && d.trail.length) {
    if (!trailL) trailL = L.polyline(d.trail, { color: '#22C55E', weight: 4 }).addTo(map);
    else trailL.setLatLngs(d.trail);
  }
  if (d.dest) {
    if (!dest) dest = L.marker([d.dest.lat, d.dest.lng], { icon: sq('#F2F5FA', 14, 4) }).addTo(map);
    else dest.setLatLng([d.dest.lat, d.dest.lng]);
  } else if (dest) { map.removeLayer(dest); dest = null; }
  if (d.start) {
    if (!start) start = L.marker([d.start.lat, d.start.lng], { icon: sq('#3B82F6', 12, 3) }).addTo(map);
    else start.setLatLng([d.start.lat, d.start.lng]);
  }
  if (d.me) {
    if (me) map.removeLayer(me);
    me = L.marker([d.me.lat, d.me.lng], { icon: sq(d.me.color || '#22C55E', 18, 8), zIndexOffset: 1000 }).addTo(map);
  }
  var fitKey = JSON.stringify([d.dest, d.route ? d.route.length : 0, !!d.me]);
  if (d.follow && d.me && userMoved === false && lastFitKey === fitKey) {
    map.panTo([d.me.lat, d.me.lng], { animate: true });
  } else if (fitKey !== lastFitKey || d.refit) {
    lastFitKey = fitKey; userMoved = false;
    var pts = [];
    if (d.route) pts = pts.concat(d.route);
    if (d.me) pts.push([d.me.lat, d.me.lng]);
    if (d.dest) pts.push([d.dest.lat, d.dest.lng]);
    if (d.trail) pts = pts.concat(d.trail);
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16 });
    else if (pts.length === 1) map.setView(pts[0], 15);
  }
};
window.recenter = function(){ userMoved = false; lastFitKey = ''; };
window.ReactNativeWebView.postMessage('ready');
</script></body></html>`;

export default function MapView({ route, trail, me, dest, start, follow = false, style, refitKey }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  const payload = useMemo(
    () => JSON.stringify({ route: route?.length ? route : null, trail, me, dest, start, follow }),
    [route, trail, me, dest, start, follow],
  );

  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.update(${payload}); true;`);
  }, [payload, ready]);

  useEffect(() => {
    if (ready && refitKey) ref.current?.injectJavaScript(`window.recenter(); window.update(${payload}); true;`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refitKey]);

  return (
    <View style={[styles.wrap, style]}>
      <WebView
        ref={ref}
        source={{ html: HTML, baseUrl: 'https://safetrip.app/' }}
        originWhitelist={['*']}
        onMessage={(e) => e.nativeEvent.data === 'ready' && setReady(true)}
        style={{ flex: 1, backgroundColor: '#0d1320' }}
        javaScriptEnabled
        scrollEnabled={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        androidLayerType="hardware"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: colors.surface },
});
