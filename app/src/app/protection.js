// "My protection": the account's shield level and what to set up to improve it.
import { useCallback } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import ShieldBadge from '../components/ShieldBadge';
import { Button, Card, Divider, Header, Icon, IconTile, Row, Screen, Txt } from '../components/ui';
import { useI18n } from '../lib/i18n';
import { useProtection } from '../lib/protection';
import { colors, makeStyles, radius, space } from '../lib/theme';

export default function Protection() {
  const s = useStyles();
  const { t, row } = useI18n();
  const p = useProtection();
  useFocusEffect(useCallback(() => p.reload?.(), [])); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = Math.round((p.score / p.total) * 100);

  return (
    <Screen header={<Header title={t.protection.title} back />}>
      <View style={s.hero}>
        <ShieldBadge tier={p.tier} size={170} />
        <Txt size="title" bold center style={{ marginTop: space.m }}>{t.protection.tiers[p.tier]}</Txt>
        <Txt size="small" center>{t.protection.tierSub[p.tier]}</Txt>
        <View style={s.bar}>
          <View style={[s.fill, { width: `${pct}%` }]} />
        </View>
        <Txt size="small" bold center color={colors.text}>{t.protection.count(p.score, p.total)}</Txt>
        {p.next && <Txt size="small" center>{t.protection.toNext(p.next.min - p.score, t.protection.tiers[p.next.key])}</Txt>}
      </View>

      <Card padded={false} style={{ marginTop: space.l }}>
        {p.items.map((it, i) => (
          <View key={it.key}>
            {i > 0 && <Divider />}
            <Pressable
              onPress={() => (it.toggle ? it.toggle() : router.push(it.href))}
              style={[s.item, { flexDirection: row }]}
              accessibilityRole={it.toggle ? 'switch' : 'button'}
              accessibilityState={it.toggle ? { checked: it.done } : undefined}
            >
              <IconTile name={it.done ? 'check' : it.icon} color={it.done ? colors.green : colors.orange} size={40} />
              <View style={{ flex: 1 }}>
                <Txt bold color={colors.text}>{t.protection.items[it.key].title}</Txt>
                <Txt size="small">{t.protection.items[it.key].sub}</Txt>
              </View>
              {it.toggle ? (
                <Switch value={it.done} onValueChange={it.toggle} trackColor={{ true: colors.green, false: colors.surface2 }} thumbColor={colors.white} />
              ) : it.done ? (
                <Icon name="check-circle" color={colors.green} />
              ) : (
                <Row gap={4}>
                  <Txt size="small" bold color={colors.violet}>{t.protection.setUp}</Txt>
                  <Icon name="chevron-right" size={16} color={colors.violet} />
                </Row>
              )}
            </Pressable>
          </View>
        ))}
      </Card>
      {p.score === p.total && <Button title={t.protection.allDone} icon="award" variant="safe" style={{ marginTop: space.l }} onPress={() => router.back()} />}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  hero: { alignItems: 'center', padding: space.xl, borderRadius: radius.xl, borderTopLeftRadius: radius.notch, backgroundColor: c.surface, gap: 4 },
  bar: { alignSelf: 'stretch', height: 10, borderRadius: 5, backgroundColor: c.surface2, marginTop: space.l, marginBottom: space.s, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: c.green },
  item: { alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m },
}));
