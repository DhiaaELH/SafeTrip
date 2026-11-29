// Login / sign-up.
// The background picture is drawn at full screen width from the top, and every element is
// placed in "screen widths" too, so the picture and the page always line up.
// Four scenes of the picture can be tapped (traveller, car, sketchy alley, accident): a small
// bubble explains the matching SafeTrip feature. Their positions are in HOTSPOTS below, in
// picture coordinates (pixels ÷ picture width), so a new picture only needs new numbers.
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { Icon, Txt } from '../components/ui';
import ShieldBadge from '../components/ShieldBadge';
import { useAuth } from '../lib/auth';
import { LANGS, useI18n } from '../lib/i18n';
import { font, radius, space } from '../lib/theme';

const BACKGROUND = require('../../assets/images/login-background.jpg');
const BG_RATIO = 1473 / 720; // picture height / width
const PAGE = '#240D40'; // color the picture fades into at the bottom

// Layout, in screen widths (W) from the top of the picture, fitted around its scenes:
//   traveller  left,  0.32–0.62      car    right, 0.75–0.85
//   accident   left,  1.31–1.47      alley  right, 1.15 → (lamp and fire escape above 1.47)
const SHIELD_CY = 0.45; // shield between the traveller and the car
const SHIELD = 0.5;
const WORD_TOP = 0.87; // "SafeTrip" just under the car
const FORM_TOP = 1.44; // fields just under the accident (their empty top edge may overlap its wheels)
const FORM_TOP_SIGNUP = 1.13; // sign-up has more fields: starts right under the motto

// Tappable scenes, in picture coordinates (x, y, w, h and the ripple point, all ÷ picture width).
const HOTSPOTS = [
  { key: 'traveler', x: 0.02, y: 0.28, w: 0.32, h: 0.36, dot: [0.17, 0.4] },
  { key: 'car', x: 0.56, y: 0.7, w: 0.4, h: 0.17, dot: [0.74, 0.79] },
  { key: 'accident', x: 0.02, y: 1.27, w: 0.54, h: 0.17, dot: [0.33, 1.37] },
  { key: 'alley', x: 0.58, y: 1.13, w: 0.42, h: 0.31, dot: [0.8, 1.38] },
];

// Mock accounts created on the server for testing (password for all: SafeTrip2026).
const TEST_ACCOUNTS = ['amira', 'sana', 'yassine'];
const LANG_SHORT = { fr: 'FR', ar: 'ع', en: 'EN' };

// Always on the dark picture: light text in both themes.
const WHITE = '#FFFFFF';
const SOFT = 'rgba(255,255,255,0.78)';
const FAINT = 'rgba(255,255,255,0.5)';
const LILAC = '#B794FF';
const LINE = 'rgba(183,148,255,0.35)';

const usePulse = (duration, easing = Easing.out(Easing.quad)) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      loop = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing, useNativeDriver: true }));
      loop.start();
    });
    return () => { cancelled = true; loop?.stop(); };
  }, [v, duration, easing]);
  return v;
};

// Underlined field (icon + text on a line), like the earlier login page.
function Field({ icon, secure, labels, ...props }) {
  const { row, align } = useI18n();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View style={[s.field, { flexDirection: row }, focused && s.fieldFocused]}>
      <Icon name={icon} size={20} color={focused ? WHITE : SOFT} />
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
    <View style={[{ flexDirection: row, alignItems: 'center', gap: space.m }, style]} pointerEvents="box-none">
      <View style={s.rule} />
      {children}
      <View style={s.rule} />
    </View>
  );
}

// Red emergency button: the button breathes and a red halo spreads from its edges.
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

