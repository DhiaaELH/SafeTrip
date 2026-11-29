// "Êtes-vous en sécurité ?" — shown when something unusual is detected.
// 60 s to answer before the trusted contacts are alerted (rules RG3/RG4).
import { useEffect, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import AlertActions from '../../components/AlertActions';
import PinModal from '../../components/PinModal';
import { useAuth } from '../../lib/auth';
import { Button, Icon, Num, Screen, Txt } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { useTrip } from '../../lib/tracking';
import { colors, makeStyles, radius, space } from '../../lib/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/trip'));

export default function Check() {
  const styles = useStyles();
  const { t, errorText } = useI18n();
  const { live, respond, resolve, refresh, setCheckOpen } = useTrip();
  const { user } = useAuth();
  const [pinAsk, setPinAsk] = useState(false);
  const [pinError, setPinError] = useState(null);
  const [anomaly, setAnomaly] = useState(live?.anomaly || null);
  const [phase, setPhase] = useState('ask'); // ask | waiting | alerted | safe
  const [left, setLeft] = useState(60);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const tripRef = useRef(live?.trip);
  if (live?.trip) tripRef.current = live.trip;

  useEffect(() => {
    setCheckOpen(true);
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true); // must answer
    return () => {
      setCheckOpen(false);
      sub.remove();
    };
  }, [setCheckOpen]);

  // Follow the server's view of the check.
  useEffect(() => {
    if (live?.anomaly) {
      setAnomaly(live.anomaly);
      return;
    }
    if (phase === 'safe' || phase === 'alerted') return;
    if (!live) {
      close(); // trip ended
      return;
    }
    const alerted = anomaly && live.alerts?.some((a) => a.anomaly_id === anomaly.id);
    if (alerted) setPhase('alerted');
    else if (phase === 'ask') close(); // answered elsewhere, or no check pending
  }, [live, anomaly, phase]);

  // Countdown.
  useEffect(() => {
    if (!anomaly || phase !== 'ask') return undefined;
    const tick = () => {
      const s = Math.max(0, Math.ceil((anomaly.deadline - Date.now()) / 1000));
      setLeft(s);
      if (s <= 10 && s > 0) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      if (s === 0) {
        setPhase('waiting');
        setTimeout(refresh, 2000);
        setTimeout(refresh, 6000);
        setTimeout(refresh, 10000);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [anomaly, phase, refresh]);

  const answer = async (a, pin) => {
    // "I'm OK" asks for the code when one is set (the duress code also works here).
    if (a === 'EN_SECURITE' && user?.pin_enabled && pin == null) {
      setPinAsk(true);
      return;
    }
    setBusy(a);
    setError(null);
    try {
      const r = await respond(a, pin);
      setPinAsk(false);
      setPinError(null);
      if (a === 'AIDE' || r?.status === 'SANS_REPONSE') setPhase('alerted');
      else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setPhase('safe');
        setTimeout(close, 1400);
      }
    } catch (e) {
      if (pinAsk || pin != null) setPinError(errorText(e.code));
      else setError(errorText(e.code));
    } finally {
      setBusy(null);
    }
  };

  if (phase === 'safe') {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <View style={[styles.bigIcon, { backgroundColor: colors.greenSoft, borderColor: colors.green }]}>
          <Icon name="check" size={48} color={colors.green} />
        </View>
        <Txt size="title" bold center>{t.imSafe}</Txt>
        <Txt center>{t.imSafeSub}</Txt>
      </Screen>
    );
  }

  if (phase === 'alerted' || phase === 'waiting') {
    return (
      <Screen bg={colors.redDeep}>
        <View style={{ alignItems: 'center', gap: space.m, marginTop: space.xxl, marginBottom: space.xxl }}>
          <View style={[styles.bigIcon, { backgroundColor: colors.redSoft, borderColor: colors.red }]}>
            <Icon name="alert-octagon" size={48} color={colors.red} />
          </View>
          <Txt size="title" bold center>{t.alertNoAnswerTitle}</Txt>
          <Txt center>{t.alertNoAnswerSub}</Txt>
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

  const progress = Math.max(0, Math.min(1, left / 60));
  return (
    <Screen
      scroll
      footer={
        <>
          <Button title={t.imSafe} sub={t.imSafeSub} icon="check-circle" iconRight="arrow-right" variant="safe" big loading={busy === 'EN_SECURITE'} onPress={() => answer('EN_SECURITE')} />
          <Button title={t.needHelp} sub={t.needHelpSub} icon="alert-octagon" variant="danger" big loading={busy === 'AIDE'} onPress={() => answer('AIDE')} />
        </>
      }
    >
      <View style={styles.reason}>
        <Icon name={anomaly?.type === 'VITESSE' ? 'zap' : 'alert-triangle'} color={colors.orange} />
        <View style={{ flex: 1 }}>
          <Txt bold color={colors.text}>{anomaly ? t[`anomaly${anomaly.type}`] : ''}</Txt>
          {anomaly?.type === 'VITESSE' && anomaly.value ? <Txt size="small">{t.speedHint(Math.round(anomaly.value))}</Txt> : null}
        </View>
      </View>

      <View style={styles.counter}>
        <Num bold color={left <= 10 ? colors.red : colors.text} style={{ fontSize: 96, lineHeight: 104 }} center>{left}</Num>
        <Txt size="small" center>{t.secondsLeft}</Txt>
        <View style={styles.track}>
          <View style={[styles.bar, { width: `${progress * 100}%`, backgroundColor: left <= 10 ? colors.red : colors.orange }]} />
        </View>
      </View>

      <Txt size="hero" bold center style={{ marginTop: space.xl }}>{t.areYouSafe}</Txt>
      <Txt center style={{ marginTop: space.m }}>{t.checkSub}</Txt>
      {error ? <Txt size="small" color={colors.red} center style={{ marginTop: space.m }}>{error}</Txt> : null}
      <PinModal visible={pinAsk} error={pinError} onCancel={() => { setPinAsk(false); setPinError(null); }} onSubmit={(pin) => answer('EN_SECURITE', pin)} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  center: { alignItems: 'center', justifyContent: 'center', gap: space.m },
  bigIcon: { width: 96, height: 96, borderRadius: 48, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  reason: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l, borderRadius: radius.l, backgroundColor: colors.orangeSoft, marginTop: space.l },
  counter: { marginTop: space.xxl, alignItems: 'center', padding: space.xl, borderRadius: radius.xl, borderTopLeftRadius: radius.notch, backgroundColor: colors.surface },
  track: { alignSelf: 'stretch', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.surface2, marginTop: space.l },
  bar: { height: 10, borderRadius: 5 },
}));
