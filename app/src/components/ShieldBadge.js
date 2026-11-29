// The account's protection shield (wooden / steel / sun), or the login shield.
// The images are clean cut-outs with no shadow. The app draws the soft glow behind
// and the shadow under each shield, so they follow light/dark mode and blend into the UI.
import { useId } from 'react';
import { Image, View } from 'react-native';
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

export default function ShieldBadge({ tier = 'basic', size = 44, mode, style }) {
  const { isDark } = useTheme();
  const dark = mode ? mode === 'dark' : isDark;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const glow = dark ? GLOW_DARK[tier] || GLOW_DARK.login : GLOW_LIGHT;
  const glowOpacity = dark ? (tier === 'login' ? 0.38 : 0.3) : 0.12;
  const shadow = dark ? '#000000' : '#5B4B9A';
  const shadowOpacity = dark ? 0.55 : 0.35;
  const img = Math.round(size * 0.84);

  return (
    <View style={[{ width: size, height: size }, style]} accessibilityIgnoresInvertColors>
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
      <Image
        source={SHIELDS[tier] || SHIELDS.basic}
        style={{ position: 'absolute', width: img, height: img, left: (size - img) / 2, top: size * 0.05 }}
        resizeMode="contain"
      />
    </View>
  );
}
