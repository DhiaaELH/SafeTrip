// Pick a place on the map, like Google Maps: move the map under the fixed red pin.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import MapView from '../components/MapView';
import { Button, Card, Divider, Icon, Input, ListItem, Row, Txt } from '../components/ui';
import { get } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { deliverPick } from '../lib/picker';
import { colors, makeStyles, radius, space } from '../lib/theme';

const PIN_H = 44;

export default function Pick() {
  const styles = useStyles();
  const { kind, lat, lng } = useLocalSearchParams();
  const { t, row } = useI18n();
  const insets = useSafeAreaInsets();
  const map = useRef(null);
  const initial = lat && lng ? { lat: Number(lat), lng: Number(lng) } : null;
  const [center, setCenter] = useState(initial);
  const [label, setLabel] = useState(null);
  const [address, setAddress] = useState(null);
  const [looking, setLooking] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const geoTimer = useRef(null);
  const searchTimer = useRef(null);
  const skipNextReverse = useRef(false);

  // No starting point given: open on the current location.
  useEffect(() => {
    if (initial) return;
    (async () => {
      const p = await Location.requestForegroundPermissionsAsync();
      if (p.status !== 'granted') return;
      const loc = (await Location.getLastKnownPositionAsync()) || (await Location.getCurrentPositionAsync({}));
      if (loc) map.current?.goTo(loc.coords.latitude, loc.coords.longitude, 16);
    })().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Address of the place under the pin (after the map stops moving).
  const onCenter = (c) => {
    setCenter(c);
    if (skipNextReverse.current) {
      skipNextReverse.current = false;
      return;
    }
    clearTimeout(geoTimer.current);
    setLooking(true);
    geoTimer.current = setTimeout(async () => {
      try {
        const r = await get(`/geo/reverse?lat=${c.lat}&lng=${c.lng}`);
        setLabel(r.label);
        setAddress(r.address);
      } catch {
        setLabel(null);
        setAddress(null);
      } finally {
        setLooking(false);
      }
    }, 700);
  };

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
        const near = center ? `&lat=${center.lat}&lng=${center.lng}` : '';
        const r = await get(`/geo/search?q=${encodeURIComponent(q.trim())}${near}`);
        setResults(r.results);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 700);
  };

  const goToResult = (r) => {
    Keyboard.dismiss();
    setResults(null);
    setQuery('');
    setLabel(r.label);
    setAddress(r.address);
    skipNextReverse.current = true;
    map.current?.goTo(r.lat, r.lng, 17);
  };

  const myPosition = async () => {
    const p = await Location.requestForegroundPermissionsAsync();
    if (p.status !== 'granted') return;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
    if (loc) map.current?.goTo(loc.coords.latitude, loc.coords.longitude, 17);
  };

  const confirm = () => {
    if (!center) return;
    deliverPick({ lat: center.lat, lng: center.lng, label: label || t.pinnedPlace, address: address || label || t.pinnedPlace });
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        picker
        expandable={false}
        initialCenter={initial}
        onCenter={onCenter}
        onRecenter={myPosition}
        controlsTop={insets.top + 136}
      />

      {/* The fixed pin: its tip is exactly at the center of the map. */}
      <View pointerEvents="none" style={styles.pinWrap}>
        <View style={styles.pinHead}>
          <View style={styles.pinDot} />
        </View>
        <View style={styles.pinStem} />
        <View style={styles.pinShadow} />
      </View>

      {/* Top: back + search */}
      <View style={[styles.top, { paddingTop: insets.top + space.s }]}>
        <Row gap={space.s}>
          <Pressable onPress={() => router.back()} style={styles.back} accessibilityLabel="back" hitSlop={4}>
            <Icon name="arrow-left" size={22} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Txt size="small" bold color={colors.textMuted}>{(kind === 'start' ? t.pickStartTitle : t.pickDestTitle).toUpperCase()}</Txt>
          </View>
        </Row>
        <Input
          style={{ marginTop: space.s }}
          value={query}
          onChangeText={onQuery}
          placeholder={t.searchPlace}
          icon="search"
          returnKeyType="search"
          right={searching ? <ActivityIndicator color={colors.blue} /> : null}
        />
        {results && (
          <Card padded={false} style={{ marginTop: space.xs, maxHeight: 280 }}>
            {results.length === 0 ? (
              <View style={{ padding: space.l }}>
                <Txt size="small">{t.noResults}</Txt>
              </View>
            ) : (
              results.slice(0, 5).map((r, i) => (
                <View key={`${r.lat},${r.lng},${i}`}>
                  {i > 0 && <Divider />}
                  <ListItem icon="map-pin" iconColor={colors.textMuted} title={r.label} subtitle={r.address} onPress={() => goToResult(r)} />
                </View>
              ))
            )}
          </Card>
        )}
      </View>

      {/* Bottom: the place under the pin + confirm (thumb zone) */}
      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, space.l) }]}>
        <Row gap={space.m} align="flex-start">
          <View style={styles.placeIcon}>
            <Icon name="map-pin" color={kind === 'start' ? colors.blue : colors.red} />
          </View>
          <View style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
            {looking ? (
              <Row gap={space.s}>
                <ActivityIndicator color={colors.blue} size="small" />
                <Txt size="small">{t.locatingAddress}</Txt>
              </Row>
            ) : (
              <>
                <Txt bold color={colors.text} numberOfLines={1}>{label || t.pinnedPlace}</Txt>
                <Txt size="small" numberOfLines={2}>{address || t.movePin}</Txt>
              </>
            )}
          </View>
        </Row>
        <Pressable onPress={myPosition} style={[styles.linkRow, { flexDirection: row }]} hitSlop={6}>
          <Icon name="crosshair" size={16} color={colors.blue} />
          <Txt size="small" bold color={colors.blue}>{t.useMyPosition}</Txt>
        </Pressable>
        <Button title={t.confirmPlace} icon="check" onPress={confirm} disabled={!center} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pinWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  // Shift up by the pin height so the stem's bottom sits on the exact center.
  pinHead: {
    marginTop: -PIN_H,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.red,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  pinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  pinStem: { width: 3, height: PIN_H - 30, backgroundColor: colors.white },
  pinShadow: { position: 'absolute', top: '50%', marginTop: -2, width: 10, height: 4, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.45)' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: space.l, paddingBottom: space.m, backgroundColor: colors.overlay, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  back: { width: 44, height: 44, borderRadius: radius.m, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.l, gap: space.m, backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  placeIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  linkRow: { alignItems: 'center', gap: space.s, minHeight: 32 },
}));
