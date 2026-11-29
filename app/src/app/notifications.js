import { useEffect } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Card, Divider, Empty, Header, ListItem, Screen } from '../components/ui';
import { screenFor, useNotifications } from '../lib/notify';
import { useI18n } from '../lib/i18n';
import { colors, useTheme } from '../lib/theme';

const ICON = {
  alerte: ['alert-octagon', colors.red],
  alerte_envoyee: ['alert-octagon', colors.red],
  alerte_levee: ['check-circle', colors.green],
  arrive: ['check-circle', colors.green],
  trajet_demarre: ['navigation', colors.blue],
  invitation: ['user-plus', colors.blue],
  invitation_reponse: ['users', colors.blue],
  eta_modifiee: ['clock', colors.orange],
  partage_expire: ['clock', colors.textMuted],
  trajet_termine: ['flag', colors.textMuted],
  demande_nouvelles: ['message-circle', colors.blue],
  rassure: ['message-circle', colors.green],
  panne: ['tool', colors.orange],
  batterie_faible: ['battery', colors.orange],
  media_ajoute: ['camera', colors.blue],
  groupe_invitation: ['users', colors.violet],
  groupe_arrive: ['check-circle', colors.green],
  volontaire_alerte: ['plus-square', colors.red],
};

export default function NotificationsScreen() {
  useTheme();
  const { t, time, date } = useI18n();
  const { items, textFor, markRead } = useNotifications();

  useEffect(() => {
    markRead();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen header={<Header title={t.notifications} back />}>
      {items.length === 0 ? (
        <Empty icon="bell" text={t.noNotifications} />
      ) : (
        <Card padded={false}>
          {items.map((n, i) => {
            const [icon, color] = ICON[n.kind] || ['bell', colors.blue];
            return (
              <View key={n.id}>
                {i > 0 && <Divider />}
                <ListItem icon={icon} iconColor={color} title={textFor(n)} subtitle={`${date(n.created_at)}, ${time(n.created_at)}`}
                  onPress={() => router.push(screenFor(n))} />
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
