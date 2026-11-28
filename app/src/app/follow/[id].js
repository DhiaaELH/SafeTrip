// "Vue compagnon": a trusted contact follows the traveller's trip.
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as SMS from 'expo-sms';
import MapView from '../../components/MapView';
import { Badge, Button, Card, Empty, Header, Icon, Num, Row, Screen, Txt } from '../../components/ui';
import { EMERGENCY_NUMBER } from '../../lib/config';
import { useI18n } from '../../lib/i18n';
import { colors, safetyColor, space } from '../../lib/theme';
import { useData } from '../../lib/useData';

export default function Follow() {
  const { id } = useLocalSearchParams();
  const { t, time, ago, row } = useI18n();
  const { data, error, loading } = useData(`/trips/${id}/live`, { interval: 5000 });
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((x) => x + 1), 5000);
    return () => clearInterval(timer);
  }, []);

  if (!data) {
    return (
      <Screen header={<Header title={t.companionView} back />}>
        {!loading && <Empty icon="eye-off" title={error === 'acces_refuse' ? t.shareEnded : t.errors[error] || t.errors.generic} />}
      </Screen>
    );
  }

  if (data.ended) {
    const arrived = data.trip.end_reason === 'ARRIVE';
    return (
      <Screen header={<Header title={t.companionView} back />}>
        <Empty
          icon={arrived ? 'check-circle' : 'flag'}
          color={arrived ? colors.green : colors.blue}
          title={arrived ? t.arrivedTitle : t.tripEndedTitle}
          text={`${data.trip.dest.label} · ${t.shareEnded}`}
          action={t.backHome}
          onAction={() => router.replace('/')}
        />
      </Screen>
    );
  }

  const { trip, traveler, trail, anomaly, alerts } = data;
  const name = traveler.name;
  const sos = alerts.find((a) => a.type === 'SOS');
  const color = safetyColor(trip.safety);
  const title = alerts.length ? (sos ? t.sosFrom(name) : t.noAnswerFrom(name)) : anomaly ? t.checkingFor(name) : t.isSafe(name);
  const last = trip.last;
  const minutesLeft = Math.round((trip.eta - Date.now()) / 60e3);
  const phone = traveler.phone?.replace(/[^+0-9]/g, '');

  return (
    <Screen
      padded={false}
      header={<Header title={t.companionView} subtitle={name} back right={<View style={{ paddingRight: space.s }}><Badge text={trip.safety === 'ALERTE' ? t.statusAlert : trip.safety === 'VERIFICATION' ? t.statusChecking : t.statusSafe} color={color} /></View>} />}
      footer={
        <>
          {alerts.length > 0 && <Button title={t.call197} icon="phone" variant="danger" onPress={() => Linking.openURL(`tel:${EMERGENCY_NUMBER}`)} />}
          {phone ? (
            <Row gap={space.s}>
              <Button title={t.callTraveler(name.split(' ')[0])} icon="phone" variant={alerts.length ? 'secondary' : 'primary'} style={{ flex: 1.4 }} onPress={() => Linking.openURL(`tel:${phone}`)} />
              <Button title={t.askOk} icon="message-square" variant="secondary" style={{ flex: 1, paddingHorizontal: space.m }}
                onPress={async () => (await SMS.isAvailableAsync()) && SMS.sendSMSAsync([phone], t.askOkSms)} />
            </Row>
          ) : null}
        </>
      }
    >
      <View style={[styles.status, { borderLeftColor: color, flexDirection: row }, alerts.length > 0 && { backgroundColor: colors.redDeep }]}>
        <Icon name={alerts.length ? 'alert-octagon' : anomaly ? 'alert-triangle' : 'shield'} size={24} color={color} />
        <View style={{ flex: 1 }}>
          <Txt bold color={colors.text}>{title}</Txt>
          <Txt size="small" numberOfLines={1}>{trip.dest.label}</Txt>
        </View>
      </View>

      <MapView style={{ height: 300 }} route={trip.route} trail={trail} dest={trip.dest} me={last ? { lat: last.lat, lng: last.lng, color } : null} follow />

      <View style={{ padding: space.l, gap: space.l }}>
        <View style={[styles.grid, { flexDirection: row }]}>
          <View style={styles.cell}>
            <Txt size="small">{t.eta}</Txt>
            <Num size="hero" bold color={colors.text}>{time(trip.eta)}</Num>
            <Txt size="small" bold color={minutesLeft < 0 ? colors.orange : colors.green}>
              {minutesLeft >= 0 ? t.inMin(minutesLeft) : t.late(-minutesLeft)}
            </Txt>
          </View>
          <View style={styles.cell}>
            <Txt size="small">{t.lastUpdate}</Txt>
            <Num size="title" bold color={last && Date.now() - last.at > 120e3 ? colors.orange : colors.text}>{last ? ago(last.at) : '—'}</Num>
            {last?.battery != null && (
              <Row gap={space.xs}>
                <Icon name="battery" size={14} color={last.battery < 0.2 ? colors.red : colors.textMuted} />
                <Num size="small">{Math.round(last.battery * 100)} %</Num>
              </Row>
            )}
          </View>
        </View>
        {alerts.map((a) => (
          <Card key={a.id} accent={colors.red}>
            <Txt bold color={colors.text}>{t.alertType[a.type]}</Txt>
            <Num size="small">
              {time(a.created_at)}
              {a.lat != null ? ` · GPS ${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}` : ''}
            </Num>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: { alignItems: 'center', gap: space.m, padding: space.l, backgroundColor: colors.surface, borderLeftWidth: 4 },
  grid: { gap: 1, backgroundColor: colors.line, borderWidth: 1, borderColor: colors.line },
  cell: { flex: 1, backgroundColor: colors.surface, padding: space.l, gap: space.xs },
});
