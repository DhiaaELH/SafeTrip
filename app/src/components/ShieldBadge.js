// The account's protection shield (wooden / steel / sun), or the login shield,
// in the version made for the current theme.
import { Image } from 'react-native';
import { useTheme } from '../lib/theme';

const SHIELDS = {
  basic: { light: require('../../assets/images/shields/basic-light.png'), dark: require('../../assets/images/shields/basic-dark.png') },
  better: { light: require('../../assets/images/shields/better-light.png'), dark: require('../../assets/images/shields/better-dark.png') },
  max: { light: require('../../assets/images/shields/max-light.png'), dark: require('../../assets/images/shields/max-dark.png') },
  login: { light: require('../../assets/images/shields/login-light.png'), dark: require('../../assets/images/shields/login-dark.png') },
};

export default function ShieldBadge({ tier = 'basic', size = 44, mode, style }) {
  const { isDark } = useTheme();
  const m = mode || (isDark ? 'dark' : 'light');
  return <Image source={SHIELDS[tier][m]} style={[{ width: size, height: size }, style]} resizeMode="contain" accessibilityIgnoresInvertColors />;
}
