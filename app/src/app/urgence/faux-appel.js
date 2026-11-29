// Fake call setup: caller name and delay, then a realistic incoming call screen.
import { useEffect, useRef, useState } from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Header, Input, Num, Row, Screen, Section, Txt } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { useAccountPrefs } from '../../lib/prefs';
import { colors, makeStyles, radius, space } from '../../lib/theme';

const DELAYS = [0, 10, 30, 60];

export default function FakeCallSetup() {
  const s = useStyles();
  const { t } = useI18n();
  const { acc, setAcc } = useAccountPrefs();
  const [delay, setDelay] = useState(10);
  const [left, setLeft] = useState(null);
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);

  const start = () => {
    if (delay === 0) {
      router.push({ pathname: '/urgence/appel', params: { name: acc.fakeCaller } });
      return;
    }
    setLeft(delay);
    timer.current = setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          clearInterval(timer.current);
          router.push({ pathname: '/urgence/appel', params: { name: acc.fakeCaller } });
          return null;
        }
        return l - 1;
      });
    }, 1000);
  };

  return (
    <Screen header={<Header title={t.fakeCallTitle} subtitle={t.fakeCallSub} back />} footer={<Button title={t.startFake} icon="phone-incoming" onPress={start} disabled={left != null} />}>
      <Input label={t.callerName} value={acc.fakeCaller} onChangeText={(v) => setAcc('fakeCaller', v)} icon="user" />
      <Section title={t.callIn}>
        <Row gap={space.s}>
          {DELAYS.map((d) => {
            const on = d === delay;
            return (
              <Pressable key={d} onPress={() => setDelay(d)} style={[s.pill, on && s.pillOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                <Txt size="small" bold color={on ? colors.white : colors.textMuted} center>{d === 0 ? t.nowLabel : t.inSec(d)}</Txt>
              </Pressable>
            );
          })}
        </Row>
      </Section>
      {left != null && (
        <Card accent={colors.blue} style={{ marginTop: space.xl }}>
          <Num size="title" bold center>{left}</Num>
          <Txt size="small" center>{t.fakeWaiting(left)}</Txt>
        </Card>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  pill: { flex: 1, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
  pillOn: { backgroundColor: c.violet },
}));
