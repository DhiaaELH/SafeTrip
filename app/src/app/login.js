// Login / sign-up, following "login images/login page reference.png" in a cleaner form.
// Everything fits on one screen (no scrolling): fixed blocks, and flexible spaces between
// them that share whatever height the phone has. The background is drawn at full width from
// the top, so its glowing ring always sits behind the shield; it fades into the page color.
// (When the keyboard is open the page may scroll, so the fields stay reachable.)
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView,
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
import { font, radius, space } from '../lib/theme';

const BACKGROUND = require('../../assets/images/login-background.jpg');
const BG_RATIO = 1290 / 688; // picture height / width
const RING_Y = 300 / 688; // center of the glowing ring, as a fraction of the screen width
const PAGE = '#0E0B33'; // color the picture fades into at the bottom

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
const FIELD_H = 50;

const usePulse = (duration) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      loop = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: true }));
      loop.start();
    });
    return () => { cancelled = true; loop?.stop(); };
  }, [v, duration]);
  return v;
};

function Field({ icon, secure, labels, ...props }) {
  const { row, align } = useI18n();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View style={[s.field, { flexDirection: row }, focused && s.fieldFocused]}>
      <View style={s.fieldIcon}>
        <Icon name={icon} size={18} color={focused ? WHITE : SOFT} />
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
          <Icon name={hidden ? 'eye-off' : 'eye'} size={18} color={SOFT} />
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

// Red emergency button. The button itself breathes, and a red halo spreads out from
// its edges behind it (all still when "reduce motion" is on).
function EmergencyButton({ label, onPress }) {
  const v = usePulse(1600);
  return (
    <View style={s.emergencyWrap}>
      <Animated.View
        pointerEvents="none"
        style={[s.emergencyHalo, {
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
          transform: [
            { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) },
            { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) },
          ],
        }]}
      />
      <Animated.View style={{ transform: [{ scale: v.interpolate({ inputRange: [0, 0.15, 0.5, 1], outputRange: [1, 1.025, 1, 1] }) }] }}>
        <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && { transform: [{ scale: 0.97 }] }}>
          <LinearGradient colors={['#F2475F', '#B5132F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.emergencyFill}>
            <View style={s.emergencyIcon}>
              <MaterialCommunityIcons name="plus-thick" size={14} color="#D4153A" />
            </View>
            <Txt bold color={WHITE} style={{ fontSize: 14 }}>{label}</Txt>
          </LinearGradient>
        </Pressable>
      </Animated.View>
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
  // Height of the screen area (the biggest seen, so opening the keyboard doesn't squash the page).
  const [pageH, setPageH] = useState(0);
  const tipTimer = useRef(null);
  const isLogin = mode === 'login';
  const canSubmit = email && password && (isLogin || name) && !busy;

  // Shield centered on the ring of the picture.
  const shield = Math.min(W * 0.4, 210);
  const shieldTop = W * RING_Y - shield * 0.47;
  const pad = Math.max(space.l + 4, W * 0.06);

  useEffect(() => () => clearTimeout(tipTimer.current), []);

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

  // Tap a tile: one line about it replaces the motto for a few seconds. First aid opens the guide.
  const tapFeature = (key) => {
    if (key === 'firstaid') return router.push('/urgence/guide');
    clearTimeout(tipTimer.current);
    if (feature === key) return setFeature(null);
    setFeature(key);
    tipTimer.current = setTimeout(() => setFeature(null), 3500);
  };

  const switchMode = () => {
    setMode(isLogin ? 'register' : 'login');
    setError(null);
    setFeature(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: PAGE }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          onLayout={(e) => { const h = e.nativeEvent.layout.height; if (h > pageH) setPageH(h); }}
          contentContainerStyle={{ flexGrow: 1, minHeight: pageH || undefined, paddingBottom: insets.bottom + space.m }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          {/* Picture + a darker lower half so the form stays readable */}
          <Image source={BACKGROUND} style={{ position: 'absolute', top: 0, left: 0, width: W, height: W * BG_RATIO }} />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(14,11,51,0)', 'rgba(14,11,51,0.72)', 'rgba(14,11,51,0.92)']}
            locations={[0, 0.45, 1]}
            style={{ position: 'absolute', top: W * 0.85, left: 0, width: W, height: W * (BG_RATIO - 0.85) }}
          />

          {/* Language switch */}
          <View style={[s.langGroup, { top: insets.top + space.s }, row === 'row' ? { right: pad } : { left: pad }]}>
            {LANGS.map((l) => {
              const on = lang === l.code;
              return (
                <Pressable key={l.code} onPress={() => setLang(l.code)} style={s.langBtn} hitSlop={4} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={l.label}>
                  {on ? (
                    <LinearGradient colors={['#9B6BFF', '#6D3AF0']} style={s.langOn}>
                      <Txt size="small" bold color={WHITE} style={{ fontSize: 11 }}>{LANG_SHORT[l.code]}</Txt>
                    </LinearGradient>
                  ) : (
                    <Txt size="small" bold color={SOFT} style={{ fontSize: 11 }}>{LANG_SHORT[l.code]}</Txt>
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={{ flex: 1, paddingHorizontal: pad }}>
            {/* Shield, name, motto */}
            <View style={{ alignItems: 'center', marginTop: Math.max(shieldTop, insets.top + 44) }}>
              <ShieldBadge tier="login" size={shield} mode="dark" pulse />
              <Text style={[s.wordmark, { fontSize: Math.min(W * 0.11, 50), lineHeight: Math.round(Math.min(W * 0.11, 50) * 1.3) }]} accessibilityRole="header">
                Safe<Text style={s.wordmarkAccent}>Trip</Text>
              </Text>
              {/* Motto, or what the tapped tile does (same place, so nothing moves) */}
              <Divider style={{ alignSelf: 'stretch', height: 36 }}>
                {feature ? (
                  <Text style={s.featureSub} numberOfLines={2} accessibilityLiveRegion="polite">{L.featureSub[feature]}</Text>
                ) : (
                  // letter spacing would break the joined Arabic letters
                  <Text style={[s.tagline, lang === 'ar' && { letterSpacing: 0 }]} numberOfLines={1} adjustsFontSizeToFit>{L.tagline}</Text>
                )}
              </Divider>
            </View>

            <View style={s.gap} />

            {/* What SafeTrip does */}
            {isLogin && (
              <>
                <View>
                  <View style={[s.features, { flexDirection: row }]}>
                    {FEATURES.map((f) => {
                      const on = feature === f.key;
                      return (
                        <Pressable
                          key={f.key}
                          onPress={() => tapFeature(f.key)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                          accessibilityHint={f.key === 'firstaid' ? undefined : L.featureSub[f.key]}
                          style={({ pressed }) => [s.feature, on && s.featureOn, pressed && { transform: [{ scale: 0.96 }] }]}
                        >
                          <MaterialCommunityIcons name={f.icon} size={22} color={on ? WHITE : '#D9CCFF'} />
                          <Txt size="small" bold color={WHITE} center numberOfLines={2} style={{ fontSize: 10.5, lineHeight: 13 }}>{L.features[f.key]}</Txt>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <View style={s.gap} />
              </>
            )}

            {/* Form */}
            <View style={{ gap: space.s + 2 }}>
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
              {!isLogin && <Txt size="small" color={FAINT} style={{ paddingHorizontal: space.l, fontSize: 11 }}>{t.errors.mot_de_passe_court}</Txt>}
              {error ? (
                <View style={[s.error, { flexDirection: row }]}>
                  <Icon name="alert-triangle" size={15} color="#FFD1DA" />
                  <Txt size="small" color={WHITE} style={{ flex: 1 }}>{error}</Txt>
                </View>
              ) : null}

              <Pressable
                onPress={submit}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSubmit, busy }}
                style={({ pressed }) => [{ marginTop: space.xs }, !canSubmit && { opacity: 0.55 }, pressed && canSubmit && { transform: [{ scale: 0.98 }] }]}
              >
                <LinearGradient colors={['#A274FF', '#6D3AF0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.submitFill, { flexDirection: row }]}>
                  <Icon name={isLogin ? 'log-in' : 'user-plus'} size={19} color={WHITE} directional />
                  <Txt bold color={WHITE} style={{ fontSize: 16 }}>{busy ? '…' : isLogin ? t.login : t.createAccount}</Txt>
                </LinearGradient>
              </Pressable>

              <Pressable onPress={switchMode} hitSlop={8} accessibilityRole="button" style={{ marginTop: 2 }}>
                <Txt size="small" color={SOFT} center style={{ fontSize: 12 }}>
                  {isLogin ? t.noAccount : t.haveAccount}{' '}
                  <Txt size="small" bold color={LILAC} style={{ fontSize: 12 }}>{isLogin ? L.registerCta : L.loginCta}</Txt>
                </Txt>
              </Pressable>
            </View>

            {/* the remaining height goes here, so the emergency button sits at the bottom */}
            <View style={s.gapLast} />

            <EmergencyButton label={t.emergencyNoLogin} onPress={() => router.push('/urgence')} />

            {/* Test accounts (one tap fills the fields) */}
            {isLogin && (
              <View style={[s.tests, { flexDirection: row }]}>
                <Txt size="small" color={FAINT} style={{ fontSize: 11 }}>{t.testScenarios}</Txt>
                {TEST_ACCOUNTS.map((k) => (
                  <Pressable
                    key={k}
                    onPress={() => { setEmail(`${k}@safetrip.test`); setPassword('SafeTrip2026'); setError(null); }}
                    style={({ pressed }) => [s.testChip, pressed && { backgroundColor: 'rgba(183,148,255,0.15)' }]}
                    accessibilityRole="button"
                    hitSlop={4}
                  >
                    <Txt size="small" bold color={WHITE} style={{ fontSize: 11 }}>{k.charAt(0).toUpperCase() + k.slice(1)}</Txt>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  gap: { flexGrow: 1, minHeight: space.s + 2, maxHeight: 52 },
  gapLast: { flexGrow: 1, minHeight: space.m },
  langGroup: {
    position: 'absolute', zIndex: 2, flexDirection: 'row', alignItems: 'center', padding: 3, gap: 2,
    borderRadius: radius.pill, backgroundColor: 'rgba(20,12,52,0.6)', borderWidth: 1, borderColor: 'rgba(183,148,255,0.22)',
  },
  langBtn: { minWidth: 38, height: 30, alignItems: 'center', justifyContent: 'center' },
  langOn: { minWidth: 38, height: 30, paddingHorizontal: space.m, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  wordmark: {
    fontFamily: 'Poppins_700Bold_Italic', color: WHITE, letterSpacing: -1, includeFontPadding: false,
    textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8,
  },
  wordmarkAccent: { color: LILAC, textShadowColor: 'rgba(155,92,255,0.75)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 18 },
  tagline: { flexShrink: 1, fontFamily: font.regular, fontSize: 13, color: SOFT, letterSpacing: 1.3 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: LINE },
  features: { gap: space.s },
  feature: {
    flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 3,
    borderRadius: radius.m, backgroundColor: GLASS, borderWidth: 1, borderColor: 'rgba(183,148,255,0.25)',
  },
  featureOn: { backgroundColor: 'rgba(109,58,240,0.6)', borderColor: LILAC },
  featureSub: { flexShrink: 1, fontFamily: font.regular, fontSize: 12, lineHeight: 16, color: WHITE, textAlign: 'center' },
  field: {
    alignItems: 'center', height: FIELD_H, borderRadius: FIELD_H / 2, backgroundColor: GLASS,
    borderWidth: 1, borderColor: 'rgba(183,148,255,0.3)',
  },
  fieldFocused: { borderColor: LILAC, backgroundColor: 'rgba(48,26,110,0.75)' },
  fieldIcon: { width: 50, alignItems: 'center', justifyContent: 'center' },
  fieldDivider: { width: 1, height: 22, backgroundColor: 'rgba(183,148,255,0.35)' },
  fieldInput: { flex: 1, color: WHITE, fontSize: 14, fontFamily: font.regular, paddingHorizontal: space.m, height: '100%' },
  eye: { width: 48, height: '100%', alignItems: 'center', justifyContent: 'center' },
  error: { alignItems: 'center', gap: space.s, paddingVertical: space.s, paddingHorizontal: space.m, borderRadius: radius.m, backgroundColor: 'rgba(255,84,112,0.22)' },
  submitFill: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', gap: space.s + 2 },
  emergencyWrap: { alignSelf: 'center', width: '74%', marginVertical: 6 },
  emergencyHalo: { ...StyleSheet.absoluteFillObject, borderRadius: 24, backgroundColor: '#FF3B5C' },
  emergencyFill: { flexDirection: 'row', height: 46, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: space.s + 2, paddingHorizontal: space.l },
  emergencyIcon: { width: 22, height: 22, borderRadius: 7, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  tests: { alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6, marginTop: space.m },
  testChip: {
    height: 30, paddingHorizontal: space.m, borderRadius: radius.pill, justifyContent: 'center',
    borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(183,148,255,0.5)',
  },
});
