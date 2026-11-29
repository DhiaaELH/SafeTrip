// Login / sign-up, following "login images/login page reference.png" in a cleaner form.
// The background illustration is drawn at full screen width from the top, so its glowing
// ring always sits behind the shield. Below the picture the page continues in the same
// dark color (the picture fades into it).
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Icon, Txt } from '../components/ui';
import ShieldBadge from '../components/ShieldBadge';
import { useAuth } from '../lib/auth';
import { LANGS, useI18n } from '../lib/i18n';
import { font, radius, space, type } from '../lib/theme';

const BACKGROUND = require('../../assets/images/login-background.jpg');
const BG_RATIO = 2; // the picture is 688 x 1376
const RING_Y = 300 / 688; // center of the glowing ring, as a fraction of the screen width
const PAGE = '#0D0B30'; // color the picture fades into at the bottom

// Mock accounts created on the server for testing (password for all: SafeTrip2026).
const TEST_ACCOUNTS = ['amira', 'sana', 'yassine'];
const LANG_SHORT = { fr: 'FR', ar: 'ع', en: 'EN' };
const FEATURES = [
  { key: 'walk', icon: 'walk' },
  { key: 'car', icon: 'car-side' },
  { key: 'theft', icon: 'shield-lock-outline' },
  { key: 'firstaid', icon: 'medical-bag' },
];

// Always on the dark picture: light text in both themes.
const WHITE = '#FFFFFF';
const SOFT = 'rgba(255,255,255,0.78)';
const FAINT = 'rgba(255,255,255,0.5)';
const LILAC = '#B794FF';
const LINE = 'rgba(183,148,255,0.35)';
const GLASS = 'rgba(30,16,74,0.68)';

function Field({ icon, secure, labels, ...props }) {
  const { row, align } = useI18n();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View style={[s.field, { flexDirection: row }, focused && s.fieldFocused]}>
      <View style={s.fieldIcon}>
        <Icon name={icon} size={20} color={focused ? WHITE : SOFT} />
      </View>
      <View style={s.fieldDivider} />
      <TextInput
        placeholderTextColor={FAINT}
        selectionColor={LILAC}
        secureTextEntry={secure && hidden}
        style={[s.fieldInput, { textAlign: align }]}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...props}
      />
      {secure && (
        <Pressable onPress={() => setHidden(!hidden)} hitSlop={10} style={s.eye} accessibilityRole="button" accessibilityLabel={hidden ? labels.show : labels.hide}>
          <Icon name={hidden ? 'eye-off' : 'eye'} size={20} color={SOFT} />
        </Pressable>
      )}
    </View>
  );
}

// Text between two thin lines ("—— text ——").
function Divider({ children, style }) {
  const { row } = useI18n();
  return (
    <View style={[{ flexDirection: row, alignItems: 'center', gap: space.m }, style]}>
      <View style={s.rule} />
      {children}
      <View style={s.rule} />
    </View>
  );
}

