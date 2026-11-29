// Collapsible "Safety options" panel of the trip form. Each option is off by default;
// the last choices are remembered on the phone.
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Divider, Icon, IconTile, Row, Txt } from './ui';
import { useI18n } from '../lib/i18n';
import { colors, makeStyles, radius, space } from '../lib/theme';

const TOGGLES = [
  { key: 'safeRoute', icon: 'sun', color: 'orange', modes: ['pied', 'velo'] },
  { key: 'crash', icon: 'zap', color: 'red', modes: ['velo', 'voiture'] },
  { key: 'plate', icon: 'camera', color: 'blue', modes: ['voiture'] },
  { key: 'volunteers', icon: 'users', color: 'green' },
];

export default function TripOptions({ value, onChange, mode, kind, checklistKind }) {
  const s = useStyles();
  const { t, row } = useI18n();
  const [open, setOpen] = useState(false);
  const visible = TOGGLES.filter((o) => (!o.modes || o.modes.includes(mode)) && !(kind === 'minuterie' && o.key !== 'volunteers'));
  const activeCount = visible.filter((o) => value[o.key]).length + (value.record !== 'off' ? 1 : 0);
  const set = (k, v) => onChange({ ...value, [k]: v });

  return (
    <View style={s.box}>
      <Pressable onPress={() => setOpen(!open)} style={[s.head, { flexDirection: row }]} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <IconTile name="shield" color={colors.violet} size={40} />
        <View style={{ flex: 1 }}>
          <Txt bold color={colors.text}>{t.safetyOptions}</Txt>
          <Txt size="small">{activeCount ? t.safetyOptionsOn(activeCount) : t.record.off}</Txt>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={colors.textMuted} />
      </Pressable>
      {open && (
        <View>
          {visible.map((o) => (
            <View key={o.key}>
              <Divider />
              <Pressable onPress={() => set(o.key, !value[o.key])} style={[s.row, { flexDirection: row }]}>
                <Icon name={o.icon} size={18} color={colors[o.color]} />
                <View style={{ flex: 1 }}>
                  <Txt bold color={colors.text}>{t.opt[o.key]}</Txt>
                  <Txt size="small">{t.optSub[o.key]}</Txt>
                </View>
                <Switch value={!!value[o.key]} onValueChange={(v) => set(o.key, v)} trackColor={{ true: colors.violet, false: colors.surface2 }} thumbColor={colors.white} />
              </Pressable>
            </View>
          ))}
          <Divider />
          <View style={s.row}>
            <Row gap={space.m}>
              <Icon name="mic" size={18} color={colors.pink} />
              <View style={{ flex: 1 }}>
                <Txt bold color={colors.text}>{t.opt.record}</Txt>
                <Txt size="small">{t.optSub.record}</Txt>
              </View>
            </Row>
            <Row gap={space.s} style={{ marginTop: space.m }}>
              {['off', 'audio', 'video'].map((k) => {
                const on = value.record === k;
                return (
                  <Pressable key={k} onPress={() => set('record', k)} style={[s.pill, on && s.pillOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                    <Txt size="small" bold color={on ? colors.white : colors.textMuted} center>{t.record[k]}</Txt>
                  </Pressable>
                );
              })}
            </Row>
          </View>
          <Divider />
          <Pressable onPress={() => router.push({ pathname: '/trip/checklist', params: { kind: checklistKind } })} style={[s.row, { flexDirection: row }]}>
            <Icon name="check-square" size={18} color={colors.green} />
            <Txt bold color={colors.text} style={{ flex: 1 }}>{t.opt.checklist}</Txt>
            <Icon name="chevron-right" color={colors.textFaint} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  box: { borderRadius: radius.l, backgroundColor: c.surface, overflow: 'hidden' },
  head: { alignItems: 'center', gap: space.m, padding: space.m },
  row: { alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m },
  pill: { flex: 1, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface2 },
  pillOn: { backgroundColor: c.violet },
}));
