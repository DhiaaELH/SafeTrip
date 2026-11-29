// The account's protection shield (wooden / steel / sun), or the login shield.
// The images are clean cut-outs with no shadow. The app draws the soft glow behind
// and the shadow under each shield, so they follow light/dark mode and blend into the UI.
// `pulse` (login): a black-violet aura that slowly breathes behind the shield.
import { useEffect, useId, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from '../lib/theme';

const SHIELDS = {
  basic: require('../../assets/images/shields/basic.png'),
  better: require('../../assets/images/shields/better.png'),
  max: require('../../assets/images/shields/max.png'),
  login: require('../../assets/images/shields/login.png'),
};

// Dark mode: each shield glows softly in its own color (wood, steel blue, gold, lavender).
const GLOW_DARK = { basic: '#F0A060', better: '#7EA2FF', max: '#FFD166', login: '#B69CFF' };
const GLOW_LIGHT = '#7C3AED'; // light mode: a faint violet halo, like the rest of the UI
// Pulsing aura: almost black at the heart, deep violet towards the edge, then nothing.
const AURA = [
  [0, '#07010F', 0.95],
  [0.55, '#14043A', 0.88],
  [0.78, '#34107A', 0.45],
  [1, '#5B21B6', 0],
];

function Aura({ size, id }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      const ease = Easing.inOut(Easing.sin);
      loop = Animated.loop(Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1700, easing: ease, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1700, easing: ease, useNativeDriver: true }),
      ]));
      loop.start();
    });
    return () => { cancelled = true; loop?.stop(); };
  }, [v]);
  const big = size * 1.35; // a bit wider than the badge so the aura shows around the tall shield
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', width: big, height: big, left: (size - big) / 2, top: (size - big) / 2 - size * 0.03,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.06] }) }],
      }}
    >
      <Svg width={big} height={big}>
        <Defs>
          <RadialGradient id={`a${id}`} cx="50%" cy="50%" r="50%">
            {AURA.map(([o, c, op]) => <Stop key={o} offset={String(o)} stopColor={c} stopOpacity={op} />)}
          </RadialGradient>
        </Defs>
        <Ellipse cx={big / 2} cy={big / 2} rx={big * 0.38} ry={big / 2} fill={`url(#a${id})`} />
      </Svg>
    </Animated.View>
  );
}

export default function ShieldBadge({ tier = 'basic', size = 44, mode, pulse, style }) {
  const { isDark } = useTheme();
  const dark = mode ? mode === 'dark' : isDark;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const glow = dark ? GLOW_DARK[tier] || GLOW_DARK.login : GLOW_LIGHT;
  const glowOpacity = dark ? 0.3 : 0.12;
  const shadow = dark ? '#000000' : '#5B4B9A';
  const shadowOpacity = dark ? 0.55 : 0.35;
  const img = Math.round(size * 0.84);

  return (
    <View style={[{ width: size, height: size }, style]} accessibilityIgnoresInvertColors>
      {pulse ? (
        <Aura size={size} id={id} />
      ) : (
        <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
          <Defs>
            <RadialGradient id={`g${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={glow} stopOpacity={glowOpacity} />
              <Stop offset="0.5" stopColor={glow} stopOpacity={glowOpacity * 0.45} />
              <Stop offset="1" stopColor={glow} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`s${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={shadow} stopOpacity={shadowOpacity} />
              <Stop offset="1" stopColor={shadow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={size / 2} cy={size * 0.47} rx={size / 2} ry={size / 2} fill={`url(#g${id})`} />
          <Ellipse cx={size / 2} cy={size * 0.92} rx={size * 0.3} ry={size * 0.055} fill={`url(#s${id})`} />
        </Svg>
      )}
      <Image
        source={SHIELDS[tier] || SHIELDS.basic}
        style={{ position: 'absolute', width: img, height: img, left: (size - img) / 2, top: size * 0.05 }}
        resizeMode="contain"
      />
    </View>
  );
}
