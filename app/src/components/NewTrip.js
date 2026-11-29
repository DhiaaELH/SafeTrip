// Trip creation: from (default: current location) → to (search or pick on the map),
// travel mode, duration (slider, or tap to type), safety margin, contacts.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import MapView from './MapView';
import TripOptions from './TripOptions';
import { Avatar, Button, Card, Divider, Empty, ErrorBox, Header, Icon, Input, ListItem, Num, Row, Screen, Section, Segmented, Txt } from './ui';
import { get, post } from '../lib/api';
import { fmtDistance, fmtDuration } from '../lib/geo';
import { useI18n } from '../lib/i18n';
import { openPicker } from '../lib/picker';
import { useTrip } from '../lib/tracking';
import { colors, font, glow, makeStyles, radius, space, tint } from '../lib/theme';
import { useData } from '../lib/useData';
import { useAccountPrefs } from '../lib/prefs';

const MODES = [
  { key: 'pied', icon: 'walk' },
  { key: 'velo', icon: 'bike' },
  { key: 'voiture', icon: 'car-side' },
];
const MARGINS = [0, 5, 10, 15];

export default function NewTrip({ favId, groupId: initialGroup }) {
  const { t, row, time, errorText } = useI18n();
  const s = useStyles();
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
  const [customMin, setCustomMin] = useState(null); // duration chosen by the user (minutes)
  const [typing, setTyping] = useState(false);
  const [selected, setSelected] = useState(null);
  const [route, setRoute] = useState(null);
  const [routing, setRouting] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [favName, setFavName] = useState(null);
  const [favSaved, setFavSaved] = useState(false);
  const searchTimer = useRef(null);
  const { acc, setAcc } = useAccountPrefs();
  const [kind, setKind] = useState(initialGroup ? 'groupe' : 'trajet'); // trajet | minuterie | groupe
  const [timerMin, setTimerMin] = useState(30);
  const [options, setOptions] = useState(acc.tripOptions);
  const groups = useData('/groups');
  const [groupId, setGroupId] = useState(initialGroup ? Number(initialGroup) : null);
  const myGroups = (groups.data?.groups || []).filter((g) => !g.closed_at && g.members.some((m) => m.me && m.status === 'MEMBRE'));
  const isTimer = kind === 'minuterie';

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
  useEffect(() => {
    locate();
  }, []);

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

  // Route preview (recomputed when the mode changes; the duration follows the new route).
  useEffect(() => {
    if (!start || !dest) {
      setRoute(null);
      return undefined;
    }
    let stale = false;
    setRouting(true);
    setError(null);
    setCustomMin(null);
    post('/geo/route', { from: start, to: dest, mode, safe: options.safeRoute && mode !== 'voiture' })
      .then((r) => !stale && setRoute(r))
      .catch((e) => !stale && (setRoute(null), setError(errorText(e.code))))
      .finally(() => !stale && setRouting(false));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dest, mode, options.safeRoute, start && Math.round(start.lat * 1000), start && Math.round(start.lng * 1000)]);

  const toggle = (id) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const saveFav = async () => {
    if (!favName?.trim() || !dest) return;
    await post('/favorites', { label: favName.trim(), address: dest.address || dest.label, lat: dest.lat, lng: dest.lng, icon: 'other' }).catch(() => {});
    setFavName(null);
    setFavSaved(true);
  };

  const list = contacts.data?.contacts || [];
  const autoMin = route ? Math.max(1, Math.round(route.duration_s / 60)) : null;
  const minutes = customMin || autoMin;
  const sliderMax = autoMin ? Math.min(300, Math.max(60, Math.ceil((autoMin * 3) / 10) * 10)) : 60;
  const eta = route ? Date.now() + minutes * 60e3 + margin * 60e3 : null;

  const go = async () => {
    setError(null);
    setBusy(true);
    try {
      setAcc('tripOptions', options);
      const opts = { ...options, safeRoute: options.safeRoute && mode !== 'voiture', crash: options.crash && mode !== 'pied', plate: options.plate && mode === 'voiture' };
      if (isTimer) {
        await startTrip({ kind, start, dest: { label: `${t.tripKinds.minuterie} · ${timerMin} min` }, mode: 'pied', duration_min: timerMin, margin_min: 0, options: opts, contact_ids: [...(selected || [])] });
      } else {
        await startTrip({ kind, group_id: kind === 'groupe' ? groupId : undefined, dest, start, mode, margin_min: margin, duration_min: customMin || undefined, options: opts, contact_ids: [...(selected || [])] });
      }
    } catch (e) {
      setError(errorText(e.code));
    } finally {
      setBusy(false);
    }
  };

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
        <Button
          title={t.startSurveillance}
          icon="shield"
          big
          onPress={go}
          loading={busy}
          disabled={!start || !selected?.size || (isTimer ? false : !route) || (kind === 'groupe' && !groupId)}
        />
      }
    >
      <Segmented value={kind} onChange={setKind} options={['trajet', 'minuterie', 'groupe'].map((k) => ({ value: k, label: t.tripKinds[k] }))} />

      {kind === 'groupe' && (
        <View style={{ marginTop: space.m }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s }}>
            {myGroups.map((g) => (
              <Pressable key={g.id} onPress={() => setGroupId(g.id)} style={[s.chip, { flexDirection: row }, groupId === g.id && { backgroundColor: colors.violet }]}>
                <Icon name="users" size={14} color={groupId === g.id ? colors.white : colors.violet} />
                <Txt size="small" bold color={groupId === g.id ? colors.white : colors.text}>{g.name}</Txt>
              </Pressable>
            ))}
            <Pressable onPress={() => router.push('/group/new')} style={[s.chip, { flexDirection: row }]}>
              <Icon name="plus" size={14} color={colors.violet} />
              <Txt size="small" bold color={colors.violet}>{t.newGroup}</Txt>
            </Pressable>
          </ScrollView>
        </View>
      )}

      {isTimer ? (
        <Card notch style={{ marginTop: space.m }}>
          <Txt size="small">{t.timerHint}</Txt>
          <Row justify="space-between" align="flex-end" style={{ marginTop: space.l }}>
            <View>
              <Txt size="small">{t.timerLabel}</Txt>
              <Num size="hero" bold style={{ fontSize: 40, lineHeight: 48 }}>{fmtDuration(timerMin * 60)}</Num>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt size="small">{t.arrivalAt}</Txt>
              <Num size="title" bold color={colors.violet}>{time(Date.now() + timerMin * 60e3)}</Num>
            </View>
          </Row>
          <Slider
            style={{ marginTop: space.s, marginHorizontal: -space.s, height: 40 }}
            minimumValue={5}
            maximumValue={240}
            step={5}
            value={timerMin}
            onValueChange={(v) => setTimerMin(Math.round(v))}
            minimumTrackTintColor={colors.violet}
            maximumTrackTintColor={colors.surface2}
            thumbTintColor={colors.violet}
          />
        </Card>
      ) : null}

      {!isTimer && (<>
      {/* From → To */}
      <Card notch padded={false} style={{ marginTop: space.m }}>
        <Pressable onPress={pickStart} style={[s.place, { flexDirection: row }]} accessibilityRole="button">
          <View style={s.rail}>
            <View style={[s.dot, { backgroundColor: colors.blue }]} />
            <View style={s.railLine} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size="small">{t.from}</Txt>
            <Txt bold color={colors.text} numberOfLines={1}>{startManual ? start?.label || t.pinnedPlace : t.myPosition}</Txt>
          </View>
          {!start ? <ActivityIndicator color={colors.violet} /> : <Txt size="small" bold color={colors.violet}>{t.changeStart}</Txt>}
        </Pressable>
        <View style={[s.place, { flexDirection: row, paddingTop: 0 }]}>
          <View style={s.rail}>
            <View style={[s.dot, { backgroundColor: colors.red }]} />
          </View>
          {dest ? (
            <>
              <Pressable style={{ flex: 1 }} onPress={pickDest}>
                <Txt size="small">{t.to}</Txt>
                <Txt bold color={colors.text} numberOfLines={1}>{dest.label}</Txt>
              </Pressable>
              <Pressable onPress={() => { setDest(null); setRoute(null); setFavSaved(false); }} hitSlop={12} accessibilityLabel={t.cancel}>
                <Icon name="x" color={colors.textMuted} />
              </Pressable>
            </>
          ) : (
            <View style={{ flex: 1, gap: space.s }}>
              <Input value={query} onChangeText={onQuery} placeholder={t.searchPlace} icon="search" returnKeyType="search"
                right={searching ? <ActivityIndicator color={colors.violet} /> : null} />
              <Pressable onPress={pickDest} style={[s.mapChip, { flexDirection: row }]} accessibilityRole="button">
                <Icon name="map" size={16} color={colors.violet} />
                <Txt size="small" bold color={colors.violet}>{t.pickOnMap}</Txt>
              </Pressable>
            </View>
          )}
        </View>
      </Card>
      {startManual && (
        <Pressable onPress={useMyPosition} style={[s.inline, { flexDirection: row }]} hitSlop={8}>
          <Icon name="crosshair" size={16} color={colors.violet} />
          <Txt size="small" bold color={colors.violet}>{t.useMyPosition}</Txt>
        </Pressable>
      )}

      {!dest && results && (
        <Card padded={false} style={{ marginTop: space.s }}>
          {results.length === 0 ? (
            <View style={{ padding: space.l }}><Txt size="small">{t.noResults}</Txt></View>
          ) : (
            results.map((r, i) => (
              <View key={`${r.lat},${r.lng},${i}`}>
                {i > 0 && <Divider />}
                <ListItem icon="map-pin" iconColor={colors.blue} title={r.label} subtitle={r.address}
                  onPress={() => { setDest(r); setResults(null); setQuery(''); }} />
              </View>
            ))
          )}
        </Card>
      )}

      {!dest && !results && (favs.data?.favorites || []).length > 0 && (
        <Row wrap gap={space.s} style={{ marginTop: space.m }}>
          {favs.data.favorites.map((f) => (
            <Pressable key={f.id} style={[s.chip, { flexDirection: row }]} onPress={() => { setDest({ label: f.label, address: f.address, lat: f.lat, lng: f.lng }); setFavSaved(true); }}>
              <Icon name="star" size={14} color={colors.violet} />
              <Txt size="small" bold color={colors.text}>{f.label}</Txt>
            </Pressable>
          ))}
        </Row>
      )}

      {start && !results && (
        <View style={{ marginTop: space.l }}>
          <MapView style={s.map} route={route?.points} dest={dest} start={start} />
          {routing && (
            <View style={s.mapOverlay}>
              <ActivityIndicator color={colors.violet} />
              <Txt size="small" color={colors.text}>{t.routeCalculating}</Txt>
            </View>
          )}
          {dest && !favSaved && (
            favName === null ? (
              <Pressable onPress={() => setFavName('')} style={[s.inline, { flexDirection: row }]} hitSlop={8}>
                <Icon name="star" size={16} color={colors.violet} />
                <Txt size="small" bold color={colors.violet}>{t.saveFavorite}</Txt>
              </Pressable>
            ) : (
              <Row style={{ marginTop: space.m }} gap={space.s}>
                <Input style={{ flex: 1 }} value={favName} onChangeText={setFavName} placeholder={t.favoriteName} autoFocus onSubmitEditing={saveFav} />
                <Button title={t.save} variant="soft" onPress={saveFav} style={{ paddingHorizontal: 0 }} />
              </Row>
            )
          )}
        </View>
      )}

      <ErrorBox text={error} />

      {/* Travel mode */}
      <Section title={t.mode}>
        <Row gap={space.s}>
          {MODES.map((m) => {
            const on = mode === m.key;
            return (
              <Pressable key={m.key} onPress={() => setMode(m.key)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ flex: 1 }}>
                {on ? (
                  <LinearGradient colors={[colors.violet, colors.violet2]} style={[s.mode, glow(colors.violet, 0.5)]}>
                    <MaterialCommunityIcons name={m.icon} size={26} color={colors.white} />
                    <Txt size="small" bold color={colors.white} center numberOfLines={1}>{t.modes[m.key]}</Txt>
                  </LinearGradient>
                ) : (
                  <View style={[s.mode, { backgroundColor: colors.surface }]}>
                    <MaterialCommunityIcons name={m.icon} size={26} color={colors.textMuted} />
                    <Txt size="small" bold color={colors.textMuted} center numberOfLines={1}>{t.modes[m.key]}</Txt>
                  </View>
                )}
              </Pressable>
            );
          })}
        </Row>
      </Section>

      {/* Duration: slider, or tap the number to type it */}
      {route && (
        <Section title={t.durationLabel}>
          <Card>
            <Row justify="space-between" align="flex-end">
              {typing ? (
                <Row gap={space.xs} align="flex-end">
                  <TextInput
                    autoFocus
                    keyboardType="number-pad"
                    defaultValue={String(minutes)}
                    onEndEditing={(e) => {
                      const n = parseInt(e.nativeEvent.text.replace(/[^0-9]/g, ''), 10);
                      if (Number.isFinite(n)) setCustomMin(Math.min(600, Math.max(1, n)));
                      setTyping(false);
                    }}
                    onSubmitEditing={() => setTyping(false)}
                    style={s.durationInput}
                    selectionColor={colors.violet}
                  />
                  <Txt color={colors.textMuted} style={{ marginBottom: 8 }}>min</Txt>
                </Row>
              ) : (
                <Pressable onPress={() => setTyping(true)} accessibilityRole="button" accessibilityHint={t.tapToType}>
                  <Num size="hero" bold style={{ fontSize: 40, lineHeight: 48 }}>{fmtDuration(minutes * 60)}</Num>
                </Pressable>
              )}
              <View style={{ alignItems: 'flex-end' }}>
                <Txt size="small">{t.arrivalAt}</Txt>
                <Num size="title" bold color={colors.violet}>{time(eta)}</Num>
              </View>
            </Row>
            <Slider
              style={{ marginTop: space.s, marginHorizontal: -space.s, height: 40 }}
              minimumValue={1}
              maximumValue={Math.max(sliderMax, minutes)}
              step={1}
              value={minutes}
              onValueChange={(v) => setCustomMin(Math.round(v))}
              minimumTrackTintColor={colors.violet}
              maximumTrackTintColor={colors.surface2}
              thumbTintColor={colors.violet}
            />
            <Row justify="space-between">
              <Txt size="small" color={colors.textFaint}>{t.autoDuration(fmtDuration(route.duration_s))} · {fmtDistance(route.distance_m)}</Txt>
            </Row>
          </Card>
        </Section>
      )}

      {/* Safety margin */}
      <Section title={t.margin}>
        <Row gap={space.s}>
          {MARGINS.map((m) => {
            const on = margin === m;
            return (
              <Pressable key={m} onPress={() => setMargin(m)} style={[s.pill, on && s.pillOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                <Num size="small" bold color={on ? colors.white : colors.textMuted} center>{m === 0 ? '0' : `+${m}`} min</Num>
              </Pressable>
            );
          })}
        </Row>
        <Txt size="small" color={colors.textFaint}>{t.marginHint}</Txt>
      </Section>

      </>)}

      <View style={{ marginTop: space.xxl }}>
        <TripOptions
          value={options}
          onChange={setOptions}
          mode={isTimer ? 'pied' : mode}
          kind={kind}
          checklistKind={isTimer ? 'nature' : mode === 'voiture' ? 'route' : new Date().getHours() >= 20 || new Date().getHours() < 6 ? 'nuit' : 'ville'}
        />
        {route?.safe_score != null && options.safeRoute && !isTimer && (
          <Row gap={space.s} style={{ marginTop: space.s }}>
            <Icon name="sun" size={14} color={colors.orange} />
            <Txt size="small" color={colors.orange}>{t.litShare(Math.round(route.safe_score * 100))}</Txt>
          </Row>
        )}
      </View>

      {/* Contacts: tap avatars to include / exclude */}
      <Section title={t.shareWith} action={t.addContact} onAction={() => router.push('/contact/new')}>
        {list.length === 0 && !contacts.loading ? (
          <Empty icon="user-plus" text={t.noContactsYet} action={t.addContact} onAction={() => router.push('/contact/new')} />
        ) : (
          <Row wrap gap={space.m}>
            {list.map((c) => {
              const on = selected?.has(c.id);
              return (
                <Pressable key={c.id} onPress={() => toggle(c.id)} style={[s.person, on && s.personOn]} accessibilityRole="checkbox" accessibilityState={{ checked: !!on }}>
                  <View>
                    <Avatar name={c.name} size={44} color={on ? colors.violet : '#8A88A0'} />
                    {on && (
                      <View style={s.check}>
                        <Icon name="check" size={12} color={colors.white} />
                      </View>
                    )}
                  </View>
                  <Txt size="small" bold color={on ? colors.text : colors.textMuted} numberOfLines={1} center>{c.name.split(' ')[0]}</Txt>
                </Pressable>
              );
            })}
          </Row>
        )}
      </Section>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  place: { alignItems: 'center', gap: space.m, padding: space.l },
  rail: { width: 14, alignItems: 'center', alignSelf: 'stretch', paddingTop: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.surface },
  railLine: { flex: 1, width: 2, marginTop: 4, marginBottom: -26, borderRadius: 1, backgroundColor: c.line },
  mapChip: { alignSelf: 'flex-start', alignItems: 'center', gap: space.s, height: 36, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: tint(c.violet, 0.12) },
  chip: { alignItems: 'center', gap: space.s, height: 38, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: c.surface },
  map: { height: 220, borderRadius: radius.l },
  mapOverlay: { position: 'absolute', left: 0, right: 0, top: 0, height: 220, borderRadius: radius.l, alignItems: 'center', justifyContent: 'center', gap: space.s, backgroundColor: c.overlay },
  inline: { alignItems: 'center', gap: space.s, marginTop: space.m, minHeight: 32 },
  mode: { minHeight: 84, borderRadius: radius.l, alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingHorizontal: space.xs },
  durationInput: { minWidth: 72, fontSize: 40, fontFamily: font.bold, color: c.text, padding: 0 },
  pill: { flex: 1, height: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
  pillOn: { backgroundColor: c.violet },
  person: { width: 76, alignItems: 'center', gap: space.xs, paddingVertical: space.m, borderRadius: radius.l, backgroundColor: c.surface, borderWidth: 1.5, borderColor: 'transparent' },
  personOn: { borderColor: tint(c.violet, 0.6) },
  check: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: c.violet, borderWidth: 2, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' },
}));

