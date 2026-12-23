// Breakdown: safety checklist, insurer assistance number, tell my contacts (during a trip).
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { Button, Card, Divider, Header, Icon, Input, Row, Screen, Section, Txt } from '../../components/ui';
import { post } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useAccountPrefs } from '../../lib/prefs';
import { useTrip } from '../../lib/tracking';
import { colors, makeStyles, space } from '../../lib/theme';
import { callNumber } from '../../lib/links';

export default function Breakdown() {
  const s = useStyles();
  const { t, row } = useI18n();
  const { acc, setAcc } = useAccountPrefs();
  const { live } = useTrip();
  const [done, setDone] = useState([]);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = (i) => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));
  const alertContacts = async () => {
    if (!live) return;
    setBusy(true);
    const l = await Location.getLastKnownPositionAsync().catch(() => null);
    await post(`/trips/${live.trip.id}/panne`, l ? { lat: l.coords.latitude, lng: l.coords.longitude } : {}).catch(() => {});
    setBusy(false);
    setSent(true);
  };
  const num = acc.assistanceNumber.replace(/[^+0-9]/g, '');

  return (
    <Screen header={<Header title={t.breakdownTitle} back />}>
      <Card notch padded={false}>
        {t.bd.map((line, i) => (
          <View key={i}>
            {i > 0 && <Divider />}
            <Pressable onPress={() => toggle(i)} style={[s.item, { flexDirection: row }]} accessibilityRole="checkbox" accessibilityState={{ checked: done.includes(i) }}>
              <View style={[s.check, done.includes(i) && s.checkOn]}>{done.includes(i) && <Icon name="check" size={14} color={colors.white} />}</View>
              <Txt bold={!done.includes(i)} color={done.includes(i) ? colors.textMuted : colors.text} style={{ flex: 1 }}>{line}</Txt>
            </Pressable>
          </View>
        ))}
      </Card>

      <Section title={t.assistanceNumber}>
        <Row gap={space.s}>
          <Input style={{ flex: 1 }} value={acc.assistanceNumber} onChangeText={(v) => setAcc('assistanceNumber', v)} keyboardType="phone-pad" icon="phone" placeholder="+216 …" />
          <Button title="" icon="phone" variant="safe" disabled={!num} onPress={() => callNumber(num)} style={{ width: 64 }} />
        </Row>
      </Section>

      <Section>
        {sent ? (
          <Card accent={colors.green}>
            <Txt bold color={colors.text}>{t.contactsAlerted}</Txt>
          </Card>
        ) : (
          <Button title={t.alertContacts} icon="users" onPress={alertContacts} loading={busy} disabled={!live} />
        )}
        {!live && <Txt size="small" center>{t.needTrip}</Txt>}
        <Button title={t.cats.carburant} icon="map-pin" variant="secondary" onPress={() => router.push({ pathname: '/urgence/proximite', params: { cat: 'carburant' } })} />
      </Section>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  item: { alignItems: 'center', gap: space.m, padding: space.l },
  check: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: c.surface2, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: c.green, borderColor: c.green },
}));
