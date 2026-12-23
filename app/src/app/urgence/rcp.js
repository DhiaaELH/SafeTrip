// CPR coach: a 110-per-minute metronome (sound + vibration), a 30-compression counter,
// a pause for 2 rescue breaths (or hands-only), and the elapsed time.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Switch, Vibration, View } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import Illustration from '../../components/illustrations/Illustration';
import { Button, Header, Num, Row, Screen, Txt } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { say } from '../../lib/speak';
import { colors, makeStyles, radius, space } from '../../lib/theme';
import { callNumber } from '../../lib/links';

const BPM = 110;
const BEAT_MS = Math.round(60000 / BPM);
const BREATH_MS = 5000;

export default function CprCoach() {
  const s = useStyles();
  const { t, lang, row } = useI18n();
  const [running, setRunning] = useState(false);
  const [handsOnly, setHandsOnly] = useState(false);
  const [count, setCount] = useState(0);
  const [cycles, setCycles] = useState(0);
  const [breathing, setBreathing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const pulse = useRef(new Animated.Value(1)).current;
  const player = useRef(null);
  const timers = useRef({});

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    player.current = createAudioPlayer(require('../../../assets/sounds/click.wav'));
    return () => {
      player.current?.remove?.();
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const beat = () => {
    try {
      player.current?.seekTo(0);
      player.current?.play();
    } catch {
      // sound unavailable: vibration only
    }
    Vibration.vibrate(35);
    Animated.sequence([
      Animated.timing(pulse, { toValue: 0.86, duration: 120, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
  };

  const runCycle = (handsOnlyMode) => {
    let n = 0;
    timers.current.beat = setInterval(() => {
      n += 1;
      setCount(n);
      beat();
      if (n >= 30 && !handsOnlyMode) {
        clearInterval(timers.current.beat);
        setBreathing(true);
        say(t.cprBreaths, lang);
        timers.current.breath = setTimeout(() => {
          setBreathing(false);
          setCycles((c) => c + 1);
          setCount(0);
          runCycle(handsOnlyMode);
        }, BREATH_MS);
      } else if (n >= 30) {
        n = 0;
        setCycles((c) => c + 1);
      }
    }, BEAT_MS);
  };

  const start = () => {
    setRunning(true);
    setCount(0);
    setCycles(0);
    setElapsed(0);
    activateKeepAwakeAsync('cpr').catch(() => {});
    const t0 = Date.now();
    timers.current.clock = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000);
    runCycle(handsOnly);
  };

  function stop() {
    Object.values(timers.current).forEach((x) => {
      clearInterval(x);
      clearTimeout(x);
    });
    timers.current = {};
    setRunning(false);
    setBreathing(false);
    deactivateKeepAwake('cpr');
  }

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <Screen
      header={<Header title={t.cprTitle} back />}
      footer={
        <>
          {running ? (
            <Button title={t.cprStop} icon="square" variant="secondary" big onPress={stop} />
          ) : (
            <Button title={t.cprStart} icon="play" variant="danger" big onPress={start} />
          )}
          <Button title={t.callNum('190')} icon="phone" variant="ghost" onPress={() => callNumber('190')} />
        </>
      }
    >
      <View style={s.stage}>
        <Animated.View style={[s.heart, breathing && s.heartBreath, { transform: [{ scale: pulse }] }]}>
          {breathing ? (
            <Txt size="title" bold color={colors.white} center>{t.cprBreaths}</Txt>
          ) : (
            <>
              <Num bold color={colors.white} style={{ fontSize: 72, lineHeight: 80 }} center>{running ? count : 30}</Num>
              <Txt size="small" bold color="rgba(255,255,255,0.85)" center>{running ? t.cprPush : '× 30'}</Txt>
            </>
          )}
        </Animated.View>
        <Row gap={space.xxl} justify="center" style={{ marginTop: space.xl }}>
          <View>
            <Txt size="small" center>{t.cprElapsed}</Txt>
            <Num size="title" bold center>{mm}:{ss}</Num>
          </View>
          <View>
            <Txt size="small" center>{t.cprCycles}</Txt>
            <Num size="title" bold center>{cycles}</Num>
          </View>
          <View>
            <Txt size="small" center>BPM</Txt>
            <Num size="title" bold center>{BPM}</Num>
          </View>
        </Row>
      </View>

      <Txt center style={{ marginTop: space.l }}>{t.cprHint}</Txt>

      <Pressable onPress={() => !running && setHandsOnly(!handsOnly)} style={[s.option, { flexDirection: row }]}>
        <Txt bold color={colors.text} style={{ flex: 1 }}>{t.cprHandsOnly}</Txt>
        <Switch value={handsOnly} onValueChange={setHandsOnly} disabled={running} trackColor={{ true: colors.violet, false: colors.surface2 }} thumbColor={colors.white} />
      </Pressable>

      <View style={{ marginTop: space.l }}>
        <Illustration name="cpr_hands" />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  stage: { alignItems: 'center', marginTop: space.l },
  heart: { width: 200, height: 200, borderRadius: 100, backgroundColor: c.red, alignItems: 'center', justifyContent: 'center', borderWidth: 10, borderColor: c.redSoft },
  heartBreath: { backgroundColor: c.blue, borderColor: c.blueSoft },
  option: { marginTop: space.l, alignItems: 'center', gap: space.m, padding: space.l, borderRadius: radius.l, backgroundColor: c.surface },
}));
