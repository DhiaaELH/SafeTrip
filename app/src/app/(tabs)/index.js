// Home: only what matters right now.
// 1) one hero card that adapts (where to? / trip in progress / add a contact)
// 2) the people you are watching over, only if someone is travelling
// 3) pending invitations, only if there are any
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Avatar, Icon, IconButton, Num, Row, Screen, Txt } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { useNotifications } from '../../lib/notify';
import { useTrip } from '../../lib/tracking';
import { colors, glow, makeStyles, radius, safetyColor, space, tint } from '../../lib/theme';
import { useData } from '../../lib/useData';
import ShieldBadge from '../../components/ShieldBadge';
import { useProtection } from '../../lib/protection';

const FAV_ICONS = { home: 'home', work: 'briefcase', study: 'book-open', other: 'star' };

export default function Home() {
  const { t, time, row, rtl } = useI18n();
  const s = useStyles();
  const { user } = useAuth();
  const { unread } = useNotifications();
  const { live } = useTrip();
  const protection = useProtection();
  const favs = useData('/favorites');
  const contacts = useData('/contacts');
  const following = useData('/following', { interval: 10000 });
  const invitations = useData('/invitations');

  const pendingInv = (invitations.data?.invitations || []).filter((i) => i.status === 'EN_ATTENTE').length;
  const noContacts = contacts.data && contacts.data.contacts.length === 0;
  const travellers = following.data?.trips || [];
  const firstName = (user?.name || '').split(' ')[0];
  const notch = rtl ? { borderTopRightRadius: radius.notch } : { borderTopLeftRadius: radius.notch };

  return (
    <Screen tabs>
      {/* Top bar */}
      <Row style={{ marginTop: space.s }} gap={space.s}>
        {/* Protection shield: wooden → steel → sun as the account sets up more safety features */}
        <Pressable onPress={() => router.push('/protection')} accessibilityRole="button" accessibilityLabel={t.protection.title} hitSlop={6}>
          <ShieldBadge tier={protection.tier} size={44} />
        </Pressable>
        <Txt bold color={colors.text} style={{ flex: 1 }}>SafeTrip</Txt>
        <Pressable onPress={() => router.push('/urgence')} style={s.urgent} accessibilityRole="button" accessibilityLabel={t.emergency}>
          <Icon name="plus-square" size={16} color={colors.white} />
          <Txt size="small" bold color={colors.white}>{t.emergency}</Txt>
        </Pressable>
        <IconButton name="bell" badge={unread} onPress={() => router.push('/notifications')} label={t.notifications} />
        <Pressable onPress={() => router.navigate('/settings')} accessibilityLabel={t.settings}>
          <Avatar name={user?.name} size={44} />
        </Pressable>
      </Row>

      {/* Greeting */}
      <View style={{ marginTop: space.xxl }}>
        <Txt size="hero" color={colors.textMuted}>{t.hello},</Txt>
        <Txt size="hero" bold numberOfLines={1}>{firstName}</Txt>
      </View>

      {/* Hero card */}
      {live ? (
        <Pressable onPress={() => router.navigate('/trip')} style={{ marginTop: space.xl }}>
          <LinearGradient colors={[colors.blue, colors.violet]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, notch, glow(colors.blue, 0.8)]}>
            <Row justify="space-between">
              <View style={s.whitePill}>
                <View style={[s.pulseDot, { backgroundColor: safetyColor(live.trip.safety) }]} />
                <Txt size="small" bold color={colors.white}>
                  {live.trip.safety === 'ALERTE' ? t.statusAlert : live.trip.safety === 'VERIFICATION' ? t.statusChecking : t.tripInProgress}
                </Txt>
              </View>
              <Icon name="arrow-up-right" color={colors.white} />
            </Row>
            <Txt bold color={colors.white} numberOfLines={1} style={{ marginTop: space.xl, opacity: 0.9 }}>{live.trip.dest.label}</Txt>
            <Row align="flex-end" gap={space.s}>
              <Num size="hero" bold color={colors.white} style={{ fontSize: 44, lineHeight: 52 }}>{time(live.trip.eta)}</Num>
              <Txt size="small" color={colors.white} style={{ marginBottom: 10, opacity: 0.85 }}>
                {t.inMin(Math.max(0, Math.round((live.trip.eta - Date.now()) / 60e3)))}
              </Txt>
            </Row>
          </LinearGradient>
        </Pressable>
      ) : noContacts ? (
        <Pressable onPress={() => router.push('/contact/new')} style={{ marginTop: space.xl }}>
          <LinearGradient colors={[colors.violet, colors.pink]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, notch, glow(colors.violet, 0.8)]}>
            <Icon name="user-plus" size={28} color={colors.white} />
            <Txt size="title" bold color={colors.white} style={{ marginTop: space.l }}>{t.needContactTitle}</Txt>
            <Txt size="small" color={colors.white} style={{ opacity: 0.85 }}>{t.needContactSub}</Txt>
          </LinearGradient>
        </Pressable>
      ) : (
        <LinearGradient colors={[colors.violet, colors.blue]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, notch, glow(colors.violet, 0.8), { marginTop: space.xl }]}>
          <Txt size="title" bold color={colors.white}>{t.whereTo}</Txt>
          <Pressable onPress={() => router.navigate('/trip')} style={[s.search, { flexDirection: row }]} accessibilityRole="button">
            <Icon name="search" size={18} color={colors.violet2} />
            <Txt color="#4B4766" style={{ flex: 1 }}>{t.searchPlace}</Txt>
          </Pressable>
          {(favs.data?.favorites || []).length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.m, marginHorizontal: -space.xl }} contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.s }}>
              {favs.data.favorites.map((f) => (
                <Pressable key={f.id} onPress={() => router.navigate({ pathname: '/trip', params: { favId: String(f.id) } })} style={[s.favChip, { flexDirection: row }]}>
                  <Icon name={FAV_ICONS[f.icon] || 'star'} size={14} color={colors.white} />
                  <Txt size="small" bold color={colors.white}>{f.label}</Txt>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </LinearGradient>
      )}

      {/* Quick access to the two most useful emergency tools */}
      <Row gap={space.s} style={{ marginTop: space.m }}>
        {[
          { href: '/urgence/guide', icon: 'book-open', color: colors.red, label: t.hub.guide },
          { href: '/urgence/proximite', icon: 'map-pin', color: colors.green, label: t.hub.nearby },
        ].map((q) => (
          <Pressable key={q.href} onPress={() => router.push(q.href)} style={[s.quick, { backgroundColor: tint(q.color, 0.14), flexDirection: row }]} accessibilityRole="button">
            <Icon name={q.icon} size={18} color={q.color} />
            <Txt size="small" bold color={colors.text} numberOfLines={1} style={{ flexShrink: 1 }}>{q.label}</Txt>
          </Pressable>
        ))}
      </Row>

      {/* Invitations (only when there are some) */}
      {pendingInv > 0 && (
        <Pressable onPress={() => router.navigate({ pathname: '/contacts', params: { view: 'follow' } })} style={[s.inviteRow, { flexDirection: row }]}>
          <View style={[s.inviteIcon, { backgroundColor: tint(colors.pink, 0.16) }]}>
            <Icon name="mail" size={16} color={colors.pink} />
          </View>
          <Txt bold color={colors.text} style={{ flex: 1 }}>{t.invitationsPending(pendingInv)}</Txt>
          <Icon name="chevron-right" color={colors.textFaint} />
        </Pressable>
      )}

      {/* People on the move (only when someone is travelling) */}
      {travellers.length > 0 && (
        <View style={{ marginTop: space.xxl }}>
          <Txt bold color={colors.textMuted}>{t.following}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.m, marginHorizontal: -space.l }} contentContainerStyle={{ paddingHorizontal: space.l, gap: space.m }}>
            {travellers.map((tr) => {
              const c = safetyColor(tr.safety);
              return (
                <Pressable key={tr.id} onPress={() => router.push(`/follow/${tr.id}`)} style={s.person}>
                  <View style={[s.ring, { borderColor: c }]}>
                    <Avatar name={tr.traveler.name} size={48} color={c} />
                  </View>
                  <Txt bold color={colors.text} numberOfLines={1} center>{tr.traveler.name.split(' ')[0]}</Txt>
                  <Num size="small" center color={c}>
                    {tr.safety === 'ALERTE' ? t.statusAlert : tr.safety === 'VERIFICATION' ? t.statusChecking : time(tr.eta)}
                  </Num>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  logo: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  urgent: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: c.red },
  hero: { borderRadius: radius.xl, padding: space.xl, overflow: 'visible' },
  whitePill: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, height: 30, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.2)' },
  pulseDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: c.white },
  search: { marginTop: space.l, height: 52, borderRadius: radius.m, backgroundColor: '#FFFFFF', alignItems: 'center', gap: space.m, paddingHorizontal: space.l },
  favChip: { alignItems: 'center', gap: space.s, height: 36, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.18)' },
  quick: { flex: 1, height: 48, alignItems: 'center', gap: space.s, paddingHorizontal: space.m, borderRadius: radius.m },
  inviteRow: { marginTop: space.l, alignItems: 'center', gap: space.m, padding: space.m, borderRadius: radius.l, backgroundColor: c.surface },
  inviteIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  person: { width: 96, alignItems: 'center', gap: 2, paddingVertical: space.m, borderRadius: radius.l, backgroundColor: c.surface },
  ring: { padding: 3, borderWidth: 2, borderRadius: 22, marginBottom: space.s },
}));
