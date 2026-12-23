// Emergency numbers + "what to say": a ready script with my exact address and GPS position.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import * as Location from 'expo-location';
import { Card, Divider, Header, Icon, IconTile, ListItem, Num, Row, Screen, Txt } from '../../components/ui';
import { get } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { say, stopSpeaking } from '../../lib/speak';
import { colors, makeStyles, radius, space } from '../../lib/theme';
import { callNumber } from '../../lib/links';

const NUMBERS = [
  { num: '190', key: 'samu', icon: 'plus-square', color: 'red' },
  { num: '197', key: 'police', icon: 'shield', color: 'blue' },
  { num: '198', key: 'civil', icon: 'truck', color: 'orange' },
  { num: '193', key: 'guard', icon: 'flag', color: 'green' },
];

export default function Numbers() {
  const s = useStyles();
  const { t, lang, row } = useI18n();
  const [pos, setPos] = useState(null);
  const [address, setAddress] = useState(null);
  const [locating, setLocating] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const p = await Location.requestForegroundPermissionsAsync();
        if (p.status !== 'granted') return;
        const l = (await Location.getLastKnownPositionAsync()) || (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
        if (!l) return;
        const c = { lat: l.coords.latitude, lng: l.coords.longitude };
        setPos(c);
        const r = await get(`/geo/reverse?lat=${c.lat}&lng=${c.lng}`).catch(() => null);
        if (r?.address) setAddress(r.label ? `${r.label} (${r.address})` : r.address);
      } finally {
        setLocating(false);
      }
    })();
    return () => stopSpeaking();
  }, []);

  const coords = pos ? `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : '…';
  const script = [t.scriptIntro, t.scriptPlace(address || coords), t.scriptGps(coords), t.scriptVictims, t.scriptMe];

  return (
    <Screen header={<Header title={t.numbersTitle} back />}>
      <Card padded={false}>
        {NUMBERS.map((n, i) => (
          <View key={n.num}>
            {i > 0 && <Divider />}
            <ListItem
              icon={n.icon}
              iconColor={colors[n.color]}
              title={t.num[n.key]}
              onPress={() => callNumber(n.num)}
              right={
                <View style={[s.numPill, { backgroundColor: colors[n.color] }]}>
                  <Icon name="phone" size={14} color={colors.white} />
                  <Num bold color={colors.white}>{n.num}</Num>
                </View>
              }
            />
          </View>
        ))}
      </Card>

      <Row style={{ marginTop: space.xxl, marginBottom: space.m }}>
        <Txt bold color={colors.textMuted} style={{ flex: 1 }}>{t.whatToSay}</Txt>
        <Pressable onPress={() => say(script.join(' '), lang)} style={[s.read, { flexDirection: row }]} hitSlop={8}>
          <Icon name="volume-2" size={16} color={colors.violet} />
          <Txt size="small" bold color={colors.violet}>{t.readScript}</Txt>
        </Pressable>
      </Row>
      <Card notch>
        {locating && (
          <Row gap={space.s} style={{ marginBottom: space.m }}>
            <ActivityIndicator color={colors.violet} size="small" />
            <Txt size="small">{t.locating}</Txt>
          </Row>
        )}
        {script.map((line, i) => (
          <Row key={i} align="flex-start" gap={space.m} style={{ marginBottom: space.m }}>
            <IconTile name={['message-circle', 'map-pin', 'crosshair', 'users', 'phone'][i]} color={i === 1 || i === 2 ? colors.red : colors.violet} size={32} />
            <Txt color={colors.text} style={{ flex: 1 }} selectable>{line}</Txt>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  numPill: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, height: 36, borderRadius: radius.pill },
  read: { alignItems: 'center', gap: space.s },
}));
