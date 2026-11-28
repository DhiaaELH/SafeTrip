import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Badge, Button, Card, Divider, Empty, IconButton, ListItem, Num, Row, Screen, Section, Txt } from '../../components/ui';
import { del } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { useNotifications } from '../../lib/notify';
import { useTrip } from '../../lib/tracking';
import { colors, safetyColor, space } from '../../lib/theme';
import { useData } from '../../lib/useData';

const FAV_ICONS = { home: 'home', work: 'briefcase', study: 'book', other: 'star' };

export default function Home() {
  const { t, time } = useI18n();
  const { user } = useAuth();
  const { unread } = useNotifications();
  const { live } = useTrip();
  const favs = useData('/favorites');
  const contacts = useData('/contacts');
  const following = useData('/following', { interval: 10000 });
  const invitations = useData('/invitations');

  const pendingInv = (invitations.data?.invitations || []).filter((i) => i.status === 'EN_ATTENTE').length;
  const hasContacts = (contacts.data?.contacts || []).length > 0;
  const firstName = (user?.name || '').split(' ')[0];

  const removeFav = (f) =>
    Alert.alert(f.label, t.delete + ' ?', [
      { text: t.cancel, style: 'cancel' },
      { text: t.delete, style: 'destructive', onPress: async () => { await del(`/favorites/${f.id}`).catch(() => {}); favs.reload(); } },
    ]);

  return (
    <Screen
      tabs
      header={
        <Row style={{ paddingHorizontal: space.l, paddingVertical: space.s }} gap={space.m}>
          <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel={t.settings}>
            <Avatar name={user?.name} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Txt size="small">{t.hello}</Txt>
            <Txt size="title" bold numberOfLines={1}>
              {firstName}
            </Txt>
          </View>
          <IconButton name="bell" badge={unread} onPress={() => router.push('/notifications')} label={t.notifications} />
          <IconButton name="settings" onPress={() => router.push('/settings')} label={t.settings} />
        </Row>
      }
      footer={
        live ? (
          <Button title={t.seeTracking} icon="navigation" onPress={() => router.navigate('/trip')} />
        ) : (
          <Button title={t.startTrip} icon="navigation" big onPress={() => router.navigate(hasContacts ? '/trip' : '/contact/new')} />
        )
      }
    >
      {live ? (
        <Card accent={safetyColor(live.trip.safety)} onPress={() => router.navigate('/trip')}>
          <Row justify="space-between">
            <Txt size="small" bold color={safetyColor(live.trip.safety)}>
              {t.tripInProgress.toUpperCase()}
            </Txt>
            <Badge
              text={live.trip.safety === 'ALERTE' ? t.statusAlert : live.trip.safety === 'VERIFICATION' ? t.statusChecking : t.statusSafe}
              color={safetyColor(live.trip.safety)}
            />
          </Row>
          <Txt bold color={colors.text} style={{ marginTop: space.m }} numberOfLines={1}>
            {live.trip.dest.label}
          </Txt>
          <Row style={{ marginTop: space.s }} gap={space.s} align="flex-end">
            <Num size="hero" bold>
              {time(live.trip.eta)}
            </Num>
            <Txt size="small" style={{ marginBottom: 4 }}>
              {t.arrivalAt}
            </Txt>
          </Row>
        </Card>
      ) : hasContacts || contacts.loading ? (
        <Card>
          <Badge text={t.protectedNow} color={colors.green} />
          <Txt size="title" bold style={{ marginTop: space.l }}>
            {t.readyTitle}
          </Txt>
          <Txt size="small" style={{ marginTop: space.s }}>
            {t.readySub}
          </Txt>
        </Card>
      ) : (
        <Empty icon="user-plus" title={t.needContactTitle} text={t.needContactSub} action={t.addContact} onAction={() => router.push('/contact/new')} />
      )}

      {pendingInv > 0 && (
        <Card accent={colors.blue} onPress={() => router.navigate({ pathname: '/contacts', params: { view: 'follow' } })} style={{ marginTop: space.l }}>
          <Row>
            <Txt bold color={colors.text} style={{ flex: 1 }}>
              {t.invitationsPending(pendingInv)}
            </Txt>
            <IconButton name="chevron-right" onPress={() => router.navigate({ pathname: '/contacts', params: { view: 'follow' } })} />
          </Row>
        </Card>
      )}

      <Section title={t.following}>
        {(following.data?.trips || []).length ? (
          <Card padded={false}>
            {following.data.trips.map((tr, i) => (
              <View key={tr.id}>
                {i > 0 && <Divider />}
                <ListItem
                  icon={tr.safety === 'ALERTE' ? 'alert-octagon' : tr.safety === 'VERIFICATION' ? 'alert-triangle' : 'shield'}
                  iconColor={safetyColor(tr.safety)}
                  title={tr.traveler.name}
                  subtitle={`${tr.dest.label} · ${time(tr.eta)}`}
                  onPress={() => router.push(`/follow/${tr.id}`)}
                />
              </View>
            ))}
          </Card>
        ) : (
          <Txt size="small">{t.noFollowing}</Txt>
        )}
      </Section>

      <Section title={t.favorites}>
        {(favs.data?.favorites || []).length ? (
          <Card padded={false}>
            {favs.data.favorites.map((f, i) => (
              <View key={f.id}>
                {i > 0 && <Divider />}
                <ListItem
                  icon={FAV_ICONS[f.icon] || 'star'}
                  title={f.label}
                  subtitle={f.address}
                  onPress={() => router.navigate({ pathname: '/trip', params: { favId: String(f.id) } })}
                  onLongPress={() => removeFav(f)}
                />
              </View>
            ))}
          </Card>
        ) : (
          <Txt size="small">{t.noFavorites}</Txt>
        )}
      </Section>
    </Screen>
  );
}
