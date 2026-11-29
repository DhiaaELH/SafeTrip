// Help nearby: hospitals, pharmacies, police, fuel, safe places, rest areas, plus
// community-reported danger zones. Tapping a place shows it on the map in the app,
// with the route from my position (no external map app).
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import MapView from '../../components/MapView';
import ZoneReport, { ZONE_COLORS } from '../../components/ZoneReport';
import { Button, Card, Divider, Header, Icon, IconButton, IconTile, ListItem, Num, Row, Screen, Txt } from '../../components/ui';
import { get, post } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { fmtDistance, fmtDuration } from '../../lib/geo';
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
  const [byCat, setByCat] = useState({}); // results kept per category
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [zones, setZones] = useState([]);
  const [reporting, setReporting] = useState(false);
  const [selected, setSelected] = useState(null);
  const [route, setRoute] = useState(null);
  const [routing, setRouting] = useState(false);

  useEffect(() => {
    (async () => {
      const p = await Location.requestForegroundPermissionsAsync();
      if (p.status !== 'granted') return;
      const l = (await Location.getLastKnownPositionAsync()) || (await Location.getCurrentPositionAsync({}));
      if (l) setPos({ lat: l.coords.latitude, lng: l.coords.longitude });
    })().catch(() => {});
  }, []);

  const load = (c = cat) => {
    if (!pos) return;
    setLoading(true);
    setFailed(false);
    get(`/geo/places?lat=${pos.lat}&lng=${pos.lng}&cat=${c}`)
      .then((r) => setByCat((m) => ({ ...m, [c]: r.places.slice(0, 30) })))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    setSelected(null);
    setRoute(null);
    if (pos && !byCat[cat]) load(cat);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, cat]);

  useEffect(() => {
    if (!pos || !user) return;
    get(`/zones?lat=${pos.lat}&lng=${pos.lng}`).then((r) => setZones(r.zones)).catch(() => {});
  }, [pos, user]);

  // Show a place on the map with the route from me (walking if close, else driving).
  const select = (p) => {
    setSelected(p);
    setRoute(null);
    if (!pos) return;
    setRouting(true);
    const mode = p.distance_m > 3000 ? 'voiture' : 'pied';
    post('/geo/route', { from: pos, to: { lat: p.lat, lng: p.lng }, mode })
      .then((r) => setRoute({ ...r, mode }))
      .catch(() => {})
      .finally(() => setRouting(false));
  };

  const places = byCat[cat];
  const catInfo = CATS.find((c) => c.key === cat);
  const catColor = colors[catInfo.color];
  const markers = useMemo(
    () => [
      ...zones.map((z) => ({ id: `z${z.id}`, lat: z.lat, lng: z.lng, color: ZONE_COLORS[z.type], radius: 60, size: 12, label: t.zoneTypes[z.type] })),
      ...(places || [])
        .filter((p) => p.id !== selected?.id)
        .map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, color: catColor, label: p.name || t.unnamed })),
    ],
    [places, zones, catColor, t, selected],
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

      {pos && (
        <MapView
          style={s.map}
          me={{ ...pos, color: colors.violet }}
          dest={selected ? { lat: selected.lat, lng: selected.lng } : null}
          route={route?.points}
          markers={markers}
          onMarker={(id) => {
            const p = (places || []).find((x) => x.id === id);
            if (p) select(p);
          }}
        />
      )}

      {/* Selected place: shown on the map with the route */}
      {selected && (
        <Card notch style={{ marginTop: space.m, gap: space.m }}>
          <Row>
            <IconTile name={catInfo.icon} color={catColor} size={44} />
            <View style={{ flex: 1 }}>
              <Txt bold color={colors.text} numberOfLines={2}>{selected.name || t.unnamed}</Txt>
              <Txt size="small">{selected.opening_hours ? t.openNow + selected.opening_hours : t.cats[cat]}</Txt>
            </View>
            <IconButton name="x" onPress={() => { setSelected(null); setRoute(null); }} label={t.cancel} />
          </Row>
          <Row gap={space.l}>
            {routing ? (
              <ActivityIndicator color={colors.violet} />
            ) : (
              <>
                <View>
                  <Txt size="small">{t.distance}</Txt>
                  <Num bold color={colors.text}>{fmtDistance(route?.distance_m ?? selected.distance_m)}</Num>
                </View>
                {route && (
                  <View>
                    <Txt size="small">{t.modes[route.mode]}</Txt>
                    <Num bold color={colors.text}>{fmtDuration(route.duration_s)}</Num>
                  </View>
                )}
              </>
            )}
          </Row>
          {selected.phone ? (
            <Button title={`${t.call} · ${selected.phone}`} icon="phone" variant="safe" onPress={() => Linking.openURL(`tel:${selected.phone.replace(/[^+0-9]/g, '')}`)} />
          ) : null}
        </Card>
      )}

      {zones.length > 0 && !selected && (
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
        {!pos || (loading && !places) ? (
          <Row justify="center" style={{ padding: space.xl }}>
            <ActivityIndicator color={colors.violet} />
          </Row>
        ) : failed && !places ? (
          <Card style={{ alignItems: 'center', gap: space.m }}>
            <Icon name="wifi-off" color={colors.orange} />
            <Txt size="small" center>{t.errors.service_carte_indisponible}</Txt>
            <Button title={t.retry} icon="refresh-cw" variant="soft" onPress={() => load()} />
          </Card>
        ) : places?.length === 0 ? (
          <Txt size="small" center>{t.noPlaces}</Txt>
        ) : (
          <Card padded={false}>
            {(places || []).map((p, i) => (
              <View key={p.id}>
                {i > 0 && <Divider />}
                <ListItem
                  icon={catInfo.icon}
                  iconColor={catColor}
                  title={p.name || t.unnamed}
                  subtitle={[fmtDistance(p.distance_m), p.opening_hours ? t.openNow + p.opening_hours : null].filter(Boolean).join(' · ')}
                  onPress={() => select(p)}
                  right={
                    <Row gap={0}>
                      {p.phone ? <IconButton name="phone" color={colors.green} onPress={() => Linking.openURL(`tel:${p.phone.replace(/[^+0-9]/g, '')}`)} plain /> : null}
                      <IconButton name="map" color={p.id === selected?.id ? colors.white : colors.violet} onPress={() => select(p)} plain label={t.goThere} style={p.id === selected?.id ? { backgroundColor: colors.violet, borderRadius: 14 } : undefined} />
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
  map: { height: 300, borderRadius: radius.l, marginTop: space.l },
}));
