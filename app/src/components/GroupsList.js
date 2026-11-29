// Group trips list (Contacts tab → Groups): invitations to join, my groups and their progress.
import { View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Button, Card, Empty, Row, Section, Txt } from './ui';
import { post } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useData } from '../lib/useData';
import { colors, space } from '../lib/theme';

export function memberState(m) {
  if (m.status === 'INVITE') return 'invited';
  if (!m.trip) return 'none';
  if (m.trip.status === 'EN_COURS') return m.trip.safety === 'ALERTE' ? 'alert' : 'route';
  return m.trip.end_reason === 'ARRIVE' ? 'arrived' : 'none';
}
export const STATE_COLOR = { invited: '#8A88A0', none: '#8A88A0', route: '#3D6CF5', arrived: '#0FB383', alert: '#EE3E5C' };

export default function GroupsList() {
  const { t } = useI18n();
  const { data, loading, reload } = useData('/groups', { interval: 10000 });
  const groups = data?.groups || [];
  const invites = groups.filter((g) => g.members.some((m) => m.me && m.status === 'INVITE'));
  const mine = groups.filter((g) => !invites.includes(g));

  return (
    <>
      {invites.map((g) => (
        <Card key={g.id} accent={colors.violet} style={{ marginTop: space.l, gap: space.m }}>
          <Txt bold color={colors.text}>{t.groupInvite(g.members.find((m) => m.owner)?.name || '', g.name)}</Txt>
          <Row gap={space.s}>
            <Button title={t.refuse} variant="ghost" style={{ flex: 1 }} onPress={async () => { await post(`/groups/${g.id}/quitter`).catch(() => {}); reload(); }} />
            <Button title={t.join} icon="check" style={{ flex: 1 }} onPress={async () => { await post(`/groups/${g.id}/rejoindre`).catch(() => {}); reload(); }} />
          </Row>
        </Card>
      ))}
      <Section title={t.groups} action={t.newGroup} onAction={() => router.push('/group/new')}>
        {mine.length === 0 && !loading ? (
          <Empty icon="users" text={t.noGroups} action={t.newGroup} onAction={() => router.push('/group/new')} />
        ) : (
          mine.map((g) => (
            <Card key={g.id} onPress={() => router.push(`/group/${g.id}`)}>
              <Txt bold color={colors.text}>{g.name}</Txt>
              <Row gap={space.s} wrap style={{ marginTop: space.m }}>
                {g.members.map((m) => (
                  <View key={m.user_id} style={{ alignItems: 'center', width: 56 }}>
                    <Avatar name={m.name} size={36} color={STATE_COLOR[memberState(m)]} />
                    <Txt size="small" numberOfLines={1} center style={{ fontSize: 10 }}>{m.name.split(' ')[0]}</Txt>
                  </View>
                ))}
              </Row>
            </Card>
          ))
        )}
      </Section>
    </>
  );
}
