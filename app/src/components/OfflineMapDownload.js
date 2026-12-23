// Downloads the map tiles around the current position (about 4 km, zoom 12–16) into the
// app's web cache, so the map still shows without internet. The map component reads
// from that cache first.
import { useRef, useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';
import { Button, Txt } from './ui';
import { API_URL } from '../lib/config';
import { lockedWebView } from '../lib/webview';
import { useI18n } from '../lib/i18n';
import { colors, space } from '../lib/theme';

const PAGE = (lat, lng) => `<!doctype html><html><body><script>
var lat=${lat}, lng=${lng}, R=4000, urls=[];
function tile(la, ln, z){ var n=Math.pow(2,z); var x=Math.floor((ln+180)/360*n);
  var r=la*Math.PI/180; var y=Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n); return [x,y]; }
var dLat=R/111000, dLng=R/(111000*Math.cos(lat*Math.PI/180));
for (var z=12; z<=16; z++){ var a=tile(lat+dLat,lng-dLng,z), b=tile(lat-dLat,lng+dLng,z);
  for (var x=a[0]; x<=b[0]; x++) for (var y=a[1]; y<=b[1]; y++) urls.push('${API_URL}/tiles/'+z+'/'+x+'/'+y+'.png'); }
var done=0, i=0, total=urls.length;
function next(){ if(i>=total) return; var img=new Image(); var u=urls[i++];
  img.onload=img.onerror=function(){ done++; window.ReactNativeWebView.postMessage(JSON.stringify({done:done,total:total})); next(); };
  img.src=u; }
for (var k=0;k<4;k++) next();
</script></body></html>`;

export default function OfflineMapDownload() {
  const { t } = useI18n();
  const [state, setState] = useState('idle'); // idle | running | done
  const [pct, setPct] = useState(0);
  const [center, setCenter] = useState(null);
  const finished = useRef(false);

  const start = async () => {
    const p = await Location.requestForegroundPermissionsAsync();
    if (p.status !== 'granted') return;
    const l = (await Location.getLastKnownPositionAsync()) || (await Location.getCurrentPositionAsync({}));
    if (!l) return;
    finished.current = false;
    setPct(0);
    setCenter({ lat: l.coords.latitude, lng: l.coords.longitude });
    setState('running');
  };

  return (
    <View style={{ gap: space.s }}>
      {state === 'running' && center && (
        <View style={{ width: 1, height: 1, opacity: 0 }}>
          <WebView
            source={{ html: PAGE(center.lat, center.lng), baseUrl: API_URL + '/' }}
            {...lockedWebView}
            cacheEnabled
            cacheMode="LOAD_DEFAULT"
            onMessage={(e) => {
              const m = JSON.parse(e.nativeEvent.data);
              setPct(Math.round((m.done / m.total) * 100));
              if (m.done >= m.total && !finished.current) {
                finished.current = true;
                setState('done');
              }
            }}
          />
        </View>
      )}
      <Button
        title={state === 'running' ? t.downloading(pct) : t.downloadMap}
        icon="download"
        variant="secondary"
        loading={false}
        disabled={state === 'running'}
        onPress={start}
      />
      {state === 'done' && <Txt size="small" color={colors.green}>{t.mapDownloaded}</Txt>}
    </View>
  );
}
