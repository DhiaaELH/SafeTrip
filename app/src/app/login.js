// Login / sign-up. Uses its own photo background (docs/loginbackground.jpg), not the
// app pattern. Fields follow docs/login.jpg: icon + text on an underline, no boxes,
// a full-width button and a "have an account?" switch at the bottom.
import { useState } from 'react';
import { ImageBackground, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Button, Icon, Row, Txt } from '../components/ui';
import { useAuth } from '../lib/auth';
import { LANGS, useI18n } from '../lib/i18n';
import { font, glow, makeStyles, radius, space, type } from '../lib/theme';

const BACKGROUND = require('../../assets/images/login-background.jpg');
// Mock accounts created on the server for testing (password for all: SafeTrip2026).
const TEST_ACCOUNTS = ['amira', 'sana', 'yassine'];
const LANG_SHORT = { fr: 'FR', ar: 'ع', en: 'EN' };
// The login screen always sits on the purple photo, so it uses light text in both themes.
const WHITE = '#FFFFFF';
const SOFT = 'rgba(255,255,255,0.72)';
const FAINT = 'rgba(255,255,255,0.5)';

function Field({ icon, ...props }) {
  const styles = useStyles();
  const { row, align } = useI18n();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, { flexDirection: row }, focused && styles.fieldFocused]}>
      <Icon name={icon} size={18} color={focused ? WHITE : SOFT} />
      <TextInput
        placeholderTextColor={FAINT}
        selectionColor={WHITE}
        style={[styles.fieldInput, { textAlign: align }]}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...props}
      />
    </View>
  );
}

