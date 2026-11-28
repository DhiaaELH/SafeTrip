// The end of the trip: a small celebration and a summary (Peak-End rule).
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Button, Icon, Num, Row, Screen, Txt } from '../../components/ui';
import { fmtDistance, fmtDuration } from '../../lib/geo';
import { useI18n } from '../../lib/i18n';
import { useTrip } from '../../lib/tracking';
import { colors, space } from '../../lib/theme';

export default function Arrived() {
  const { t } = useI18n();
  const { lastEnded } = useTrip();
  const scale = useRef(new Animated.Value(0.6)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [scale, fade]);

  const trip = lastEnded?.trip;
  const duration = trip?.ended_at && trip?.started_at ? (trip.ended_at - trip.started_at) / 1000 : null;

  return (
    <Screen scroll={false} contentStyle={styles.center}
      footer={<Button title={t.backHome} icon="home" onPress={() => router.replace('/')} />}>
      <Animated.View style={[styles.badge, { transform: [{ scale }] }]}>
        <View style={styles.glow} />
        <Icon name="check" size={56} color={colors.green} />
      </Animated.View>
      <Animated.View style={{ opacity: fade, alignItems: 'center', gap: space.m }}>
        <Txt size="hero" bold center>{!trip || trip.end_reason === 'ARRIVE' ? t.arrivedTitle : t.tripEndedTitle}</Txt>
        <Txt center>{t.arrivedSub}</Txt>
        {trip && (
          <Row gap={1} style={styles.stats}>
            <View style={styles.stat}>
              <Txt size="small" center>{t.duration}</Txt>
              <Num size="title" bold color={colors.text} center>{fmtDuration(duration)}</Num>
            </View>
            <View style={styles.stat}>
              <Txt size="small" center>{t.distance}</Txt>
              <Num size="title" bold color={colors.text} center>{fmtDistance(trip.distance_m)}</Num>
            </View>
          </Row>
        )}
        {trip && <Txt size="small" center numberOfLines={2}>{trip.dest.label}</Txt>}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: space.xl },
  badge: { width: 120, height: 120, borderWidth: 3, borderColor: colors.green, backgroundColor: colors.greenSoft, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 168, height: 168, backgroundColor: colors.green, opacity: 0.08 },
  stats: { marginTop: space.l, backgroundColor: colors.line, borderWidth: 1, borderColor: colors.line, alignSelf: 'stretch' },
  stat: { flex: 1, backgroundColor: colors.surface, padding: space.l, gap: space.xs },
});
