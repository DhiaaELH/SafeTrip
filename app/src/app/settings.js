import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import * as Location from 'expo-location';
import { Button, Card, Divider, ErrorBox, Header, Icon, Input, Row, Screen, Section, Txt } from '../components/ui';
import { patch, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { API_URL } from '../lib/config';
import { LANGS, useI18n } from '../lib/i18n';
import { useTrip } from '../lib/tracking';
import { colors, setThemePref, space, themePref } from '../lib/theme';

export default function Settings() {
  const { t, lang, setLang, errorText } = useI18n();
  const { user, logout, updateUser } = useAuth();
  const { demo, setDemo, lastPos } = useTrip();
  const [scenarioMsg, setScenarioMsg] = useState(null);
  const [scenarioBusy, setScenarioBusy] = useState(null);
  const isTestAccount = (user?.email || '').endsWith('@safetrip.test');

  const runScenario = async (id) => {
    setScenarioBusy(id);
    setScenarioMsg(null);
    try {
      // Yassine's trip starts near you, so the map looks familiar.
      let near = lastPos;
      if (!near) {
        const l = await Location.getLastKnownPositionAsync().catch(() => null);
        if (l) near = { lat: l.coords.latitude, lng: l.coords.longitude };
      }
      await post(`/dev/scenarios/${id}`, near ? { lat: near.lat, lng: near.lng } : {});
      setScenarioMsg({ ok: true, text: id === 'sana_demande' ? t.pingSent : t.scenarioStarted });
    } catch (e) {
      setScenarioMsg({ ok: false, text: errorText(e.code) });
    } finally {
      setScenarioBusy(null);
    }
  };

  const resetDemo = () =>
    Alert.alert(t.resetDemo, t.resetDemoConfirm, [
      { text: t.cancel, style: 'cancel' },
      { text: t.confirm, style: 'destructive', onPress: async () => { await post('/dev/reset').catch(() => {}); logout(); } },
    ]);

  const THEMES = [
    { code: 'dark', label: t.themeDark },
    { code: 'light', label: t.themeLight },
    { code: 'system', label: t.themeSystem },
  ];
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

      <Section title={t.appearance}>
        <Card padded={false}>
          {THEMES.map((th, i) => (
            <View key={th.code}>
              {i > 0 && <Divider />}
              <Pressable onPress={() => th.code !== themePref && setThemePref(th.code)} style={styles.option} accessibilityRole="radio" accessibilityState={{ selected: themePref === th.code }}>
                <Row>
                  <Txt bold color={colors.text} style={{ flex: 1 }}>{th.label}</Txt>
                  <View style={[styles.radio, themePref === th.code && styles.radioOn]}>{themePref === th.code && <View style={styles.radioDot} />}</View>
                </Row>
              </Pressable>
            </View>
          ))}
        </Card>
        <Txt size="small" color={colors.textFaint}>{t.themeNote}</Txt>
      </Section>

      <Section title={t.demoMode}>
        <Card>
          <Row>
            <Txt size="small" style={{ flex: 1 }}>{t.demoModeSub}</Txt>
            <Switch value={demo} onValueChange={setDemo} trackColor={{ true: colors.blue, false: colors.line }} thumbColor={colors.white} />
          </Row>
        </Card>
      </Section>

      {isTestAccount && (
        <Section title={t.testScenarios}>
          <Txt size="small">{t.testScenariosSub}</Txt>
          <Card padded={false}>
            {Object.keys(t.scenario).map((id, i) => (
              <View key={id}>
                {i > 0 && <Divider />}
                <Pressable onPress={() => runScenario(id)} style={styles.scenario} disabled={!!scenarioBusy} accessibilityRole="button">
                  <Row>
                    <Icon name={id === 'sana_demande' ? 'message-circle' : 'play-circle'} color={colors.blue} />
                    <View style={{ flex: 1 }}>
                      <Txt bold color={colors.text}>{t.scenario[id].title}</Txt>
                      <Txt size="small">{t.scenario[id].sub}</Txt>
                    </View>
                    {scenarioBusy === id ? <Txt size="small">…</Txt> : <Icon name="chevron-right" color={colors.textFaint} />}
                  </Row>
                </Pressable>
              </View>
            ))}
          </Card>
          {scenarioMsg && (
            <Card accent={scenarioMsg.ok ? colors.green : colors.red}>
              <Txt size="small" color={colors.text}>{scenarioMsg.text}</Txt>
            </Card>
          )}
          <Button title={t.resetDemo} icon="refresh-cw" variant="ghost" onPress={resetDemo} />
        </Section>
      )}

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
  scenario: { minHeight: 64, justifyContent: 'center', paddingHorizontal: space.l, paddingVertical: space.m },
  radio: { width: 22, height: 22, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.blue },
  radioDot: { width: 10, height: 10, backgroundColor: colors.blue },
});
