// The fake incoming call (ringtone + vibration), then an "in call" screen with a timer.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { Icon, Num, Txt } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { font, makeStyles, space } from '../../lib/theme';

export default function FakeCall() {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { name } = useLocalSearchParams();
  const [answered, setAnswered] = useState(false);
  const [secs, setSecs] = useState(0);
  const player = useRef(null);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    try {
      player.current = createAudioPlayer(require('../../../assets/sounds/ring.wav'));
      player.current.loop = true;
      player.current.play();
    } catch {
      // no sound: vibration only
    }
    Vibration.vibrate([0, 900, 1100], true);
    return () => {
      Vibration.cancel();
      player.current?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (!answered) return undefined;
    const timer = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => clearInterval(timer);
  }, [answered]);

  const stopRinging = () => {
    Vibration.cancel();
    try {
      player.current?.pause();
    } catch {
      // ignore
    }
  };
  const answer = () => {
    stopRinging();
    setAnswered(true);
  };
  const end = () => {
    stopRinging();
    router.back();
  };
  const initial = String(name || '?').charAt(0).toUpperCase();

  return (
    <LinearGradient colors={['#1C2A3A', '#0B1118']} style={[s.page, { paddingTop: insets.top + space.xxxl, paddingBottom: insets.bottom + space.xxxl }]}>
      <View style={{ alignItems: 'center' }}>
        <View style={s.avatar}>
          <Txt bold color="#FFFFFF" style={{ fontSize: 44, lineHeight: 54 }}>{initial}</Txt>
        </View>
        <Txt bold color="#FFFFFF" center style={{ fontSize: 30, lineHeight: 38, marginTop: space.xl, fontFamily: font.regular }}>{name}</Txt>
        {answered ? (
          <Num color="rgba(255,255,255,0.75)" center style={{ marginTop: space.s }}>
            {String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}
          </Num>
        ) : (
          <Txt color="rgba(255,255,255,0.75)" center style={{ marginTop: space.s }}>{t.incoming}</Txt>
        )}
      </View>
      {answered ? (
        <View style={{ alignItems: 'center' }}>
          <Pressable onPress={end} style={[s.round, { backgroundColor: '#EE3E5C' }]} accessibilityLabel={t.hangUp}>
            <Icon name="phone-off" size={30} color="#FFFFFF" />
          </Pressable>
          <Txt color="#FFFFFF" center style={{ marginTop: space.s }}>{t.hangUp}</Txt>
        </View>
      ) : (
        <View style={s.actions}>
          <View style={{ alignItems: 'center' }}>
            <Pressable onPress={end} style={[s.round, { backgroundColor: '#EE3E5C' }]} accessibilityLabel={t.decline}>
              <Icon name="phone-off" size={30} color="#FFFFFF" />
            </Pressable>
            <Txt color="#FFFFFF" center style={{ marginTop: space.s }}>{t.decline}</Txt>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Pressable onPress={answer} style={[s.round, { backgroundColor: '#22C55E' }]} accessibilityLabel={t.accept}>
              <Icon name="phone" size={30} color="#FFFFFF" />
            </Pressable>
            <Txt color="#FFFFFF" center style={{ marginTop: space.s }}>{t.accept}</Txt>
          </View>
        </View>
      )}
    </LinearGradient>
  );
}

const useStyles = makeStyles(() => ({
  page: { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between', paddingHorizontal: space.xxl },
  avatar: { width: 112, height: 112, borderRadius: 56, backgroundColor: '#5B6B7F', alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-around' },
  round: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
}));
