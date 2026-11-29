// "Vue compagnon": a trusted contact follows the traveller's trip.
import { useEffect, useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { post } from '../../lib/api';
import MapView from '../../components/MapView';
import { getToken } from '../../lib/api';
import { mediaUrl } from '../../lib/upload';
import { API_URL } from '../../lib/config';
import { Badge, Button, Card, Empty, Header, Icon, Num, Row, Screen, Txt } from '../../components/ui';
import { EMERGENCY_NUMBER } from '../../lib/config';
import { useI18n } from '../../lib/i18n';
import { colors, makeStyles, radius, safetyColor, space } from '../../lib/theme';
import { useData } from '../../lib/useData';

export default function Follow() {
  const styles = useStyles();
  const { id } = useLocalSearchParams();
  const { t, time, ago, row } = useI18n();
  const { data, error, loading, reload } = useData(`/trips/${id}/live`, { interval: 5000 });
  const [, setTick] = useState(0);
  const [asked, setAsked] = useState(false);
  const askOk = async () => {
    await post(`/trips/${id}/ping`).catch(() => {});
    setAsked(true);
    setTimeout(() => setAsked(false), 3000);
    reload();
  };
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
          <Row gap={space.s}>
            {phone ? (
              <Button title={t.callTraveler(name.split(' ')[0])} icon="phone" variant={alerts.length ? 'secondary' : 'primary'} style={{ flex: 1.4 }} onPress={() => Linking.openURL(`tel:${phone}`)} />
            ) : null}
            <Button title={asked ? t.askOkSent : t.askOk} icon={asked ? 'check' : 'message-circle'} variant={phone ? 'secondary' : 'primary'}
              style={{ flex: 1, paddingHorizontal: space.m }} onPress={askOk} />
          </Row>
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
        {trip.reassured_at && (!trip.ping || trip.reassured_at >= trip.ping.at) ? (
          <Card accent={colors.green}>
            <Row gap={space.s}>
              <Icon name="message-circle" color={colors.green} />
              <Txt bold color={colors.text} style={{ flex: 1 }}>{t.reassuredAgo(ago(trip.reassured_at))}</Txt>
            </Row>
          </Card>
        ) : null}
        {data.duress && (
          <Card accent={colors.red}>
            <Row gap={space.s} align="flex-start">
              <Icon name="eye-off" size={18} color={colors.red} />
              <Txt bold color={colors.text} style={{ flex: 1 }}>{t.duressNote}</Txt>
            </Row>
          </Card>
        )}
        {data.medical && Object.values(data.medical).some(Boolean) && (
          <Card accent={colors.red}>
            <Txt size="small" bold color={colors.red}>{t.medicalInfo}</Txt>
            {Object.entries(data.medical).filter(([, v]) => v).map(([k, v]) => (
              <Txt key={k} size="small" color={colors.text}>{t.medical[k]} : {v}</Txt>
            ))}
          </Card>
        )}
        {(data.media || []).filter((m) => m.kind === 'plaque').slice(-1).map((m) => (
          <Card key={m.id} padded={false} style={{ overflow: 'hidden' }}>
            <Image source={{ uri: `${API_URL}/media/${m.id}`, headers: { Authorization: `Bearer ${getToken()}` } }} style={{ width: '100%', height: 180 }} resizeMode="cover" />
            <Txt size="small" bold color={colors.text} style={{ padding: space.m }}>{t.plateTitle}</Txt>
          </Card>
        ))}
        {(data.media || []).filter((m) => m.kind === 'audio' || m.kind === 'video').length > 0 && (
          <Card>
            <Txt size="small" bold color={colors.textMuted}>{t.recordings}</Txt>
            {(data.media || []).filter((m) => m.kind === 'audio' || m.kind === 'video').map((m) => (
              <Row key={m.id} style={{ marginTop: space.s }}>
                <Icon name={m.kind === 'video' ? 'video' : 'mic'} size={18} color={colors.red} />
                <Txt color={colors.text} style={{ flex: 1 }}>{time(m.created_at)}</Txt>
                <Button title={t.openMedia} variant="soft" style={{ minHeight: 40 }} onPress={() => Linking.openURL(mediaUrl(m.id))} />
              </Row>
            ))}
          </Card>
        )}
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

const useStyles = makeStyles((colors) => ({
  status: { alignItems: 'center', gap: space.m, padding: space.l, marginHorizontal: space.l, marginBottom: space.m, borderRadius: radius.l, borderTopLeftRadius: radius.notch, backgroundColor: colors.surface },
  grid: { gap: space.s },
  cell: { flex: 1, backgroundColor: colors.surface, padding: space.l, gap: space.xs, borderRadius: radius.l },
}));
