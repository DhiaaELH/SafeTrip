import { useEffect, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Avatar, Badge, Button, Card, Divider, Empty, Header, IconButton, ListItem, Row, Screen, Section, Segmented, Txt } from '../../components/ui';
import GroupsList from '../../components/GroupsList';
import { del, post } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { colors, safetyColor, space, useTheme } from '../../lib/theme';
import { useData } from '../../lib/useData';

const STATUS_COLOR = { EN_ATTENTE: colors.orange, ACCEPTEE: colors.green, REFUSEE: colors.red, SANS_COMPTE: colors.blue };

export default function Contacts() {
  useTheme();
  const { t, time } = useI18n();
  const params = useLocalSearchParams();
  const [view, setView] = useState(['follow', 'groups'].includes(params.view) ? params.view : 'mine');
  useEffect(() => {
    if (['follow', 'groups'].includes(params.view)) setView(params.view);
  }, [params.view]);

  const contacts = useData('/contacts');
  const invitations = useData('/invitations', { interval: view === 'follow' ? 8000 : undefined });
  const following = useData('/following', { interval: view === 'follow' ? 8000 : undefined });

  const remove = (c) =>
    Alert.alert(c.name, t.deleteContactConfirm(c.name), [
      { text: t.cancel, style: 'cancel' },
      { text: t.delete, style: 'destructive', onPress: async () => { await del(`/contacts/${c.id}`).catch(() => {}); contacts.reload(); } },
    ]);

  const answer = async (inv, a) => {
    await post(`/invitations/${inv.id}/${a}`).catch(() => {});
    invitations.reload();
    following.reload();
  };

  const list = contacts.data?.contacts || [];
  const invs = invitations.data?.invitations || [];
  const pending = invs.filter((i) => i.status === 'EN_ATTENTE');
  const others = invs.filter((i) => i.status !== 'EN_ATTENTE');
  const trips = following.data?.trips || [];

  return (
    <Screen
      tabs
      header={<Header title={t.tabContacts} right={view === 'mine' ? <IconButton name="user-plus" onPress={() => router.push('/contact/new')} label={t.addContact} /> : null} />}
      footer={view === 'mine' ? <Button title={t.addContact} icon="user-plus" onPress={() => router.push('/contact/new')} /> : null}
    >
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'mine', label: t.myContacts },
          { value: 'follow', label: pending.length ? `${t.iFollow} (${pending.length})` : t.iFollow },
          { value: 'groups', label: t.groups },
        ]}
      />

      {view === 'groups' ? (
        <GroupsList />
      ) : view === 'mine' ? (
        <Section title={t.myContacts}>
          {list.length === 0 && !contacts.loading ? (
            <Empty icon="users" text={t.noContacts} />
          ) : (
            <Card padded={false}>
              {list.map((c, i) => {
                const status = c.has_account ? c.status : 'SANS_COMPTE';
                return (
                  <View key={c.id}>
                    {i > 0 && <Divider />}
                    <ListItem
                      title={c.name}
                      subtitle={c.phone || c.email}
                      onLongPress={() => remove(c)}
                      right={
                        <Row gap={0}>
                          {c.phone ? <IconButton name="phone" color={colors.blue} onPress={() => Linking.openURL(`tel:${c.phone.replace(/[^+0-9]/g, '')}`)} label={t.call} /> : null}
                          <IconButton name="trash-2" color={colors.textFaint} onPress={() => remove(c)} label={t.delete} />
                        </Row>
                      }
                    >
                      <Avatar name={c.name} color={STATUS_COLOR[status]} />
                    </ListItem>
                    <View style={{ paddingHorizontal: space.l, paddingBottom: space.m, marginTop: -space.s }}>
                      <Badge text={t.contactStatus[status]} color={STATUS_COLOR[status]} />
                    </View>
                  </View>
                );
              })}
            </Card>
          )}
        </Section>
      ) : (
        <>
          {trips.length > 0 && (
            <Section title={t.activeTrips}>
              <Card padded={false}>
                {trips.map((tr, i) => (
                  <View key={tr.id}>
                    {i > 0 && <Divider />}
                    <ListItem
                      icon={tr.safety === 'ALERTE' ? 'alert-octagon' : 'navigation'}
                      iconColor={safetyColor(tr.safety)}
                      title={tr.traveler.name}
                      subtitle={`${tr.dest.label} · ${time(tr.eta)}`}
                      onPress={() => router.push(`/follow/${tr.id}`)}
                    />
                  </View>
                ))}
              </Card>
            </Section>
          )}

          <Section title={t.invitations}>
            {pending.length === 0 && others.length === 0 && !invitations.loading ? <Empty icon="mail" text={t.noInvitations} /> : null}
            {pending.map((inv) => (
              <Card key={inv.id} accent={colors.blue} style={{ gap: space.m }}>
                <Row>
                  <Avatar name={inv.from_name} />
                  <Txt bold color={colors.text} style={{ flex: 1 }}>{t.invitationFrom(inv.from_name)}</Txt>
                </Row>
                <Row gap={space.s}>
                  <Button title={t.refuse} variant="ghost" style={{ flex: 1 }} onPress={() => answer(inv, 'refuser')} />
                  <Button title={t.accept} variant="primary" icon="check" style={{ flex: 1 }} onPress={() => answer(inv, 'accepter')} />
                </Row>
              </Card>
            ))}
            {others.length > 0 && (
              <Card padded={false}>
                {others.map((inv, i) => (
                  <View key={inv.id}>
                    {i > 0 && <Divider />}
                    <ListItem
                      title={inv.from_name}
                      subtitle={inv.status === 'ACCEPTEE' ? t.accepted : t.refused}
                      right={
                        inv.status === 'ACCEPTEE' ? (
                          <Button title={t.refuse} variant="ghost" style={{ minHeight: 40, paddingHorizontal: space.m }} onPress={() => answer(inv, 'refuser')} />
                        ) : (
                          <Button title={t.accept} variant="soft" style={{ minHeight: 40, paddingHorizontal: space.m }} onPress={() => answer(inv, 'accepter')} />
                        )
                      }
                    >
                      <Avatar name={inv.from_name} color={inv.status === 'ACCEPTEE' ? colors.green : colors.textMuted} />
                    </ListItem>
                  </View>
                ))}
              </Card>
            )}
          </Section>
        </>
      )}
    </Screen>
  );
}
