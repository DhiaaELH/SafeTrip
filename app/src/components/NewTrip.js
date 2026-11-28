import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import MapView from './MapView';
import { Button, Card, Divider, Empty, ErrorBox, Header, Icon, Input, ListItem, Num, Row, Screen, Section, Txt } from './ui';
import { get, post } from '../lib/api';
import { fmtDistance, fmtDuration } from '../lib/geo';
import { useI18n } from '../lib/i18n';
import { useTrip } from '../lib/tracking';
import { colors, space } from '../lib/theme';
import { useData } from '../lib/useData';
import { openPicker } from '../lib/picker';

const MODES = [
  { key: 'pied', icon: 'walk' },
  { key: 'voiture', icon: 'car' },
];
const MARGINS = [0, 5, 10, 15];

export default function NewTrip({ favId }) {
  const { t, row, time, errorText } = useI18n();
  const { startTrip } = useTrip();
  const contacts = useData('/contacts');
  const favs = useData('/favorites');

  const [perm, setPerm] = useState('checking');
  const [start, setStart] = useState(null);
  const [startManual, setStartManual] = useState(false); // start picked on the map
  const startManualRef = useRef(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [dest, setDest] = useState(null);
  const [mode, setMode] = useState('pied');
  const [margin, setMargin] = useState(5);
  const [customMin, setCustomMin] = useState(null); // duration set by the user (minutes)
  const [selected, setSelected] = useState(null);
  const [route, setRoute] = useState(null);
  const [routing, setRouting] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [favName, setFavName] = useState(null);
  const [favSaved, setFavSaved] = useState(false);
  const searchTimer = useRef(null);

  // Current position (default starting point).
  const locate = async () => {
    const p = await Location.requestForegroundPermissionsAsync();
    setPerm(p.status);
    if (p.status !== 'granted') return;
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    if (last && !startManualRef.current) setStart({ lat: last.coords.latitude, lng: last.coords.longitude });
    const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
    if (cur && !startManualRef.current) setStart({ lat: cur.coords.latitude, lng: cur.coords.longitude });
  };
  const useMyPosition = () => {
    startManualRef.current = false;
    setStartManual(false);
    locate();
  };
  const pickStart = () =>
    openPicker({ kind: 'start', center: start }, (p) => {
      startManualRef.current = true;
      setStartManual(true);
      setStart(p);
    });
  const pickDest = () =>
    openPicker({ kind: 'dest', center: dest || start }, (p) => {
      setDest(p);
      setResults(null);
      setQuery('');
      setFavSaved(false);
    });
  useEffect(() => {
    locate();
  }, []);

  // Default: share with every contact.
  useEffect(() => {
    if (contacts.data && selected === null) setSelected(new Set(contacts.data.contacts.map((c) => c.id)));
  }, [contacts.data, selected]);

  // Destination from a favourite.
  useEffect(() => {
    if (!favId || !favs.data) return;
    const f = favs.data.favorites.find((x) => String(x.id) === String(favId));
    if (f) {
      setDest({ label: f.label, address: f.address, lat: f.lat, lng: f.lng });
      setFavSaved(true);
    }
  }, [favId, favs.data]);

  // Address search (debounced; the server respects OpenStreetMap's limits).
  const onQuery = (q) => {
    setQuery(q);
    clearTimeout(searchTimer.current);
    if (q.trim().length < 3) {
      setResults(null);
      return;
    }
    searchTimer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const near = start ? `&lat=${start.lat}&lng=${start.lng}` : '';
        const r = await get(`/geo/search?q=${encodeURIComponent(q.trim())}${near}`);
        setResults(r.results);
      } catch (e) {
        setError(errorText(e.code));
      } finally {
        setSearching(false);
      }
    }, 700);
  };

  // Route preview.
  useEffect(() => {
    if (!start || !dest) {
      setRoute(null);
      return undefined;
    }
    let stale = false;
    setRouting(true);
    setError(null);
    post('/geo/route', { from: start, to: dest, mode })
      .then((r) => !stale && setRoute(r))
      .catch((e) => !stale && (setRoute(null), setError(errorText(e.code))))
      .finally(() => !stale && setRouting(false));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dest, mode, start && Math.round(start.lat * 1000), start && Math.round(start.lng * 1000)]);

  const toggle = (id) => {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setSelected(s);
  };

  const saveFav = async () => {
    if (!favName?.trim() || !dest) return;
    await post('/favorites', { label: favName.trim(), address: dest.address || dest.label, lat: dest.lat, lng: dest.lng, icon: 'other' }).catch(() => {});
    setFavName(null);
    setFavSaved(true);
  };

  const go = async () => {
    setError(null);
    setBusy(true);
    try {
      await startTrip({ dest, start, mode, margin_min: margin, duration_min: customMin || undefined, contact_ids: [...(selected || [])] });
    } catch (e) {
      setError(errorText(e.code));
    } finally {
      setBusy(false);
    }
  };

  const list = contacts.data?.contacts || [];
  const autoMin = route ? Math.max(1, Math.round(route.duration_s / 60)) : null;
  const durationS = customMin ? customMin * 60 : route?.duration_s;
  const eta = route ? Date.now() + durationS * 1000 + margin * 60e3 : null;
  const changeCustom = (delta) => setCustomMin((m) => Math.min(600, Math.max(1, (m || autoMin || 10) + delta)));

  if (perm === 'denied') {
    return (
      <Screen tabs header={<Header title={t.newTrip} />}>
        <Empty icon="map-pin" title={t.locationNeeded} action={t.allowLocation} onAction={locate} />
      </Screen>
    );
  }

  return (
    <Screen
      tabs
      header={<Header title={t.newTrip} />}
      footer={
        <>
          {route && (
            <Row justify="space-between">
              <View>
                <Txt size="small">{t.arrivalAt}</Txt>
                <Num size="title" bold>
                  {time(eta)}
                </Num>
              </View>
              <Num size="small" style={{ textAlign: 'right' }}>
                {fmtDistance(route.distance_m)} · {fmtDuration(durationS)}
              </Num>
            </Row>
          )}
          <Button
            title={t.startSurveillance}
            icon="shield"
            big
            onPress={go}
            loading={busy}
            disabled={!route || !start || !selected?.size}
          />
        </>
      }
    >
      {/* From / To */}
      <Card padded={false}>
        <ListItem
          icon={startManual ? 'map-pin' : 'crosshair'}
          title={startManual ? start?.label || t.pinnedPlace : t.myPosition}
          subtitle={t.from}
          onPress={pickStart}
          right={!start ? <ActivityIndicator color={colors.blue} /> : <Txt size="small" bold color={colors.blue}>{t.changeStart}</Txt>}
        />
        <Divider />
        {dest ? (
          <ListItem
            icon="map-pin"
            iconColor={colors.green}
            title={dest.label}
            subtitle={t.to}
            onPress={pickDest}
            right={
              <Pressable onPress={() => { setDest(null); setRoute(null); setFavSaved(false); }} hitSlop={12} accessibilityLabel={t.cancel}>
                <Icon name="x" color={colors.textMuted} />
              </Pressable>
            }
          />
        ) : (
          <>
            <View style={{ padding: space.m, paddingBottom: 0 }}>
              <Input value={query} onChangeText={onQuery} placeholder={t.searchPlace} icon="search" returnKeyType="search"
                right={searching ? <ActivityIndicator color={colors.blue} /> : null} />
            </View>
            <ListItem icon="map" iconColor={colors.red} title={t.pickOnMap} onPress={pickDest} />
          </>
        )}
      </Card>
      {startManual && (
        <Pressable onPress={useMyPosition} style={[styles.inline, { flexDirection: row }]} hitSlop={8}>
          <Icon name="crosshair" size={16} color={colors.blue} />
          <Txt size="small" bold color={colors.blue}>{t.useMyPosition}</Txt>
        </Pressable>
      )}

      {!dest && results && (
        <Card padded={false} style={{ marginTop: space.s }}>
          {results.length === 0 ? (
            <View style={{ padding: space.l }}>
              <Txt size="small">{t.noResults}</Txt>
            </View>
          ) : (
            results.map((r, i) => (
              <View key={`${r.lat},${r.lng},${i}`}>
                {i > 0 && <Divider />}
                <ListItem icon="map-pin" iconColor={colors.textMuted} title={r.label} subtitle={r.address}
                  onPress={() => { setDest(r); setResults(null); setQuery(''); }} />
              </View>
            ))
          )}
        </Card>
      )}

      {!dest && !results && (favs.data?.favorites || []).length > 0 && (
        <Row wrap gap={space.s} style={{ marginTop: space.m }}>
          {favs.data.favorites.map((f) => (
            <Pressable key={f.id} style={styles.chip} onPress={() => { setDest({ label: f.label, address: f.address, lat: f.lat, lng: f.lng }); setFavSaved(true); }}>
              <Icon name="star" size={14} color={colors.blue} />
              <Txt size="small" bold color={colors.text}>{f.label}</Txt>
            </Pressable>
          ))}
        </Row>
      )}

      {start && !results && (
        <View style={{ marginTop: space.l }}>
          <MapView style={{ height: 240 }} route={route?.points} dest={dest} start={start} />
          {routing && (
            <View style={styles.mapOverlay}>
              <ActivityIndicator color={colors.blue} />
              <Txt size="small" color={colors.text}>{t.routeCalculating}</Txt>
            </View>
          )}
          {dest && !favSaved && (
            favName === null ? (
              <Pressable onPress={() => setFavName('')} style={[styles.inline, { flexDirection: row }]} hitSlop={8}>
                <Icon name="star" size={16} color={colors.blue} />
                <Txt size="small" bold color={colors.blue}>{t.saveFavorite}</Txt>
              </Pressable>
            ) : (
              <Row style={{ marginTop: space.m }} gap={space.s}>
                <Input style={{ flex: 1 }} value={favName} onChangeText={setFavName} placeholder={t.favoriteName} autoFocus onSubmitEditing={saveFav} />
                <Button title={t.save} variant="soft" onPress={saveFav} style={{ paddingHorizontal: space.l }} />
              </Row>
            )
          )}
        </View>
      )}

      <ErrorBox text={error} />

      <Section title={t.mode}>
        <View style={[styles.grid, { flexDirection: row }]}>
          {MODES.map((m) => {
            const on = mode === m.key;
            return (
              <Pressable key={m.key} onPress={() => setMode(m.key)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                style={[styles.mode, on && styles.modeOn]}>
                <MaterialCommunityIcons name={m.icon} size={24} color={on ? colors.blue : colors.textMuted} />
                <Txt size="small" bold color={on ? colors.text : colors.textMuted} center>{t.modes[m.key]}</Txt>
                {on && route && <Num size="small" color={colors.blue} center>{fmtDuration(route.duration_s)}</Num>}
              </Pressable>
            );
          })}
        </View>
      </Section>

      {route && (
        <Section title={t.durationLabel}>
          {customMin == null ? (
            <Card>
              <Row justify="space-between">
                <Txt size="small" style={{ flex: 1 }}>{t.autoDuration(fmtDuration(route.duration_s))}</Txt>
                <Pressable onPress={() => setCustomMin(autoMin)} hitSlop={12} accessibilityRole="button">
                  <Txt size="small" bold color={colors.blue}>{t.editDuration}</Txt>
                </Pressable>
              </Row>
              <Txt size="small" color={colors.textFaint} style={{ marginTop: space.s }}>{t.durationHint}</Txt>
            </Card>
          ) : (
            <>
              <Row gap={space.s}>
                <Pressable style={styles.step} onPress={() => changeCustom(-5)} accessibilityRole="button" accessibilityLabel="-5 min">
                  <Icon name="minus" color={colors.text} />
                </Pressable>
                <Input
                  style={{ flex: 1 }}
                  inputStyle={{ textAlign: 'center', fontWeight: '700' }}
                  value={String(customMin)}
                  onChangeText={(v) => {
                    const n = parseInt(v.replace(/[^0-9]/g, ''), 10);
                    setCustomMin(Number.isFinite(n) ? Math.min(600, Math.max(1, n)) : 1);
                  }}
                  keyboardType="number-pad"
                  right={<Txt size="small">min</Txt>}
                />
                <Pressable style={styles.step} onPress={() => changeCustom(5)} accessibilityRole="button" accessibilityLabel="+5 min">
                  <Icon name="plus" color={colors.text} />
                </Pressable>
              </Row>
              <Pressable onPress={() => setCustomMin(null)} hitSlop={8} accessibilityRole="button">
                <Txt size="small" bold color={colors.blue}>{t.resetDuration} ({fmtDuration(route.duration_s)})</Txt>
              </Pressable>
            </>
          )}
        </Section>
      )}

      <Section title={t.margin}>
        <Row gap={space.s}>
          {MARGINS.map((m) => {
            const on = margin === m;
            return (
              <Pressable key={m} onPress={() => setMargin(m)} style={[styles.margin, on && styles.modeOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                <Num size="small" bold color={on ? colors.text : colors.textMuted} center>{m === 0 ? '0' : `+${m}`} min</Num>
              </Pressable>
            );
          })}
        </Row>
        <Txt size="small" color={colors.textFaint}>{t.marginHint}</Txt>
      </Section>

      <Section title={t.shareWith} action={t.addContact} onAction={() => router.push('/contact/new')}>
        {list.length === 0 && !contacts.loading ? (
          <Empty icon="user-plus" text={t.noContactsYet} action={t.addContact} onAction={() => router.push('/contact/new')} />
        ) : (
          <Card padded={false}>
            {list.map((c, i) => {
              const on = selected?.has(c.id);
              return (
                <View key={c.id}>
                  {i > 0 && <Divider />}
                  <ListItem
                    title={c.name}
                    subtitle={c.has_account ? t.contactStatus[c.status] : t.contactStatus.SANS_COMPTE}
                    onPress={() => toggle(c.id)}
                    right={
                      <View style={[styles.check, on && styles.checkOn]}>
                        {on && <Icon name="check" size={16} color={colors.white} />}
                      </View>
                    }
                  />
                </View>
              );
            })}
          </Card>
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { gap: space.s },
  mode: {
    flex: 1,
    minHeight: 88,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  modeOn: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  margin: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  check: { width: 24, height: 24, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.blue, borderColor: colors.blue },
  step: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.s, height: 40, paddingHorizontal: space.m, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  mapOverlay: { position: 'absolute', left: 0, right: 0, top: 0, height: 240, alignItems: 'center', justifyContent: 'center', gap: space.s, backgroundColor: 'rgba(11,15,23,0.6)' },
  inline: { alignItems: 'center', gap: space.s, marginTop: space.m, minHeight: 32 },
});