export default function Login() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, errorText, row } = useI18n();
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const isLogin = mode === 'login';

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (isLogin) await login(email.trim(), password);
      else await register({ name: name.trim(), email: email.trim(), phone: phone.trim() || undefined, password });
    } catch (e) {
      setError(errorText(e.code));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ImageBackground source={BACKGROUND} resizeMode="cover" style={{ flex: 1, backgroundColor: '#3A0F7A' }}>
      {/* Slight darkening at the bottom keeps the text readable on the bright part of the photo */}
      <LinearGradient colors={['rgba(20,8,48,0.15)', 'rgba(20,8,48,0.55)']} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.page, { paddingTop: insets.top + space.m, paddingBottom: insets.bottom + space.l }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Language switch */}
          <View style={[styles.langGroup, { alignSelf: row === 'row' ? 'flex-end' : 'flex-start' }]}>
            {LANGS.map((l) => (
              <Pressable key={l.code} onPress={() => setLang(l.code)} style={[styles.lang, lang === l.code && styles.langOn]} hitSlop={4} accessibilityLabel={l.label}>
                <Txt size="small" bold color={lang === l.code ? '#3B1585' : SOFT}>{LANG_SHORT[l.code]}</Txt>
              </Pressable>
            ))}
          </View>

          {/* Logo + name + motto, centered like the reference */}
          <View style={styles.brand}>
            <LinearGradient colors={['#B57BFF', '#6D3AF0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.logo, glow('#9B5CFF', 0.9)]}>
              <Icon name="shield" size={40} color={WHITE} />
            </LinearGradient>
            <Txt size="hero" bold color={WHITE} center style={{ marginTop: space.l }}>SafeTrip</Txt>
            <Txt size="small" color={SOFT} center>{t.appTagline}</Txt>
          </View>

          <Txt size="title" bold color={WHITE} center style={{ marginTop: space.xl }}>{isLogin ? t.welcomeTitle : t.register}</Txt>

          {/* Fields */}
          <View style={styles.form}>
            {!isLogin && <Field icon="user" placeholder={t.name} value={name} onChangeText={setName} autoComplete="name" textContentType="name" />}
            <Field icon="mail" placeholder={t.email} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
            <Field icon="lock" placeholder={t.password} value={password} onChangeText={setPassword} secureTextEntry autoComplete={isLogin ? 'current-password' : 'new-password'} onSubmitEditing={submit} />
            {!isLogin && <Field icon="smartphone" placeholder={`${t.phone} (${t.optional})`} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />}
            {!isLogin && <Txt size="small" color={FAINT}>{t.errors.mot_de_passe_court}</Txt>}
            {error ? (
              <Row gap={space.s} style={styles.error}>
                <Icon name="alert-triangle" size={16} color="#FFD1DA" />
                <Txt size="small" color={WHITE} style={{ flex: 1 }}>{error}</Txt>
              </Row>
            ) : null}
          </View>

          <Button
            title={isLogin ? t.login : t.createAccount}
            onPress={submit}
            loading={busy}
            variant="light"
            disabled={!email || !password || (!isLogin && !name)}
            style={{ marginTop: space.xl }}
          />

          <Pressable onPress={() => { setMode(isLogin ? 'register' : 'login'); setError(null); }} hitSlop={8} style={styles.switch}>
            <Txt size="small" color={SOFT} center>
              {isLogin ? t.noAccount : t.haveAccount} <Txt size="small" bold color={WHITE}>{isLogin ? t.register : t.login}</Txt>
            </Txt>
          </Pressable>

          {/* Test accounts (one tap fills the fields) */}
          {isLogin && (
            <View style={{ marginTop: space.xl, gap: space.s, alignItems: 'center' }}>
              <Txt size="small" color={FAINT} center>{t.testScenarios}</Txt>
              <Row gap={space.s} justify="center" wrap>
                {TEST_ACCOUNTS.map((k) => (
                  <Pressable key={k} onPress={() => { setEmail(`${k}@safetrip.test`); setPassword('SafeTrip2026'); }} style={styles.testChip} accessibilityRole="button">
                    <Txt size="small" bold color={WHITE}>{k.charAt(0).toUpperCase() + k.slice(1)}</Txt>
                  </Pressable>
                ))}
              </Row>
            </View>
          )}

          <Pressable onPress={() => router.push('/urgence')} style={styles.emergency} accessibilityRole="button">
            <Icon name="plus-square" size={16} color={WHITE} />
            <Txt size="small" bold color={WHITE}>{t.emergencyNoLogin}</Txt>
          </Pressable>

          <Row gap={space.s} align="flex-start" justify="center" style={{ marginTop: space.xl, paddingHorizontal: space.l }}>
            <Icon name="shield" size={14} color={SOFT} style={{ marginTop: 2 }} />
            <Txt size="small" color={FAINT} style={{ flexShrink: 1 }}>{t.privacyNote}</Txt>
          </Row>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const useStyles = makeStyles(() => ({
  page: { flexGrow: 1, paddingHorizontal: space.xl },
  langGroup: { flexDirection: 'row', padding: 3, gap: 2, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)' },
  lang: { minWidth: 38, height: 30, paddingHorizontal: space.m, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  langOn: { backgroundColor: WHITE },
  brand: { alignItems: 'center', marginTop: space.xl },
  logo: { width: 92, height: 92, borderRadius: 30, borderTopLeftRadius: radius.notch, alignItems: 'center', justifyContent: 'center' },
  form: { marginTop: space.l, gap: space.xs },
  field: { alignItems: 'center', gap: space.m, minHeight: 56, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.28)' },
  fieldFocused: { borderBottomColor: WHITE, borderBottomWidth: 1.5 },
  fieldInput: { flex: 1, color: WHITE, fontSize: type.body, fontFamily: font.regular, paddingVertical: space.m },
  error: { marginTop: space.m, padding: space.m, borderRadius: radius.m, backgroundColor: 'rgba(255,84,112,0.25)' },
  switch: { marginTop: space.l, minHeight: 32, justifyContent: 'center' },
  emergency: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: space.s, marginTop: space.xl, height: 40, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: 'rgba(238,62,92,0.85)' },
  testChip: { height: 34, paddingHorizontal: space.l, borderRadius: radius.pill, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderStyle: 'dashed' },
}));
