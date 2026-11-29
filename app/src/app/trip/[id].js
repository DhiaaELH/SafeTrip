// Details of a past trip: map, timeline of checks and alerts, shareable safety log.
import { Share, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import MapView from '../../components/MapView';
import { Badge, Button, Card, Header, Icon, Num, Row, Screen, Section, Txt } from '../../components/ui';
import { fmtDistance } from '../../lib/geo';
import { useI18n } from '../../lib/i18n';
import { colors, makeStyles, space } from '../../lib/theme';
import { useData } from '../../lib/useData';
import { tripBadge } from '../../lib/format';

export default function TripDetail() {
  const styles = useStyles();
  const { id } = useLocalSearchParams();
  const { t, time, date, row } = useI18n();
  const { data } = useData(`/trips/${id}`);

  if (!data) return <Screen header={<Header title={t.tripDetail} back />} />;
  const { trip, trail, anomalies, alerts } = data;

  const events = [
    { at: trip.started_at, icon: 'navigation', color: colors.blue, title: t.evStart, text: t.modes[trip.mode] },
    ...anomalies.map((a) => ({
      at: a.created_at,
      icon: 'alert-triangle',
      color: a.status === 'EN_SECURITE' ? colors.orange : colors.red,
      title: `${t.evAnomaly} : ${t[`anomaly${a.type}`]}`,
      text: t.answer[a.status],
    })),
    ...alerts.map((a) => ({
      at: a.created_at,
      icon: 'alert-octagon',
      color: colors.red,
      title: `${t.evAlert} : ${t.alertType[a.type]}`,
      text: a.lat != null ? `GPS ${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}` : '',
    })),
    ...(trip.ended_at ? [{ at: trip.ended_at, icon: 'flag', color: colors.green, title: t.evEnd, text: t.endReason[trip.end_reason] || '' }] : []),
  ].sort((a, b) => a.at - b.at);

  const exportLog = () => {
    const lines = [
      `SafeTrip — ${t.tripDetail}`,
      `${t.to}: ${trip.dest.label}`,
      `${date(trip.started_at)} ${time(trip.started_at)}${trip.ended_at ? ` → ${time(trip.ended_at)}` : ''}`,
      `${t.distance}: ${fmtDistance(trip.distance_m)}`,
      '',
      `${t.timeline}:`,
      ...events.map((e) => `${time(e.at)}  ${e.title}${e.text ? ` (${e.text})` : ''}`),
    ];
    Share.share({ message: lines.join('\n') });
  };

  const b = tripBadge({ ...trip, n_alerts: alerts.length, n_anomalies: anomalies.length }, t);

  return (
    <Screen header={<Header title={t.tripDetail} subtitle={`${date(trip.started_at)}, ${time(trip.started_at)}`} back />}
      footer={<Button title={t.exportLog} icon="share-2" variant="secondary" onPress={exportLog} />}>
      <MapView style={{ height: 220 }} route={trip.route} trail={trail} dest={trip.dest} start={trip.start} />
      <Card style={{ marginTop: space.l }}>
        <Row justify="space-between">
          <Txt bold color={colors.text} style={{ flex: 1 }} numberOfLines={2}>{trip.dest.label}</Txt>
          <Badge text={b.text} color={b.color} />
        </Row>
        <Row style={{ marginTop: space.m }} gap={space.l}>
          <Num size="small">{t.modes[trip.mode]}</Num>
          <Num size="small">{fmtDistance(trip.distance_m)}</Num>
          <Num size="small">{t.arrivalAt} {time(trip.eta)}</Num>
        </Row>
      </Card>

      <Section title={t.timeline}>
        <View>
          {events.map((e, i) => (
            <View key={i} style={[styles.event, { flexDirection: row }]}>
              <View style={styles.rail}>
                <View style={[styles.dot, { backgroundColor: e.color }]}>
                  <Icon name={e.icon} size={14} color={colors.bg} />
                </View>
                {i < events.length - 1 && <View style={styles.line} />}
              </View>
              <View style={{ flex: 1, paddingBottom: space.xl }}>
                <Row justify="space-between" align="flex-start">
                  <Txt bold color={colors.text} style={{ flex: 1 }}>{e.title}</Txt>
                  <Num size="small">{time(e.at)}</Num>
                </Row>
                {e.text ? <Txt size="small">{e.text}</Txt> : null}
              </View>
            </View>
          ))}
        </View>
      </Section>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  event: { gap: space.m },
  rail: { alignItems: 'center', width: 32 },
  dot: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, borderRadius: 1, backgroundColor: colors.line, marginTop: space.xs },
}));
