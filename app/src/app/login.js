import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { Button, ErrorBox, Icon, Input, Row, Screen, Segmented, Txt } from '../components/ui';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../lib/auth';
import { LANGS, useI18n } from '../lib/i18n';
import { colors, glow, makeStyles, radius, space } from '../lib/theme';

// Mock accounts created on the server for testing (password for all: SafeTrip2026).
const TEST_ACCOUNTS = ['amira', 'sana', 'yassine'];

export default function Login() {
  const styles = useStyles();
  const { t, lang, setLang, errorText } = useI18n();
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await login(email.trim(), password);
      else await register({ name: name.trim(), email: email.trim(), phone: phone.trim() || undefined, password });
    } catch (e) {
      setError(errorText(e.code));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        footer={
          <>
            <Button
              title={mode === 'login' ? t.continue : t.createAccount}
              iconRight="arrow-right"
              onPress={submit}
              loading={busy}
              disabled={!email || !password || (mode === 'register' && !name)}
            />
            <Row gap={space.s} align="flex-start">
              <Icon name="shield" size={16} color={colors.green} style={{ marginTop: 2 }} />
              <Txt size="small" style={{ flex: 1 }}>
                {t.privacyNote}
              </Txt>
            </Row>
          </>
        }
      >
        <Row justify="flex-end" gap={space.xs} style={{ marginBottom: space.l }}>
          {LANGS.map((l) => (
            <Pressable key={l.code} onPress={() => setLang(l.code)} style={[styles.lang, lang === l.code && styles.langOn]} hitSlop={4}>
              <Txt size="small" bold color={lang === l.code ? colors.text : colors.textMuted}>
                {l.label}
              </Txt>
            </Pressable>
          ))}
        </Row>

        <LinearGradient colors={[colors.violet, colors.violet2]} style={[styles.logo, glow(colors.violet)]}>
          <Icon name="shield" size={30} color={colors.white} />
        </LinearGradient>
        <Txt size="hero" bold style={{ marginTop: space.xl }}>
          {t.welcomeTitle}
        </Txt>
        <Txt style={{ marginTop: space.m }}>{t.welcomeSub}</Txt>

        <View style={{ marginTop: space.xxl, gap: space.l }}>
          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(null);
            }}
            options={[
              { value: 'login', label: t.login },
              { value: 'register', label: t.register },
            ]}
          />
          {mode === 'register' && <Input label={t.name} value={name} onChangeText={setName} autoComplete="name" textContentType="name" icon="user" />}
          <Input
            label={t.email}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            icon="at-sign"
          />
          {mode === 'register' && (
            <Input
              label={`${t.phone} (${t.optional})`}
              hint={t.phoneHint}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoComplete="tel"
              placeholder="+216 ..."
              icon="phone"
            />
          )}
          <Input
            label={t.password}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            onSubmitEditing={submit}
            icon="lock"
            hint={mode === 'register' ? t.errors.mot_de_passe_court : undefined}
          />
          <ErrorBox text={error} />
        </View>

        {mode === 'login' && (
          <View style={{ marginTop: space.xxl, gap: space.s }}>
            <Txt size="small" bold color={colors.textMuted}>{t.testScenarios.toUpperCase()}</Txt>
            <Row gap={space.s} wrap>
              {TEST_ACCOUNTS.map((k) => (
                <Pressable
                  key={k}
                  onPress={() => {
                    setEmail(`${k}@safetrip.test`);
                    setPassword('SafeTrip2026');
                  }}
                  style={styles.testChip}
                  accessibilityRole="button"
                >
                  <Txt size="small" bold color={colors.text}>{k.charAt(0).toUpperCase() + k.slice(1)}</Txt>
                </Pressable>
              ))}
            </Row>
          </View>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  logo: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  lang: { paddingHorizontal: space.m, height: 32, borderRadius: radius.pill, justifyContent: 'center' },
  testChip: { height: 40, paddingHorizontal: space.l, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed' },
  langOn: { backgroundColor: colors.surface },
}));
