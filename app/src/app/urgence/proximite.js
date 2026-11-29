// Help nearby: hospitals, pharmacies, police, fuel, safe places, rest areas (OpenStreetMap),
// plus community-reported danger zones. Each place: distance, "go there", call.
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import MapView from '../../components/MapView';
import ZoneReport, { ZONE_COLORS } from '../../components/ZoneReport';
import { Card, Divider, Header, Icon, IconButton, ListItem, Row, Screen, Txt } from '../../components/ui';
import { get, post } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { openDirections } from '../../lib/directions';
import { fmtDistance } from '../../lib/geo';
import { useI18n } from '../../lib/i18n';
import { colors, makeStyles, radius, space } from '../../lib/theme';

const CATS = [
  { key: 'hopital', icon: 'plus-square', color: 'red' },
  { key: 'pharmacie', icon: 'package', color: 'green' },
  { key: 'police', icon: 'shield', color: 'blue' },
  { key: 'carburant', icon: 'droplet', color: 'orange' },
  { key: 'refuge', icon: 'coffee', color: 'violet' },
  { key: 'aire', icon: 'pause-circle', color: 'pink' },
];

export default function Nearby() {
  const s = useStyles();
  const { t, row } = useI18n();
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const [cat, setCat] = useState(params.cat && CATS.some((c) => c.key === params.cat) ? params.cat : 'hopital');
  const [pos, setPos] = useState(null);
  const [places, setPlaces] = useState(null);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(false);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    (async () => {
      const p = await Location.requestForegroundPermissionsAsync();
      if (p.status !== 'granted') return;
      const l = (await Location.getLastKnownPositionAsync()) || (await Location.getCurrentPositionAsync({}));
      if (l) setPos({ lat: l.coords.latitude, lng: l.coords.longitude });
    })().catch(() => {});
  }, []);

  useEffect(() => {
    if (!pos) return;
    setLoading(true);
    setPlaces(null);
    get(`/geo/places?lat=${pos.lat}&lng=${pos.lng}&cat=${cat}`)
      .then((r) => setPlaces(r.places.slice(0, 25)))
      .catch(() => setPlaces([]))
      .finally(() => setLoading(false));
  }, [pos, cat]);

  useEffect(() => {
    if (!pos || !user) return;
    get(`/zones?lat=${pos.lat}&lng=${pos.lng}`).then((r) => setZones(r.zones)).catch(() => {});
  }, [pos, user]);

  const catColor = colors[CATS.find((c) => c.key === cat).color];
  const markers = useMemo(
    () => [
      ...zones.map((z) => ({ id: `z${z.id}`, lat: z.lat, lng: z.lng, color: ZONE_COLORS[z.type], radius: 60, size: 12, label: t.zoneTypes[z.type] })),
      ...(places || []).map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, color: catColor, label: p.name || t.unnamed })),
    ],
    [places, zones, catColor, t],
  );

  return (
    <Screen
      header={<Header title={t.nearbyTitle} back right={user ? <IconButton name="flag" onPress={() => setReporting(true)} label={t.reportZone} /> : null} />}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.l }} contentContainerStyle={{ paddingHorizontal: space.l, gap: space.s }}>
        {CATS.map((c) => {
          const on = c.key === cat;
          return (
            <Pressable key={c.key} onPress={() => setCat(c.key)} style={[s.chip, { flexDirection: row }, on && { backgroundColor: colors[c.color] }]}>
              <Icon name={c.icon} size={15} color={on ? colors.white : colors[c.color]} />
              <Txt size="small" bold color={on ? colors.white : colors.text}>{t.cats[c.key]}</Txt>
            </Pressable>
          );
        })}
      </ScrollView>

      {pos && <MapView style={s.map} me={{ ...pos, color: colors.violet }} markers={markers} />}

      {zones.length > 0 && (
        <Card style={{ marginTop: space.m }} padded={false}>
          {zones.slice(0, 3).map((z, i) => (
            <View key={z.id}>
              {i > 0 && <Divider />}
              <ListItem
                icon="alert-triangle"
                iconColor={ZONE_COLORS[z.type]}
                title={t.zoneTypes[z.type]}
                subtitle={[z.comment, t.confirmations(z.confirmations)].filter(Boolean).join(' · ')}
                right={!z.mine ? <IconButton name="thumbs-up" onPress={() => post(`/zones/${z.id}/confirm`).catch(() => {})} label={t.confirmZone} /> : null}
              />
            </View>
          ))}
        </Card>
      )}

      <View style={{ marginTop: space.l }}>
        {loading || !pos ? (
          <Row justify="center" style={{ padding: space.xl }}>
            <ActivityIndicator color={colors.violet} />
          </Row>
        ) : places?.length === 0 ? (
          <Txt size="small" center>{t.noPlaces}</Txt>
        ) : (
          <Card padded={false}>
            {(places || []).map((p, i) => (
              <View key={p.id}>
                {i > 0 && <Divider />}
                <ListItem
                  icon={CATS.find((c) => c.key === cat).icon}
                  iconColor={catColor}
                  title={p.name || t.unnamed}
                  subtitle={[fmtDistance(p.distance_m), p.opening_hours ? t.openNow + p.opening_hours : null].filter(Boolean).join(' · ')}
                  onPress={() => openDirections(p.lat, p.lng, p.name)}
                  right={
                    <Row gap={0}>
                      {p.phone ? <IconButton name="phone" color={colors.green} onPress={() => Linking.openURL(`tel:${p.phone.replace(/[^+0-9]/g, '')}`)} plain /> : null}
                      <IconButton name="navigation" color={colors.violet} onPress={() => openDirections(p.lat, p.lng, p.name)} plain label={t.goThere} />
                    </Row>
                  }
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      <ZoneReport visible={reporting} onClose={() => setReporting(false)} position={pos} onSent={(z) => setZones((zs) => [z, ...zs])} />
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  chip: { alignItems: 'center', gap: space.s, height: 38, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: c.surface },
  map: { height: 260, borderRadius: radius.l, marginTop: space.l },
}));
