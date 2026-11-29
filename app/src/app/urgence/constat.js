// Accident report helper: date, place, vehicles, other driver, witnesses, description
// and photos → a PDF to share (helps fill in the insurance form).
import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Button, Card, Header, Icon, Input, Row, Screen, Section, Txt } from '../../components/ui';
import { get } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { colors, makeStyles, radius, space } from '../../lib/theme';

const FIELDS = ['myPlate', 'otherPlate', 'otherDriver', 'insurer', 'witnesses', 'description'];
const esc = (v) => String(v || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export default function AccidentReport() {
  const s = useStyles();
  const { t, date, time } = useI18n();
  const [form, setForm] = useState({});
  const [photos, setPhotos] = useState([]);
  const [place, setPlace] = useState('');
  const [busy, setBusy] = useState(false);
  const [when] = useState(Date.now());

  useEffect(() => {
    (async () => {
      const p = await Location.requestForegroundPermissionsAsync();
      if (p.status !== 'granted') return;
      const l = (await Location.getLastKnownPositionAsync()) || (await Location.getCurrentPositionAsync({}));
      if (!l) return;
      const c = `${l.coords.latitude.toFixed(5)}, ${l.coords.longitude.toFixed(5)}`;
      setPlace(c);
      const r = await get(`/geo/reverse?lat=${l.coords.latitude}&lng=${l.coords.longitude}`).catch(() => null);
      if (r?.address) setPlace(`${r.address} (${c})`);
    })().catch(() => {});
  }, []);

  const addPhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    const opts = { quality: 0.5, base64: true, mediaTypes: ['images'] };
    const r = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!r.canceled && r.assets?.[0]) setPhotos((p) => [...p, r.assets[0]]);
  };

  const makePdf = async () => {
    setBusy(true);
    try {
      const rows = FIELDS.map((f) => `<tr><th>${esc(t.rep[f])}</th><td>${esc(form[f]).replace(/\n/g, '<br>')}</td></tr>`).join('');
      const imgs = photos.map((p) => `<img src="data:image/jpeg;base64,${p.base64}"/>`).join('');
      const html = `<html><head><meta charset="utf-8"><style>
        body{font-family:Arial,sans-serif;padding:24px;color:#17162A} h1{color:#5B21B6;margin:0 0 4px} p{color:#555;margin:0 0 16px}
        table{width:100%;border-collapse:collapse} th,td{border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top} th{width:35%;background:#F4F3FA}
        .ph{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px} img{width:48%;border-radius:8px}
      </style></head><body>
        <h1>${esc(t.reportTitle)}</h1><p>SafeTrip</p>
        <table><tr><th>${esc(t.reportDate)}</th><td>${esc(date(when))} ${esc(time(when))}</td></tr>
        <tr><th>${esc(t.reportPlace)}</th><td>${esc(place)}</td></tr>${rows}</table>
        <div class="ph">${imgs}</div></body></html>`;
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: t.reportTitle });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title={t.reportTitle} subtitle={t.reportSub} back />} footer={<Button title={t.makePdf} icon="share-2" onPress={makePdf} loading={busy} />}>
      <Card notch>
        <Row align="flex-start">
          <Icon name="clock" size={18} color={colors.violet} />
          <Txt color={colors.text} style={{ flex: 1 }}>{date(when)}, {time(when)}</Txt>
        </Row>
        <Row align="flex-start" style={{ marginTop: space.s }}>
          <Icon name="map-pin" size={18} color={colors.red} />
          <Txt color={colors.text} style={{ flex: 1 }}>{place || '…'}</Txt>
        </Row>
      </Card>
      <View style={{ gap: space.l, marginTop: space.l }}>
        {FIELDS.map((f) => (
          <Input key={f} label={t.rep[f]} value={form[f] || ''} onChangeText={(v) => setForm({ ...form, [f]: v })} multiline={f === 'description' || f === 'witnesses'} autoCapitalize={f.includes('Plate') ? 'characters' : 'sentences'} />
        ))}
      </View>
      <Section title={t.photos}>
        <Row wrap gap={space.s}>
          {photos.map((p, i) => (
            <Image key={i} source={{ uri: p.uri }} style={s.photo} />
          ))}
          <Pressable onPress={addPhoto} style={s.add} accessibilityRole="button" accessibilityLabel={t.addPhoto}>
            <Icon name="camera" color={colors.violet} />
            <Txt size="small" bold color={colors.violet} center>{t.addPhoto}</Txt>
          </Pressable>
        </Row>
      </Section>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  photo: { width: 100, height: 100, borderRadius: radius.m },
  add: { width: 100, height: 100, borderRadius: radius.m, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', gap: 4, padding: space.s },
}));
