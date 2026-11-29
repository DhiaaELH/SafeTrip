import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Badge, Card, Empty, Header, Icon, Num, Row, Screen, Section, Segmented, Txt } from '../../components/ui';
import { fmtDistance } from '../../lib/geo';
import { useI18n } from '../../lib/i18n';
import { colors, space, useTheme } from '../../lib/theme';
import { useData } from '../../lib/useData';
import { tripBadge } from '../../lib/format';

export default function History() {
  useTheme();
  const { t, time, date } = useI18n();
  const { data, loading } = useData('/trips');
  const [filter, setFilter] = useState('all');
  const trips = data?.trips || [];
  const safe = trips.filter((x) => x.n_alerts === 0 && x.status !== 'EN_COURS').length;
  const shown = filter === 'all' ? trips : trips.filter((x) => x.n_alerts > 0 || x.n_anomalies > 0);
  const week = trips.filter((x) => x.status !== 'EN_COURS' && Date.now() - x.started_at < 7 * 86400e3);
  const weekSafePct = week.length ? Math.round((week.filter((x) => x.n_alerts === 0).length / week.length) * 100) : 0;
  const weekChecks = Math.max(0, week.reduce((n, x) => n + x.n_anomalies - x.n_alerts, 0));

  return (
    <Screen tabs header={<Header title={t.tabHistory} />}>
      {/* Weekly safety summary (a positive end-of-week moment) */}
      <Card notch accent={colors.green}>
        <Txt size="small" bold color={colors.green}>{t.weekTitle.toUpperCase()}</Txt>
        <Row style={{ marginTop: space.m }} align="flex-end" gap={space.s}>
          <Num size="hero" bold>{week.length}</Num>
          <Txt size="small" style={{ marginBottom: 4 }}>{t.weekTrips(week.length).replace(/^\d+\s*/, '')}</Txt>
        </Row>
        {week.length > 0 && (
          <>
            <Txt size="small">{t.weekSafe(weekSafePct)}</Txt>
            {weekChecks > 0 && <Txt size="small">{t.weekChecks(weekChecks)}</Txt>}
            {weekSafePct === 100 && <Txt size="small" bold color={colors.green} style={{ marginTop: space.s }}>{t.weekNice}</Txt>}
          </>
        )}
        <Txt size="small" color={colors.textFaint} style={{ marginTop: space.s }}>
          {t.tripsCount(trips.length)} · {t.withoutAlert(safe)}
        </Txt>
      </Card>

      <View style={{ marginTop: space.l }}>
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: t.all }, { value: 'alerts', label: t.withAlerts }]} />
      </View>

      <Section>
        {shown.length === 0 && !loading ? <Empty icon="clock" text={t.noTrips} /> : null}
        {shown.map((tr) => {
          const b = tripBadge(tr, t);
          return (
            <Card key={tr.id} onPress={() => router.push(`/trip/${tr.id}`)} accent={b.color}>
              <Row justify="space-between">
                <Row gap={space.s} style={{ flex: 1 }}>
                  <Icon name="clock" size={14} color={colors.textMuted} />
                  <Txt size="small" numberOfLines={1}>{`${date(tr.started_at)}, ${time(tr.started_at)}`}</Txt>
                </Row>
                <Badge text={b.text} color={b.color} />
              </Row>
              <Txt bold color={colors.text} style={{ marginTop: space.m }} numberOfLines={2}>{tr.dest.label}</Txt>
              <Row style={{ marginTop: space.s }} gap={space.l}>
                <Num size="small">{t.modes[tr.mode]}</Num>
                <Num size="small">{fmtDistance(tr.distance_m)}</Num>
                {tr.ended_at ? <Num size="small">{Math.max(1, Math.round((tr.ended_at - tr.started_at) / 60e3))} min</Num> : null}
              </Row>
            </Card>
          );
        })}
      </Section>
    </Screen>
  );
}