// A soft violet glow that slowly grows and fades: "you can tap here".
// (A radial gradient gives the blurred edge; React Native has no blur for plain views.)
const RIPPLE = 46;
function HintDot({ name, x, y, pulse, active }) {
  const color = active ? WHITE : LILAC;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', width: RIPPLE, height: RIPPLE, left: x - RIPPLE / 2, top: y - RIPPLE / 2,
        opacity: pulse.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.55, 0] }),
        transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.3] }) }],
      }}
    >
      <Svg width={RIPPLE} height={RIPPLE}>
        <Defs>
          <RadialGradient id={`ripple-${name}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.55} />
            <Stop offset="0.55" stopColor={color} stopOpacity={0.25} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={RIPPLE / 2} cy={RIPPLE / 2} r={RIPPLE / 2} fill={`url(#ripple-${name})`} />
      </Svg>
    </Animated.View>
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
  const [spot, setSpot] = useState(null); // tapped scene
  const [pageH, setPageH] = useState(0); // biggest screen height seen (keyboard doesn't shrink the page)
  const [formH, setFormH] = useState(0);
  const [bubbleH, setBubbleH] = useState(100);
  const [testsOpen, setTestsOpen] = useState(false);
  const tipTimer = useRef(null);
  const pulse = usePulse(3200, Easing.inOut(Easing.sin)); // slow, gentle
  const isLogin = mode === 'login';
  const canSubmit = email && password && (isLogin || name) && !busy;

  const shield = W * SHIELD;
  const shieldTop = Math.max(W * SHIELD_CY - shield * 0.47, insets.top + 44);
  const wordTop = Math.max(W * WORD_TOP, shieldTop + shield * 0.9);
  const formTop = W * (isLogin ? FORM_TOP : FORM_TOP_SIGNUP);
  const pad = Math.max(space.l + 4, W * 0.06);
  const wordSize = Math.min(W * 0.15, 68);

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

  const tapSpot = (key) => {
    clearTimeout(tipTimer.current);
    if (spot === key) return setSpot(null);
    setSpot(key);
    tipTimer.current = setTimeout(() => setSpot(null), 6000);
  };

  const switchMode = () => {
    setMode(isLogin ? 'register' : 'login');
    setError(null);
    setSpot(null);
  };

  // Bubble next to the tapped scene: below it in the top half, above it lower down.
  const active = HOTSPOTS.find((h) => h.key === spot);
  const bubbleW = Math.min(W * 0.5, 220);
  const bubble = active && {
    left: Math.min(Math.max(active.dot[0] * W - bubbleW / 2, pad), W - pad - bubbleW),
    top: active.dot[1] < 1 ? active.dot[1] * W + 20 : active.dot[1] * W - 20 - bubbleH,
  };

  return (
    <View style={{ flex: 1, backgroundColor: PAGE }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          onLayout={(e) => { const h = e.nativeEvent.layout.height; if (h > pageH) setPageH(h); }}
          contentContainerStyle={{ minHeight: Math.max(pageH, formTop + formH + insets.bottom + 6) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          {/* Picture, a darker band under the form, and the tappable scenes */}
          <Image source={BACKGROUND} style={{ position: 'absolute', top: 0, left: 0, width: W, height: W * BG_RATIO }} />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(36,13,64,0)', 'rgba(36,13,64,0.55)', 'rgba(36,13,64,0.75)']}
            locations={[0, 0.3, 1]}
            style={{ position: 'absolute', top: formTop + W * 0.04, left: 0, width: W, height: W * BG_RATIO - formTop - W * 0.04 }}
          />
          {HOTSPOTS.map((h) => (
            <Pressable
              key={h.key}
              onPress={() => tapSpot(h.key)}
              accessibilityRole="button"
              accessibilityLabel={L.spots[h.key].title}
              accessibilityHint={L.spots[h.key].text}
              style={{ position: 'absolute', left: h.x * W, top: h.y * W, width: h.w * W, height: h.h * W }}
            />
          ))}
          {/* (no ripple under the form: a scene hidden there can't be tapped anyway) */}
          {HOTSPOTS.filter((h) => h.dot[1] * W < formTop + 12).map((h) => <HintDot key={h.key} name={h.key} x={h.dot[0] * W} y={h.dot[1] * W} pulse={pulse} active={spot === h.key} />)}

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

          {/* Shield between the traveller and the car (taps around it reach the scenes) */}
          <View pointerEvents="none" style={{ position: 'absolute', top: shieldTop, left: (W - shield) / 2 }}>
            <ShieldBadge tier="login" size={shield} mode="dark" pulse />
          </View>

          {/* Name and motto, under the car */}
          <View pointerEvents="box-none" style={{ position: 'absolute', top: wordTop, left: pad, right: pad, alignItems: 'center' }}>
            <View pointerEvents="none">
              <Text style={[s.wordmark, { fontSize: wordSize, lineHeight: Math.round(wordSize * 1.25) }]} accessibilityRole="header">
                Safe<Text style={s.wordmarkAccent}>Trip</Text>
              </Text>
            </View>
            <Divider style={{ alignSelf: 'stretch' }}>
              {/* letter spacing would break the joined Arabic letters */}
              <Text style={[s.tagline, lang === 'ar' && { letterSpacing: 0 }]} numberOfLines={1} adjustsFontSizeToFit>{L.tagline}</Text>
            </Divider>
          </View>

          {/* Test accounts: a small menu at the top (one tap fills the fields) */}
          {isLogin && (
            <View style={[s.testsWrap, { top: insets.top + space.s }, row === 'row' ? { left: pad, alignItems: 'flex-start' } : { right: pad, alignItems: 'flex-end' }]}>
              <Pressable onPress={() => setTestsOpen(!testsOpen)} style={[s.testsBtn, { flexDirection: row }]} accessibilityRole="button" accessibilityState={{ expanded: testsOpen }} hitSlop={6}>
                <Icon name="users" size={13} color={SOFT} />
                <Txt size="small" bold color={SOFT} style={{ fontSize: 11 }}>{t.testScenarios}</Txt>
                <Icon name={testsOpen ? 'chevron-up' : 'chevron-down'} size={13} color={SOFT} />
              </Pressable>
              {testsOpen && (
                <View style={s.testsMenu}>
                  {TEST_ACCOUNTS.map((k) => (
                    <Pressable
                      key={k}
                      onPress={() => { setEmail(`${k}@safetrip.test`); setPassword('SafeTrip2026'); setError(null); setTestsOpen(false); }}
                      style={({ pressed }) => [s.testItem, { flexDirection: row }, pressed && { backgroundColor: 'rgba(183,148,255,0.18)' }]}
                      accessibilityRole="button"
                    >
                      <Icon name="user" size={14} color={LILAC} />
                      <Txt size="small" bold color={WHITE} style={{ fontSize: 12 }}>{k.charAt(0).toUpperCase() + k.slice(1)}</Txt>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Form + actions, placed at a fixed height of the picture */}
          <View
            pointerEvents="box-none"
            onLayout={(e) => setFormH(e.nativeEvent.layout.height)}
            style={{ position: 'absolute', top: formTop, left: pad, right: pad }}
          >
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
            {!isLogin && <Txt size="small" color={FAINT} style={{ marginTop: space.s, fontSize: 11 }}>{t.errors.mot_de_passe_court}</Txt>}
            {error ? (
              <View style={[s.error, { flexDirection: row }]}>
                <Icon name="alert-triangle" size={15} color="#FFD1DA" />
                <Txt size="small" color={WHITE} style={{ flex: 1 }}>{error}</Txt>
              </View>
            ) : null}

            {/* Main button: rounded rectangle, like the earlier login page */}
            <Pressable
              onPress={submit}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit, busy }}
              style={({ pressed }) => [{ marginTop: space.m }, !canSubmit && { opacity: 0.55 }, pressed && canSubmit && { transform: [{ scale: 0.98 }] }]}
            >
              <LinearGradient colors={['#A274FF', '#6D3AF0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.submitFill, { flexDirection: row }]}>
                <Icon name={isLogin ? 'log-in' : 'user-plus'} size={19} color={WHITE} directional />
                <Txt bold color={WHITE} style={{ fontSize: 16 }}>{busy ? '…' : isLogin ? t.login : t.createAccount}</Txt>
              </LinearGradient>
            </Pressable>

            <Pressable onPress={switchMode} hitSlop={8} accessibilityRole="button" style={{ marginTop: space.s + 2, alignSelf: 'center' }}>
              <Txt size="small" color={SOFT} center style={{ fontSize: 12 }}>
                {isLogin ? t.noAccount : t.haveAccount}{' '}
                <Txt size="small" bold color={LILAC} style={{ fontSize: 12 }}>{isLogin ? L.registerCta : L.loginCta}</Txt>
              </Txt>
            </Pressable>

            <EmergencyButton label={t.emergencyNoLogin} onPress={() => router.push('/urgence')} />
          </View>

          {/* What the tapped scene means. A tap anywhere outside the bubble closes it. */}
          {active && (
            <Pressable
              onPress={() => { clearTimeout(tipTimer.current); setSpot(null); }}
              style={[StyleSheet.absoluteFill, { zIndex: 4 }]}
              accessibilityLabel={t.cancel}
            />
          )}
          {active && (
            <View style={[s.bubble, { width: bubbleW }, bubble]} onLayout={(e) => setBubbleH(e.nativeEvent.layout.height)} accessibilityLiveRegion="polite">
              <Txt bold color={WHITE} style={{ fontSize: 12, lineHeight: 16 }}>{L.spots[active.key].title}</Txt>
              <Txt size="small" color={SOFT} style={{ fontSize: 11, lineHeight: 15 }}>{L.spots[active.key].text}</Txt>
              {active.key === 'accident' && (
                <Pressable onPress={() => router.push('/urgence/guide')} hitSlop={8} accessibilityRole="button" style={[s.bubbleLink, { flexDirection: row }]}>
                  <Txt size="small" bold color={LILAC} style={{ fontSize: 11 }}>{L.openGuide}</Txt>
                  <Icon name="arrow-right" size={12} color={LILAC} directional />
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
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
  testsWrap: { position: 'absolute', zIndex: 6 },
  testsBtn: {
    alignItems: 'center', gap: 6, height: 30, paddingHorizontal: space.m, borderRadius: radius.pill,
    backgroundColor: 'rgba(20,12,52,0.6)', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(183,148,255,0.5)',
  },
  testsMenu: {
    marginTop: 6, paddingVertical: 4, borderRadius: radius.m, minWidth: 150,
    backgroundColor: 'rgba(22,10,50,0.96)', borderWidth: 1, borderColor: 'rgba(183,148,255,0.45)',
  },
  testItem: { alignItems: 'center', gap: space.s, height: 40, paddingHorizontal: space.m, borderRadius: radius.s },
  bubble: {
    position: 'absolute', zIndex: 5, gap: 2, paddingVertical: space.s, paddingHorizontal: space.m, borderRadius: radius.s + 2,
    backgroundColor: 'rgba(22,10,50,0.95)', borderWidth: 1, borderColor: 'rgba(183,148,255,0.5)',
  },
  bubbleLink: { alignItems: 'center', gap: 4, marginTop: 2 },
  field: { alignItems: 'center', gap: space.m, height: 46, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.28)' },
  fieldFocused: { borderBottomColor: WHITE, borderBottomWidth: 1.5 },
  fieldInput: { flex: 1, color: WHITE, fontSize: 15, fontFamily: font.regular, height: '100%' },
  eye: { width: 40, height: '100%', alignItems: 'center', justifyContent: 'center' },
  error: { alignItems: 'center', gap: space.s, marginTop: space.m, paddingVertical: space.s, paddingHorizontal: space.m, borderRadius: radius.m, backgroundColor: 'rgba(255,84,112,0.22)' },
  submitFill: { height: 50, borderRadius: radius.m, alignItems: 'center', justifyContent: 'center', gap: space.s + 2 },
  emergencyWrap: { alignSelf: 'center', width: '74%', marginTop: space.m + 2, marginBottom: 6 },
  emergencyHalo: { ...StyleSheet.absoluteFillObject, borderRadius: 24, backgroundColor: '#FF3B5C' },
  emergencyFill: { flexDirection: 'row', height: 44, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: space.s + 2, paddingHorizontal: space.l },
  emergencyIcon: { width: 22, height: 22, borderRadius: 7, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' },
});
