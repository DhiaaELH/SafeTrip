// Quizzes & badges: one quiz per first-aid topic, a badge for a perfect score.
import { View } from 'react-native';
import { router } from 'expo-router';
import { Card, Divider, Header, Icon, ListItem, Screen, Txt } from '../../../components/ui';
import { TOPICS } from '../../../lib/firstaid';
import { useI18n } from '../../../lib/i18n';
import { useAccountPrefs } from '../../../lib/prefs';
import { colors, makeStyles, radius, space } from '../../../lib/theme';

export default function Quizzes() {
  const s = useStyles();
  const { t, lang } = useI18n();
  const { acc } = useAccountPrefs();
  const earned = acc.badges.filter((b) => TOPICS.some((x) => x.id === b)).length;
  return (
    <Screen header={<Header title={t.quizTitle} back />}>
      <View style={s.summary}>
        <Icon name="award" size={40} color={colors.white} />
        <Txt size="title" bold color={colors.white} center style={{ marginTop: space.s }}>{t.badgesCount(earned, TOPICS.length)}</Txt>
        <View style={s.bar}>
          <View style={[s.fill, { width: `${(earned / TOPICS.length) * 100}%` }]} />
        </View>
      </View>
      <Card padded={false} style={{ marginTop: space.l }}>
        {TOPICS.map((topic, i) => (
          <View key={topic.id}>
            {i > 0 && <Divider />}
            <ListItem
              icon={topic.icon}
              iconColor={colors[topic.color]}
              title={topic.title[lang]}
              onPress={() => router.push(`/urgence/quiz/${topic.id}`)}
              right={acc.badges.includes(topic.id) ? <Icon name="award" color={colors.orange} /> : <Icon name="chevron-right" color={colors.textFaint} />}
            />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  summary: { alignItems: 'center', padding: space.xl, borderRadius: radius.xl, borderTopLeftRadius: radius.notch, backgroundColor: c.violet },
  bar: { alignSelf: 'stretch', height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: space.l, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: c.orange },
}));
