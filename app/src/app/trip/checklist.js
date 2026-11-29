// Before-you-go checklist, adapted to the kind of trip.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Divider, Header, Icon, Screen, Segmented, Txt } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { colors, makeStyles, space } from '../../lib/theme';

export default function Checklist() {
  const s = useStyles();
  const { t, row } = useI18n();
  const params = useLocalSearchParams();
  const [kind, setKind] = useState(['ville', 'nuit', 'route', 'nature'].includes(params.kind) ? params.kind : 'ville');
  const [done, setDone] = useState({});
  const items = t.checkItems[kind];
  const count = items.filter((_, i) => done[`${kind}${i}`]).length;

  return (
    <Screen header={<Header title={t.checklistTitle} subtitle={`${count}/${items.length}`} back />} footer={<Button title={t.done} icon="check" onPress={() => router.back()} />}>
      <Segmented value={kind} onChange={setKind} options={Object.keys(t.checkKinds).map((k) => ({ value: k, label: t.checkKinds[k] }))} />
      <Card notch padded={false} style={{ marginTop: space.l }}>
        {items.map((label, i) => {
          const key = `${kind}${i}`;
          const on = !!done[key];
          return (
            <View key={key}>
              {i > 0 && <Divider />}
              <Pressable onPress={() => setDone({ ...done, [key]: !on })} style={[s.item, { flexDirection: row }]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                <View style={[s.check, on && s.checkOn]}>{on && <Icon name="check" size={14} color={colors.white} />}</View>
                <Txt bold={!on} color={on ? colors.textMuted : colors.text} style={{ flex: 1 }}>{label}</Txt>
              </Pressable>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  item: { alignItems: 'center', gap: space.m, padding: space.l },
  check: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: c.surface2, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: c.green, borderColor: c.green },
}));
