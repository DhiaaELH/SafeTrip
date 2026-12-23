// One first-aid situation, step by step: a big illustration and one short sentence per step.
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Illustration from '../../../components/illustrations/Illustration';
import { Button, Header, Icon, Row, Screen, Txt } from '../../../components/ui';
import { topicById } from '../../../lib/firstaid';
import { useI18n } from '../../../lib/i18n';
import { say, stopSpeaking } from '../../../lib/speak';
import { colors, makeStyles, radius, space } from '../../../lib/theme';
import { callNumber } from '../../../lib/links';

export default function GuideTopic() {
  const s = useStyles();
  const { id } = useLocalSearchParams();
  const { t, lang, row } = useI18n();
  const topic = topicById(id);
  const [i, setI] = useState(0);
  const [reading, setReading] = useState(false);

  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    if (reading && topic) say(topic.steps[i][lang], lang, { onDone: () => {} });
  }, [i, reading, topic, lang]);

  if (!topic) return <Screen header={<Header title={t.guideTitle} back />} />;
  const step = topic.steps[i];
  const last = i === topic.steps.length - 1;

  return (
    <Screen
      header={<Header title={topic.title[lang]} subtitle={t.stepOf(i + 1, topic.steps.length)} back />}
      footer={
        <>
          <Row gap={space.s}>
            <Button title={t.prev} variant="secondary" icon="arrow-left" disabled={i === 0} onPress={() => setI(i - 1)} compact style={{ flex: 1 }} />
            {last ? (
              <Button title={t.done} icon="check" onPress={() => router.back()} style={{ flex: 1.4 }} />
            ) : (
              <Button title={t.next} iconRight="arrow-right" onPress={() => setI(i + 1)} style={{ flex: 1.4 }} />
            )}
          </Row>
          <Button title={t.callNum(topic.call)} icon="phone" variant="danger" onPress={() => callNumber(topic.call)} />
        </>
      }
    >
      {/* Progress dots */}
      <Row gap={6} justify="center" style={{ marginVertical: space.s }}>
        {topic.steps.map((_, k) => (
          <Pressable key={k} onPress={() => setI(k)} hitSlop={6}>
            <View style={[s.dot, k === i && s.dotOn]} />
          </Pressable>
        ))}
      </Row>

      <View style={s.card}>
        <Illustration name={step.ill} />
        <Row align="flex-start" gap={space.m} style={{ marginTop: space.l }}>
          <View style={s.num}>
            <Txt bold color={colors.white} center>{i + 1}</Txt>
          </View>
          <Txt size="title" bold color={colors.text} style={{ flex: 1 }}>{step[lang]}</Txt>
        </Row>
      </View>

      <Row gap={space.s} wrap style={{ marginTop: space.l }}>
        <Pressable
          onPress={() => {
            if (reading) stopSpeaking();
            setReading(!reading);
          }}
          style={[s.chip, { flexDirection: row }]}
        >
          <Icon name={reading ? 'volume-x' : 'volume-2'} size={16} color={colors.violet} />
          <Txt size="small" bold color={colors.violet}>{reading ? t.stopReading : t.readAloud}</Txt>
        </Pressable>
        {topic.coach && (
          <Pressable onPress={() => router.push('/urgence/rcp')} style={[s.chip, { flexDirection: row }]}>
            <Icon name="heart" size={16} color={colors.pink} />
            <Txt size="small" bold color={colors.pink}>{t.openCoach}</Txt>
          </Pressable>
        )}
        <Pressable onPress={() => router.push(`/urgence/quiz/${topic.id}`)} style={[s.chip, { flexDirection: row }]}>
          <Icon name="award" size={16} color={colors.orange} />
          <Txt size="small" bold color={colors.orange}>{t.takeQuiz}</Txt>
        </Pressable>
      </Row>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.surface2 },
  dotOn: { width: 24, backgroundColor: c.violet },
  card: { padding: space.m, paddingBottom: space.xl, borderRadius: radius.xl, borderTopLeftRadius: radius.notch, backgroundColor: c.surface },
  num: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.violet, alignItems: 'center', justifyContent: 'center' },
  chip: { alignItems: 'center', gap: space.s, height: 38, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: c.surface },
}));