// Red emergency button with a slow pulse around it (still when "reduce motion" is on).
function EmergencyButton({ label, onPress }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, useNativeDriver: true }));
      loop.start();
    });
    return () => loop?.stop();
  }, [pulse]);
  return (
    <View style={s.emergencyWrap}>
      <Animated.View
        pointerEvents="none"
        style={[s.emergencyPulse, {
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
          transform: [{ scaleX: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }, { scaleY: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }],
        }]}
      />
      <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.emergencyBtn, pressed && { transform: [{ scale: 0.98 }] }]}>
        <LinearGradient colors={['#F2475F', '#B5132F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.emergencyFill}>
          <View style={s.emergencyIcon}>
            <MaterialCommunityIcons name="plus-thick" size={16} color="#D4153A" />
          </View>
          <Txt bold color={WHITE}>{label}</Txt>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

export default function Login() {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { t, lang, setLang, errorText, row } = useI18n();
  const L = t.loginPage;
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [feature, setFeature] = useState(null);
  const isLogin = mode === 'login';
  const canSubmit = email && password && (isLogin || name) && !busy;

  // Shield centered on the ring of the picture.
  const shield = Math.min(W * 0.46, 240);
  const shieldTop = W * RING_Y - shield * 0.47;
  const pad = Math.max(space.xl, W * 0.06);

  const submit = async () => {
    if (!canSubmit) return;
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

  const tapFeature = (key) => {
    if (key === 'firstaid') return router.push('/urgence/guide');
    setFeature(feature === key ? null : key);
  };

  return (
    <View style={{ flex: 1, backgroundColor: PAGE }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + space.xl }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Picture + a darker lower half so the form stays readable */}
          <Image source={BACKGROUND} style={{ position: 'absolute', top: 0, left: 0, width: W, height: W * BG_RATIO }} />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(13,11,48,0)', 'rgba(13,11,48,0.72)', 'rgba(13,11,48,0.9)']}
            locations={[0, 0.4, 1]}
            style={{ position: 'absolute', top: W * 0.9, left: 0, width: W, height: W * (BG_RATIO - 0.9) }}
          />

          {/* Language switch */}
          <View style={[s.langGroup, { top: insets.top + space.s }, row === 'row' ? { right: pad } : { left: pad }]}>
            {LANGS.map((l) => {
              const on = lang === l.code;
              return (
                <Pressable key={l.code} onPress={() => setLang(l.code)} style={s.langBtn} hitSlop={4} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={l.label}>
                  {on ? (
                    <LinearGradient colors={['#9B6BFF', '#6D3AF0']} style={s.langOn}>
                      <Txt size="small" bold color={WHITE}>{LANG_SHORT[l.code]}</Txt>
                    </LinearGradient>
                  ) : (
                    <Txt size="small" bold color={SOFT}>{LANG_SHORT[l.code]}</Txt>
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={{ paddingHorizontal: pad }}>
            {/* Shield, name, motto */}
            <View style={{ alignItems: 'center', marginTop: Math.max(shieldTop, insets.top + 48) }}>
              <ShieldBadge tier="login" size={shield} mode="dark" />
              <Text style={[s.wordmark, { fontSize: Math.min(W * 0.13, 60) }]} accessibilityRole="header">
                Safe<Text style={s.wordmarkAccent}>Trip</Text>
              </Text>
              <Divider style={{ marginTop: space.xs, alignSelf: 'stretch' }}>
                {/* letter spacing would break the joined Arabic letters */}
                <Text style={[s.tagline, lang === 'ar' && { letterSpacing: 0 }]} numberOfLines={1} adjustsFontSizeToFit>{L.tagline}</Text>
              </Divider>
            </View>

            {/* What SafeTrip does (tap for one line about it; first aid opens the guide) */}
            {isLogin && (
              <>
                <View style={[s.features, { flexDirection: row }]}>
                  {FEATURES.map((f) => {
                    const on = feature === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => tapFeature(f.key)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        style={({ pressed }) => [s.feature, on && s.featureOn, pressed && { transform: [{ scale: 0.97 }] }]}
                      >
                        <MaterialCommunityIcons name={f.icon} size={28} color={on ? WHITE : '#D9CCFF'} />
                        <Txt size="small" bold color={WHITE} center numberOfLines={2} style={{ fontSize: 11.5, lineHeight: 15 }}>{L.features[f.key]}</Txt>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={s.featureNote}>
                  {feature && <Txt size="small" color={SOFT} center>{L.featureSub[feature]}</Txt>}
                </View>
              </>
            )}

            {/* Form */}
            <View style={{ gap: space.m, marginTop: isLogin ? 0 : space.xxl }}>
              {!isLogin && <Field icon="user" placeholder={t.name} value={name} onChangeText={setName} autoComplete="name" textContentType="name" />}
              <Field icon="mail" placeholder={t.email} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
              <Field
                icon="lock"
                secure
                labels={{ show: L.showPassword, hide: L.hidePassword }}
                placeholder={t.password}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                onSubmitEditing={submit}
              />
              {!isLogin && <Field icon="smartphone" placeholder={`${t.phone} (${t.optional})`} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />}
              {!isLogin && <Txt size="small" color={FAINT} style={{ paddingHorizontal: space.l }}>{t.errors.mot_de_passe_court}</Txt>}
              {error ? (
                <View style={[s.error, { flexDirection: row }]}>
                  <Icon name="alert-triangle" size={16} color="#FFD1DA" />
                  <Txt size="small" color={WHITE} style={{ flex: 1 }}>{error}</Txt>
                </View>
              ) : null}
            </View>

            {/* Main button */}
            <Pressable
              onPress={submit}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit, busy }}
              style={({ pressed }) => [s.submit, !canSubmit && { opacity: 0.55 }, pressed && canSubmit && { transform: [{ scale: 0.98 }] }]}
            >
              <LinearGradient colors={['#A274FF', '#6D3AF0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.submitFill, { flexDirection: row }]}>
                <Icon name={isLogin ? 'log-in' : 'user-plus'} size={21} color={WHITE} directional />
                <Txt bold color={WHITE} style={{ fontSize: 17 }}>{busy ? '…' : isLogin ? t.login : t.createAccount}</Txt>
              </LinearGradient>
            </Pressable>

            {/* Switch login / sign-up */}
            <Divider style={{ marginTop: space.l }}>
              <Pressable onPress={() => { setMode(isLogin ? 'register' : 'login'); setError(null); }} hitSlop={10} accessibilityRole="button">
                <Txt size="small" color={SOFT} center>
                  {isLogin ? t.noAccount : t.haveAccount}{' '}
                  <Txt size="small" bold color={LILAC}>{isLogin ? L.registerCta : L.loginCta}</Txt>
                </Txt>
              </Pressable>
            </Divider>

            <EmergencyButton label={t.emergencyNoLogin} onPress={() => router.push('/urgence')} />

            {/* Test accounts (one tap fills the fields) */}
            {isLogin && (
              <>
                <Divider style={{ marginTop: space.l + 4 }}>
                  <Txt size="small" color={FAINT}>{t.testScenarios}</Txt>
                </Divider>
                <View style={[s.tests, { flexDirection: row }]}>
                  {TEST_ACCOUNTS.map((k) => (
                    <Pressable
                      key={k}
                      onPress={() => { setEmail(`${k}@safetrip.test`); setPassword('SafeTrip2026'); setError(null); }}
                      style={({ pressed }) => [s.testChip, { flexDirection: row }, pressed && { backgroundColor: 'rgba(183,148,255,0.12)' }]}
                      accessibilityRole="button"
                    >
                      <Icon name="user" size={15} color={SOFT} />
                      <Txt size="small" bold color={WHITE}>{k.charAt(0).toUpperCase() + k.slice(1)}</Txt>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  langGroup: {
    position: 'absolute', zIndex: 2, flexDirection: 'row', alignItems: 'center', padding: 4, gap: 2,
    borderRadius: radius.pill, backgroundColor: 'rgba(20,12,52,0.6)', borderWidth: 1, borderColor: 'rgba(183,148,255,0.22)',
  },
  langBtn: { minWidth: 44, height: 34, alignItems: 'center', justifyContent: 'center' },
  langOn: { minWidth: 44, height: 34, paddingHorizontal: space.m, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  wordmark: {
    fontFamily: 'Poppins_700Bold_Italic', color: WHITE, letterSpacing: -1, marginTop: space.xs, includeFontPadding: false,
    textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8,
  },
  wordmarkAccent: { color: LILAC, textShadowColor: 'rgba(155,92,255,0.75)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 18 },
  tagline: { flexShrink: 1, fontFamily: font.regular, fontSize: 14, color: SOFT, letterSpacing: 1.4 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: LINE },
  features: { gap: space.s + 2, marginTop: space.xl },
  feature: {
    flex: 1, aspectRatio: 0.95, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4,
    borderRadius: radius.l, backgroundColor: GLASS, borderWidth: 1, borderColor: 'rgba(183,148,255,0.25)',
  },
  featureOn: { backgroundColor: 'rgba(109,58,240,0.55)', borderColor: LILAC },
  featureNote: { minHeight: 40, justifyContent: 'center', paddingHorizontal: space.s },
  field: {
    alignItems: 'center', height: 56, borderRadius: 28, backgroundColor: GLASS,
    borderWidth: 1, borderColor: 'rgba(183,148,255,0.3)',
  },
  fieldFocused: { borderColor: LILAC, backgroundColor: 'rgba(48,26,110,0.7)' },
  fieldIcon: { width: 56, alignItems: 'center', justifyContent: 'center' },
  fieldDivider: { width: 1, height: 24, backgroundColor: 'rgba(183,148,255,0.35)' },
  fieldInput: { flex: 1, color: WHITE, fontSize: type.body, fontFamily: font.regular, paddingHorizontal: space.l, height: '100%' },
  eye: { width: 52, height: '100%', alignItems: 'center', justifyContent: 'center' },
  error: { alignItems: 'center', gap: space.s, padding: space.m, borderRadius: radius.m, backgroundColor: 'rgba(255,84,112,0.22)' },
  submit: {
    marginTop: space.xl, borderRadius: 30,
    shadowColor: '#8B5CF6', shadowOpacity: 0.6, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 10,
  },
  submitFill: { height: 58, borderRadius: 30, alignItems: 'center', justifyContent: 'center', gap: space.m },
  emergencyWrap: { marginTop: space.l + 4, alignSelf: 'center', width: '80%' },
  emergencyPulse: { ...StyleSheet.absoluteFillObject, borderRadius: 30, borderWidth: 2, borderColor: '#FF4D6A' },
  emergencyBtn: { borderRadius: 30, shadowColor: '#FF2D55', shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  emergencyFill: { flexDirection: 'row', height: 54, borderRadius: 30, alignItems: 'center', justifyContent: 'center', gap: space.m, paddingHorizontal: space.l },
  emergencyIcon: { width: 26, height: 26, borderRadius: 8, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  tests: { justifyContent: 'center', gap: space.s, marginTop: space.m, flexWrap: 'wrap' },
  testChip: {
    alignItems: 'center', gap: 6, height: 40, paddingHorizontal: space.l, borderRadius: radius.pill,
    borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(183,148,255,0.5)',
  },
});
