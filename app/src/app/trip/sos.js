// Manual SOS (rule RG5). 5 seconds to cancel an accidental press (UC4 alternative 1a),
// then the trusted contacts are alerted with the last known position.
import { useEffect, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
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
  const { live, sos, resolve } = useTrip();
  const [left, setLeft] = useState(CANCEL_SECONDS);
  const [phase, setPhase] = useState('countdown'); // countdown | sent
  const [error, setError] = useState(null);
  const tripRef = useRef(live?.trip);
  if (live?.trip) tripRef.current = live.trip;

  useEffect(() => {
    if (phase !== 'countdown') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    if (left === 0) {
      setPhase('sent');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      sos().catch((e) => setError(errorText(e.code)));
      return () => sub.remove();
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [left, phase, sos, errorText]);

  if (phase === 'countdown') {
    return (
      <Screen bg={colors.redDeep} scroll={false} contentStyle={styles.center}
        footer={<Button title={t.cancel} icon="x" variant="secondary" big onPress={close} />}>
        <Txt size="title" bold center>{t.sosSending}</Txt>
        <View style={styles.count}>
          <Num bold color={colors.white} style={{ fontSize: 96, lineHeight: 104 }} center>{left}</Num>
        </View>
        <Txt center>{t.sosCancelHint}</Txt>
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
        {error ? <Txt size="small" color={colors.orange} center>{error}</Txt> : null}
      </View>
      <AlertActions
        trip={tripRef.current}
        onSafe={async () => {
          await resolve().catch(() => {});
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
