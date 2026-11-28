import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Button, Card, Divider, ErrorBox, Header, Icon, Input, Row, Screen, Section, Txt } from '../components/ui';
import { patch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { API_URL } from '../lib/config';
import { LANGS, useI18n } from '../lib/i18n';
import { useTrip } from '../lib/tracking';
import { colors, space } from '../lib/theme';

export default function Settings() {
  const { t, lang, setLang, errorText } = useI18n();
  const { user, logout, updateUser } = useAuth();
  const { demo, setDemo } = useTrip();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await patch('/me', { name: name.trim(), phone: phone.trim() });
      updateUser(r.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(errorText(e.code));
    } finally {
      setBusy(false);
    }
  };

  const changed = name.trim() !== (user?.name || '') || phone.trim() !== (user?.phone || '');

  return (
    <Screen header={<Header title={t.settings} back />}>
      <Section title={t.profile} style={{ marginTop: space.s }}>
        <Input label={t.name} value={name} onChangeText={setName} icon="user" />
        <Input label={t.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" icon="phone" hint={t.phoneHint} />
        <Input label={t.email} value={user?.email || ''} editable={false} icon="at-sign" inputStyle={{ color: colors.textMuted }} />
        <ErrorBox text={error} />
        <Button title={saved ? t.saved : t.save} icon={saved ? 'check' : undefined} variant={changed ? 'primary' : 'secondary'} disabled={!changed && !saved} loading={busy} onPress={save} />
      </Section>

      <Section title={t.language}>
        <Card padded={false}>
          {LANGS.map((l, i) => (
            <View key={l.code}>
              {i > 0 && <Divider />}
              <Pressable onPress={() => setLang(l.code)} style={styles.option} accessibilityRole="radio" accessibilityState={{ selected: lang === l.code }}>
                <Row>
                  <Txt bold color={colors.text} style={{ flex: 1 }}>{l.label}</Txt>
                  <View style={[styles.radio, lang === l.code && styles.radioOn]}>{lang === l.code && <View style={styles.radioDot} />}</View>
                </Row>
              </Pressable>
            </View>
          ))}
        </Card>
      </Section>

      <Section title={t.demoMode}>
        <Card>
          <Row>
            <Txt size="small" style={{ flex: 1 }}>{t.demoModeSub}</Txt>
            <Switch value={demo} onValueChange={setDemo} trackColor={{ true: colors.blue, false: colors.line }} thumbColor={colors.white} />
          </Row>
        </Card>
      </Section>

      <Section title={t.about}>
        <Card style={{ gap: space.s }}>
          <Row gap={space.s}>
            <Icon name="info" size={16} color={colors.orange} />
            <Txt size="small" bold color={colors.text}>{t.limitsTitle}</Txt>
          </Row>
          <Txt size="small">{t.limitsText}</Txt>
          <Txt size="small" color={colors.textFaint}>SafeTrip 1.0 · {API_URL.replace('https://', '')}</Txt>
        </Card>
      </Section>

      <Button title={t.logout} icon="log-out" variant="ghost" style={{ marginTop: space.xxl }} onPress={logout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: { minHeight: 56, justifyContent: 'center', paddingHorizontal: space.l },
  radio: { width: 22, height: 22, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.blue },
  radioDot: { width: 10, height: 10, backgroundColor: colors.blue },
});
