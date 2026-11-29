// One quiz: 3 questions, instant feedback, badge for 3/3.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Illustration from '../../../components/illustrations/Illustration';
import { Button, Header, Icon, Screen, Txt } from '../../../components/ui';
import { topicById } from '../../../lib/firstaid';
import { useI18n } from '../../../lib/i18n';
import { useAccountPrefs } from '../../../lib/prefs';
import { colors, makeStyles, radius, space, tint } from '../../../lib/theme';

export default function Quiz() {
  const s = useStyles();
  const { id } = useLocalSearchParams();
  const { t, lang } = useI18n();
  const { setAcc } = useAccountPrefs();
  const topic = topicById(id);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  if (!topic) return <Screen header={<Header title={t.quizTitle} back />} />;
  const q = topic.quiz[i];

  const pick = (k) => {
    if (picked != null) return;
    setPicked(k);
    const ok = k === q.correct;
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    if (ok) setScore((x) => x + 1);
  };
  const next = () => {
    if (i < topic.quiz.length - 1) {
      setI(i + 1);
      setPicked(null);
      return;
    }
    setFinished(true);
    if (score === topic.quiz.length) setAcc('badges', (b) => (b.includes(topic.id) ? b : [...b, topic.id]));
  };

  if (finished) {
    const perfect = score === topic.quiz.length;
    return (
      <Screen header={<Header title={topic.title[lang]} back />} footer={<Button title={t.done} icon="check" onPress={() => router.back()} />}>
        <View style={s.result}>
          <View style={[s.badge, { backgroundColor: perfect ? colors.orange : colors.surface2 }]}>
            <Icon name={perfect ? 'award' : 'refresh-cw'} size={48} color={perfect ? colors.white : colors.textMuted} />
          </View>
          <Txt size="hero" bold center style={{ marginTop: space.l }}>{t.quizResult(score, topic.quiz.length)}</Txt>
          <Txt center>{perfect ? t.badgeEarned : t.badgeNeed}</Txt>
        </View>
        {!perfect && (
          <Button title={t.retry} variant="secondary" icon="refresh-cw" onPress={() => { setI(0); setPicked(null); setScore(0); setFinished(false); }} />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      header={<Header title={topic.title[lang]} subtitle={t.questionOf(i + 1, topic.quiz.length)} back />}
      footer={picked != null ? <Button title={i < topic.quiz.length - 1 ? t.next : t.done} iconRight="arrow-right" onPress={next} /> : null}
    >
      <Illustration name={topic.steps[Math.min(i + 1, topic.steps.length - 1)].ill} />
      <Txt size="title" bold style={{ marginTop: space.l }}>{q.question[lang]}</Txt>
      <View style={{ gap: space.s, marginTop: space.l }}>
        {q.answers.map((a, k) => {
          const isRight = picked != null && k === q.correct;
          const isWrong = picked === k && k !== q.correct;
          return (
            <Pressable key={k} onPress={() => pick(k)} style={[s.answer, isRight && { backgroundColor: tint(colors.green, 0.18), borderColor: colors.green }, isWrong && { backgroundColor: tint(colors.red, 0.15), borderColor: colors.red }]}>
              <Txt bold color={colors.text} style={{ flex: 1 }}>{a[lang]}</Txt>
              {isRight && <Icon name="check-circle" color={colors.green} />}
              {isWrong && <Icon name="x-circle" color={colors.red} />}
            </Pressable>
          );
        })}
      </View>
      {picked != null && (
        <Txt bold center color={picked === q.correct ? colors.green : colors.red} style={{ marginTop: space.l }}>
          {picked === q.correct ? t.correct : t.wrong}
        </Txt>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  answer: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56, paddingHorizontal: space.l, borderRadius: radius.l, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: c.surface },
  result: { alignItems: 'center', marginTop: space.xxl, gap: space.s },
  badge: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center' },
}));
