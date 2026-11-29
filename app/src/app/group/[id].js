// One group trip: each member's progress (not left / on the way / arrived / alert).
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { memberState, STATE_COLOR } from '../../components/GroupsList';
import { Avatar, Badge, Button, Card, Divider, Header, Row, Screen, Txt } from '../../components/ui';
import { post } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useTrip } from '../../lib/tracking';
import { useData } from '../../lib/useData';
import { colors, space } from '../../lib/theme';

export default function Group() {
  const { id } = useLocalSearchParams();
  const { t, time } = useI18n();
  const { live } = useTrip();
  const { data } = useData(`/groups/${id}`, { interval: 8000 });
  const g = data?.group;
  if (!g) return <Screen header={<Header title={t.groups} back />} />;
  const me = g.members.find((m) => m.me);
  const arrived = g.members.filter((m) => memberState(m) === 'arrived').length;

  return (
    <Screen
      header={<Header title={g.name} subtitle={`${arrived}/${g.members.length} ${t.member.arrived.toLowerCase()}`} back />}
      footer={
        !live && me?.status === 'MEMBRE' && !g.closed_at ? (
          <Button title={t.startGroupTrip} icon="navigation" onPress={() => router.navigate({ pathname: '/trip', params: { groupId: String(g.id) } })} />
        ) : null
      }
    >
      <Card notch padded={false}>
        {g.members.map((m, i) => {
          const st = memberState(m);
          return (
            <View key={m.user_id}>
              {i > 0 && <Divider />}
              <Row style={{ padding: space.l }}>
                <Avatar name={m.name} size={44} color={STATE_COLOR[st]} />
                <View style={{ flex: 1 }}>
                  <Txt bold color={colors.text}>{m.name}{m.me ? ' ·' : ''}</Txt>
                  {m.trip?.status === 'EN_COURS' ? <Txt size="small">{t.arrivalAt} {time(m.trip.eta)}</Txt> : null}
                </View>
                <Badge text={t.member[st]} color={STATE_COLOR[st]} />
              </Row>
            </View>
          );
        })}
      </Card>
      {g.owner_id === me?.user_id && !g.closed_at ? (
        <Button title={t.closeGroup} variant="ghost" style={{ marginTop: space.xl }} onPress={async () => { await post(`/groups/${g.id}/fermer`).catch(() => {}); router.back(); }} />
      ) : me && !me.owner ? (
        <Button title={t.leave} variant="ghost" style={{ marginTop: space.xl }} onPress={async () => { await post(`/groups/${g.id}/quitter`).catch(() => {}); router.back(); }} />
      ) : null}
    </Screen>
  );
}
