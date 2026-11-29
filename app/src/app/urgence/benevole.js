// Volunteer first-aider: opt in to receive anonymous alerts within 2 km.
// Opened with ?lat=&lng=&distance= from a volunteer alert: shows where help is needed.
import { useState } from 'react';
import { Linking, Pressable, Switch, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import MapView from '../../components/MapView';
import { Button, Card, Header, IconTile, Row, Screen, Txt } from '../../components/ui';
import { put } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { openDirections } from '../../lib/directions';
import { useI18n } from '../../lib/i18n';
import { colors, makeStyles, radius, space } from '../../lib/theme';

export default function Volunteer() {
  const s = useStyles();
  const { t, row } = useI18n();
  const { user, updateUser } = useAuth();
  const params = useLocalSearchParams();
  const [on, setOn] = useState(!!user?.is_volunteer);
  const target = params.lat ? { lat: Number(params.lat), lng: Number(params.lng) } : null;

  const toggle = async (v) => {
    setOn(v);
    await put('/me/volunteer', { enabled: v }).catch(() => setOn(!v));
    updateUser({ ...user, is_volunteer: v });
  };

  if (target) {
    return (
      <Screen
        header={<Header title={t.volunteerAlert(params.distance || '?')} back />}
        footer={
          <>
            <Button title={t.goHelp} icon="navigation" onPress={() => openDirections(target.lat, target.lng)} />
            <Button title={t.callNum('190')} icon="phone" variant="danger" onPress={() => Linking.openURL('tel:190')} />
          </>
        }
      >
        <MapView style={s.map} dest={target} markers={[{ id: 'help', ...target, color: colors.red, radius: 80 }]} />
        <Card accent={colors.red} style={{ marginTop: space.l }}>
          <Txt color={colors.text}>{t.volunteerAlertSub}</Txt>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen header={<Header title={t.volunteerTitle} back />}>
      <Card notch>
        <Row align="flex-start">
          <IconTile name="users" color={colors.green} />
          <Txt style={{ flex: 1 }}>{t.volunteerSub}</Txt>
        </Row>
      </Card>
      <Pressable onPress={() => toggle(!on)} style={[s.option, { flexDirection: row }]}>
        <Txt bold color={colors.text} style={{ flex: 1 }}>{t.volunteerOn}</Txt>
        <Switch value={on} onValueChange={toggle} trackColor={{ true: colors.green, false: colors.surface2 }} thumbColor={colors.white} />
      </Pressable>
      <View style={{ marginTop: space.l }}>
        <Txt size="small" center>{t.guideDisclaimer}</Txt>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  map: { height: 300, borderRadius: radius.l },
  option: { marginTop: space.l, alignItems: 'center', gap: space.m, padding: space.l, borderRadius: radius.l, backgroundColor: c.surface },
}));
