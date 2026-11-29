import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import MapView from './MapView';
import PinModal from './PinModal';
import ZoneReport, { ZONE_COLORS } from './ZoneReport';
import { useAuth } from '../lib/auth';
import { useTripExtras } from '../lib/tripExtras';
import { uploadMedia } from '../lib/upload';
import { Badge, Button, Card, ErrorBox, Header, Icon, Num, Row, Screen, Txt } from './ui';
import { fmtDistance, nearestIndex, remainingDistance } from '../lib/geo';
import { useI18n } from '../lib/i18n';
import { useTrip } from '../lib/tracking';
import { colors, makeStyles, radius, safetyColor, space } from '../lib/theme';

export default function LiveTrip() {
  const styles = useStyles();
  const { t, time, row, ago } = useI18n();
  const { live, lastPos, online, weakGps, demo, endTrip, extend, resolve, simulate, reassure, simulating, setSimulating, queued } = useTrip();
  const { user } = useAuth();
  const ex = useTripExtras();
  const [pinAsk, setPinAsk] = useState(false);
  const [pinError, setPinError] = useState(null);
  const [reporting, setReporting] = useState(false);
  const [plateBusy, setPlateBusy] = useState(false);
  const [reassured, setReassured] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  if (!live) return null;
  const trip = live.trip;
  const color = safetyColor(trip.safety);
  const pos = lastPos || trip.last;
  const minutesLeft = Math.round((trip.eta - now) / 60e3);
  const remaining = pos ? remainingDistance(pos, trip.route, trip.dest) : trip.distance_m;
  // Show only the part of the planned route still ahead.
  const routeAhead = pos && trip.route?.length > 1 ? trip.route.slice(nearestIndex(pos, trip.route)) : trip.route;
  const hasAlert = live.alerts?.length > 0;
  const pingOpen = trip.ping && (!trip.reassured_at || trip.reassured_at < trip.ping.at);

  const isTimer = trip.kind === 'minuterie';

  const takePlate = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const r = await ImagePicker.launchCameraAsync({ quality: 0.5, mediaTypes: ['images'] });
    if (r.canceled || !r.assets?.[0]) return;
    setPlateBusy(true);
    try {
      await uploadMedia(trip.id, r.assets[0].uri, 'plaque', 'image/jpeg');
      ex.setNeedPlate(false);
    } catch {
      setError(t.errors.generic);
    } finally {
      setPlateBusy(false);
    }
  };

  const statusText = trip.safety === 'ALERTE' ? t.statusAlert : trip.safety === 'VERIFICATION' ? t.statusChecking : t.statusSafe;

  const sendReassure = () =>
    run('reassure', async () => {
      await reassure();
      setReassured(true);
      setTimeout(() => setReassured(false), 3000);
    });

  const run = async (key, fn) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e.code === 'network' ? t.errors.network : t.errors.generic);
    } finally {
      setBusy(null);
    }
  };

  const confirmEnd = () =>
    Alert.alert(t.endTrip, t.endTripConfirm, [
      { text: t.cancel, style: 'cancel' },
      { text: t.confirm, onPress: () => run('end', async () => { await endTrip('MANUEL'); router.push('/trip/arrived'); }) },
    ]);

  return (
    <Screen
      tabs
      padded={false}
      header={<Header title={t.liveTracking} subtitle={trip.dest.label} right={<View style={{ paddingRight: space.s }}><Badge text={statusText} color={color} /></View>} />}
      footer={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.sosHint}
          onPress={() => router.push('/trip/sos')}
          style={({ pressed }) => [styles.sos, { flexDirection: row }, pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }]}
        >
          <View style={styles.sosIcon}>
            <Icon name="alert-octagon" size={24} color={colors.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size="title" bold color={colors.white}>{t.sos}</Txt>
            <Txt size="small" color="rgba(255,255,255,0.85)">{t.sosHint}</Txt>
          </View>
          <Icon name="chevron-right" color={colors.white} />
        </Pressable>
      }
    >
      <View>
        <MapView
          style={{ height: 280 }}
          route={routeAhead}
          trail={live.trail}
          dest={trip.dest}
          me={pos ? { lat: pos.lat, lng: pos.lng, color } : null}
          markers={(ex.zones || []).map((z) => ({ id: `z${z.id}`, lat: z.lat, lng: z.lng, color: ZONE_COLORS[z.type], radius: 60, size: 12, label: t.zoneTypes[z.type] }))}
          follow
        />
        {(!online || weakGps) && (
          <Row style={styles.mapBanner} gap={space.s}>
            <Icon name={!online ? 'wifi-off' : 'crosshair'} size={16} color={colors.orange} />
            <Txt size="small" color={colors.text} style={{ flex: 1 }}>{!online ? t.offline : t.gpsWeak}</Txt>
          </Row>
        )}
      </View>

      <View style={{ padding: space.l, gap: space.l }}>
        {hasAlert && (
          <Card accent={colors.red} style={{ backgroundColor: colors.redDeep, gap: space.m }}>
            <Txt bold color={colors.text}>{t.alertSentTitle}</Txt>
            <Txt size="small">{t.alertSentSub}</Txt>
            <Button title={t.imSafeNow} variant="safe" icon="check-circle" loading={busy === 'resolve'} onPress={() => (user?.pin_enabled ? setPinAsk(true) : run('resolve', () => resolve()))} />
          </Card>
        )}

        {pingOpen && !hasAlert && (
          <Card accent={colors.blue} style={{ gap: space.m }}>
            <Row gap={space.s}>
              <Icon name="message-circle" color={colors.blue} />
              <Txt bold color={colors.text} style={{ flex: 1 }}>{t.pingFrom(trip.ping.from)}</Txt>
              <Txt size="small">{ago(trip.ping.at)}</Txt>
            </Row>
            <Button title={t.imSafe} variant="safe" icon="check" loading={busy === 'reassure'} onPress={sendReassure} />
          </Card>
        )}

        {ex.needPlate && (
          <Card accent={colors.blue} style={{ gap: space.m }}>
            <Row gap={space.s}>
              <Icon name="camera" color={colors.blue} />
              <Txt bold color={colors.text} style={{ flex: 1 }}>{t.platePrompt}</Txt>
            </Row>
            <Row gap={space.s}>
              <Button title={t.skip} variant="ghost" style={{ flex: 1 }} onPress={() => ex.setNeedPlate(false)} />
              <Button title={t.takePhoto} icon="camera" loading={plateBusy} style={{ flex: 1.5 }} onPress={takePlate} />
            </Row>
          </Card>
        )}
        {ex.weather?.alerts?.length > 0 && (
          <Card accent={colors.orange}>
            {ex.weather.alerts.map((a) => (
              <Row key={a} gap={space.s}>
                <Icon name="cloud-lightning" size={18} color={colors.orange} />
                <Txt size="small" bold color={colors.text} style={{ flex: 1 }}>{t.weather[a]}</Txt>
              </Row>
            ))}
          </Card>
        )}
        {ex.fatigue && (
          <Card accent={colors.orange} style={{ gap: space.m }}>
            <Txt bold color={colors.text}>{t.fatigueTitle}</Txt>
            <Txt size="small">{t.fatigueSub}</Txt>
            <Row gap={space.s}>
              <Button title={t.tookBreak} variant="ghost" style={{ flex: 1 }} onPress={ex.tookBreak} />
              <Button title={t.findRest} icon="map-pin" style={{ flex: 1.4 }} onPress={() => router.push({ pathname: '/urgence/proximite', params: { cat: 'aire' } })} />
            </Row>
          </Card>
        )}
        {ex.zoneWarn && (
          <Pressable onPress={ex.dismissZone}>
            <Card accent={ZONE_COLORS[ex.zoneWarn.type]}>
              <Row gap={space.s}>
                <Icon name="alert-triangle" size={18} color={ZONE_COLORS[ex.zoneWarn.type]} />
                <Txt size="small" bold color={colors.text} style={{ flex: 1 }}>{t.zoneNear(t.zoneTypes[ex.zoneWarn.type])}</Txt>
                <Icon name="x" size={16} color={colors.textMuted} />
              </Row>
            </Card>
          </Pressable>
        )}
        {ex.batteryLow && (
          <Card accent={colors.orange}>
            <Row gap={space.s}>
              <Icon name="battery" size={18} color={colors.orange} />
              <Txt size="small" color={colors.text} style={{ flex: 1 }}>{t.batteryLow}</Txt>
            </Row>
          </Card>
        )}
        {queued > 0 && <Txt size="small" center color={colors.orange}>{t.queued(queued)}</Txt>}

        {isTimer ? (
          <View style={[styles.cell, { alignItems: 'center' }]}>
            <Txt size="small">{t.timerLabel}</Txt>
            <Num size="hero" bold color={minutesLeft < 0 ? colors.orange : colors.text} style={{ fontSize: 48, lineHeight: 56 }}>{time(trip.eta)}</Num>
            <Txt size="small" bold color={minutesLeft < 0 ? colors.orange : colors.green}>{minutesLeft >= 0 ? t.inMin(minutesLeft) : t.late(-minutesLeft)}</Txt>
            <Button title={t.imOkEnd} icon="check-circle" variant="safe" style={{ alignSelf: 'stretch', marginTop: space.l }} loading={busy === 'end'} onPress={() => run('end', async () => { await endTrip('ARRIVE'); router.push('/trip/arrived'); })} />
          </View>
        ) : (
        <View style={[styles.grid, { flexDirection: row }]}>
          <View style={[styles.cell, { flex: 1.3 }]}>
            <Txt size="small">{t.eta}</Txt>
            <Num size="hero" bold color={colors.text}>{time(trip.eta)}</Num>
            <Txt size="small" bold color={minutesLeft < 0 ? colors.orange : colors.green}>
              {minutesLeft >= 0 ? t.inMin(minutesLeft) : t.late(-minutesLeft)}
            </Txt>
          </View>
          <View style={[styles.cell, { flex: 1 }]}>
            <Txt size="small">{t.remaining}</Txt>
            <Num size="title" bold color={colors.text}>{fmtDistance(remaining)}</Num>
            <Txt size="small">{t.modes[trip.mode]}</Txt>
          </View>
        </View>
        )}

        {/* Quick actions */}
        <Row gap={space.s}>
          {[
            ...(trip.mode === 'voiture' ? [{ key: 'breakdown', icon: 'tool', color: colors.orange, go: () => router.push('/urgence/panne') }] : []),
            { key: 'fakeCall', icon: 'phone-incoming', color: colors.blue, go: () => router.push('/urgence/faux-appel') },
            { key: 'zone', icon: 'flag', color: colors.pink, go: () => setReporting(true) },
            { key: 'nearby', icon: 'map-pin', color: colors.green, go: () => router.push('/urgence/proximite') },
          ].map((a) => (
            <Pressable key={a.key} onPress={a.go} style={styles.quick} accessibilityRole="button">
              <Icon name={a.icon} size={20} color={a.color} />
              <Txt size="small" bold color={colors.text} center numberOfLines={1} style={{ fontSize: 11 }}>{t.act[a.key]}</Txt>
            </Pressable>
          ))}
        </Row>

        <Card padded={false}>
          <Row style={{ padding: space.l }} gap={space.m}>
            <Icon name="users" color={colors.blue} />
            <View style={{ flex: 1 }}>
              <Txt bold color={colors.text}>{t.sharedWith(trip.contacts.length)}</Txt>
              <Txt size="small" numberOfLines={1}>{trip.contacts.map((c) => c.name).join(', ')}</Txt>
            </View>
          </Row>
          <Row gap={1} style={{ borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.line }}>
            <Pressable style={[styles.action, { flex: 2 }]} onPress={sendReassure} accessibilityRole="button">
              <Icon name={reassured ? 'check' : 'message-circle'} size={18} color={colors.green} />
              <Txt size="small" bold color={colors.text} numberOfLines={2} style={{ flexShrink: 1 }}>{reassured ? t.reassureSent : t.reassure}</Txt>
            </Pressable>
            <Pressable style={styles.action} onPress={() => run('extend', () => extend(10))} accessibilityRole="button">
              <Icon name="clock" size={18} color={colors.blue} />
              <Txt size="small" bold color={colors.text}>{t.addTime}</Txt>
            </Pressable>
          </Row>
        </Card>

        {demo && (
          <Card style={{ gap: space.m, borderStyle: 'dashed' }}>
            <Txt size="small" bold color={colors.orange}>{t.demoTitle.toUpperCase()}</Txt>
            <Button
              title={simulating ? t.simStop : t.simMove}
              icon={simulating ? 'pause' : 'play'}
              variant={simulating ? 'secondary' : 'soft'}
              onPress={() => setSimulating(!simulating)}
            />
            <Row gap={space.s} wrap>
              {['DETOUR', 'ARRET', 'RETARD', 'VITESSE', 'ACCIDENT'].map((k) => (
                <Button key={k} title={t.anomalyShort[k]} variant="ghost" style={{ flexBasis: '47%', flexGrow: 1 }} onPress={() => simulate(k)} />
              ))}
            </Row>
          </Card>
        )}

        <ErrorBox text={error} />

        <Button title={t.endTrip} variant="ghost" icon="flag" loading={busy === 'end'} onPress={confirmEnd} />
        <Row gap={space.s} justify="center">
          <Icon name="info" size={14} color={colors.textFaint} />
          <Txt size="small" color={colors.textFaint}>{t.keepOpen}</Txt>
        </Row>
      </View>
      <ZoneReport visible={reporting} onClose={() => setReporting(false)} position={pos} onSent={ex.addZone} />
      <PinModal
        visible={pinAsk}
        error={pinError}
        onCancel={() => { setPinAsk(false); setPinError(null); }}
        onSubmit={async (pin) => {
          try {
            await resolve(pin);
            setPinAsk(false);
            setPinError(null);
          } catch (e) {
            setPinError(t.errors[e.code] || t.errors.generic);
          }
        }}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  mapBanner: { position: 'absolute', left: space.l, right: space.l, top: space.l, padding: space.m, borderRadius: radius.m, backgroundColor: colors.overlay },
  grid: { gap: space.s },
  cell: { backgroundColor: colors.surface, padding: space.l, gap: space.xs, borderRadius: radius.l },
  quick: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: radius.m, backgroundColor: colors.surface, paddingHorizontal: 4 },
  action: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, backgroundColor: colors.surface2, borderRadius: radius.m },
  sos: { minHeight: 72, alignItems: 'center', gap: space.l, paddingHorizontal: space.l, borderRadius: radius.l, borderTopLeftRadius: radius.notch, backgroundColor: colors.red },
  sosIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
}));
