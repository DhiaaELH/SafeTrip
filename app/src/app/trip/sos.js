// Manual SOS (rule RG5). 5 seconds to cancel an accidental press (UC4 alternative 1a),
// then the trusted contacts are alerted with the last known position.
// The screen only says "your loved ones are alerted" once the server has confirmed it.
// If sending fails, it says so clearly, with "try again" and the emergency numbers.
// Without a running trip there is nobody to alert: it opens the emergency numbers.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import AlertActions from '../../components/AlertActions';
import { Button, Icon, Num, Screen, Txt } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { useTrip } from '../../lib/tracking';
import { colors, makeStyles, space } from '../../lib/theme';

const CANCEL_SECONDS = 5;
const close = () => (router.canGoBack() ? router.back() : router.replace('/trip'));

export default function Sos() {
  const styles = useStyles();
  const { t, errorText } = useI18n();
  const { live, sos, resolve, refresh } = useTrip();
  const [left, setLeft] = useState(CANCEL_SECONDS);
  const [phase, setPhase] = useState('countdown'); // countdown | sending | sent | failed
  const [error, setError] = useState(null);
  const tripRef = useRef(live?.trip);
  if (live?.trip) tripRef.current = live.trip;

  const send = async () => {
    setPhase('sending');
    setError(null);
    try {
      // Opened from the app icon right at start-up: the trip may not be loaded yet.
      if (!tripRef.current) {
        const r = await refresh();
        if (!r?.trip) {
          router.replace('/urgence/numeros');
          return;
        }
        tripRef.current = r.trip;
      }
      await sos();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setPhase('sent');
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError(errorText(e.code));
      setPhase('failed');
    }
  };

  useEffect(() => {
    if (phase !== 'countdown') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    if (left === 0) {
      send();
      return () => sub.remove();
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [left, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'countdown' || phase === 'sending') {
    return (
      <Screen bg={colors.redDeep} scroll={false} contentStyle={styles.center}
        footer={phase === 'countdown' ? <Button title={t.cancel} icon="x" variant="secondary" big onPress={close} /> : null}>
        <Txt size="title" bold center>{t.sosSending}</Txt>
        <View style={styles.count}>
          {phase === 'sending' ? (
            <ActivityIndicator size="large" color={colors.white} />
          ) : (
            <Num bold color={colors.white} style={{ fontSize: 96, lineHeight: 104 }} center>{left}</Num>
          )}
        </View>
        {phase === 'countdown' && <Txt center>{t.sosCancelHint}</Txt>}
      </Screen>
    );
  }

  if (phase === 'failed') {
    return (
      <Screen bg={colors.redDeep}
        footer={
          <>
            <Button title={t.retry} icon="refresh-cw" variant="danger" big onPress={send} />
            <Button title={t.hub.numbers} icon="phone" variant="secondary" onPress={() => router.push('/urgence/numeros')} />
          </>
        }>
        <View style={{ alignItems: 'center', gap: space.m, marginTop: space.xxl }}>
          <View style={[styles.icon, { backgroundColor: colors.orangeSoft }]}>
            <Icon name="wifi-off" size={44} color={colors.orange} />
          </View>
          <Txt size="title" bold center>{t.sosFailedTitle}</Txt>
          <Txt center>{t.sosFailedSub}</Txt>
          {error ? <Txt size="small" color={colors.orange} center>{error}</Txt> : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen bg={colors.redDeep}>
      <View style={{ alignItems: 'center', gap: space.m, marginTop: space.xxl, marginBottom: space.xxl }}>
        <View style={styles.icon}>
          <Icon name="alert-octagon" size={48} color={colors.red} />
        </View>
        <Txt size="title" bold center>{t.alertSentTitle}</Txt>
        <Txt center>{t.alertSentSub}</Txt>
      </View>
      <AlertActions
        trip={tripRef.current}
        onSafe={async (pin) => {
          await resolve(pin);
          close();
        }}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  center: { alignItems: 'center', justifyContent: 'center', gap: space.xl },
  count: { width: 200, height: 200, borderRadius: 100, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', borderWidth: 12, borderColor: colors.redSoft },
  icon: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.redSoft, alignItems: 'center', justifyContent: 'center' },
}));
