// First-aid guide: list of situations (works offline).
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Illustration from '../../../components/illustrations/Illustration';
import { COVER } from '../../../components/illustrations/scenes';
import { Header, Icon, Row, Screen, Txt } from '../../../components/ui';
import { TOPICS } from '../../../lib/firstaid';
import { useI18n } from '../../../lib/i18n';
import { useAccountPrefs } from '../../../lib/prefs';
import { colors, makeStyles, radius, space } from '../../../lib/theme';

export default function Guide() {
  const s = useStyles();
  const { t, lang, row } = useI18n();
  const { acc } = useAccountPrefs();
  return (
    <Screen header={<Header title={t.guideTitle} subtitle={t.guideDisclaimer} back />}>
      <View style={[s.grid, { flexDirection: row }]}>
        {TOPICS.map((topic) => (
          <Pressable key={topic.id} onPress={() => router.push(`/urgence/guide/${topic.id}`)} style={({ pressed }) => [s.card, pressed && { transform: [{ scale: 0.97 }] }]} accessibilityRole="button">
            <Illustration name={COVER[topic.id]} />
            <Row gap={space.s} style={{ marginTop: space.s }}>
              <Txt bold color={colors.text} style={{ flex: 1 }} numberOfLines={2}>{topic.title[lang]}</Txt>
              {acc.badges.includes(topic.id) && <Icon name="award" size={16} color={colors.orange} />}
            </Row>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  grid: { flexWrap: 'wrap', gap: space.m },
  card: { flexBasis: '47%', flexGrow: 1, padding: space.s, paddingBottom: space.m, borderRadius: radius.l, backgroundColor: c.surface },
}));
