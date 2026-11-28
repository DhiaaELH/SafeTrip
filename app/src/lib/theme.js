// Design system.
// Colors carry meaning: blue = tracking / main actions, green = safe,
// orange = warning, red = emergency. 60/30/10: neutral base, text, blue accent.
// Sharp corners everywhere (map pins are the only circles).
//
// Light / dark mode: the choice is read once when the app starts (synchronously),
// and changing it restarts the app so every screen picks up the new colors.
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { reloadAppAsync } from 'expo';

const DARK = {
  bg: '#0B0F17',
  surface: '#131A26',
  surface2: '#1A2232',
  line: '#232D3F',
  text: '#F2F5FA',
  textBody: 'rgba(242,245,250,0.80)',
  textMuted: 'rgba(242,245,250,0.64)',
  textFaint: 'rgba(242,245,250,0.40)',
  overlay: 'rgba(11,15,23,0.92)',
  blue: '#3B82F6',
  blueSoft: 'rgba(59,130,246,0.12)',
  green: '#22C55E',
  greenSoft: 'rgba(34,197,94,0.12)',
  orange: '#F59E0B',
  orangeSoft: 'rgba(245,158,11,0.14)',
  red: '#EF4444',
  redSoft: 'rgba(239,68,68,0.14)',
  redDeep: '#2A1215',
  white: '#FFFFFF',
  onAccent: '#FFFFFF',
};

const LIGHT = {
  bg: '#F4F6F9',
  surface: '#FFFFFF',
  surface2: '#EDF0F5',
  line: '#DCE2EA',
  text: '#0B0F17',
  textBody: 'rgba(11,15,23,0.80)',
  textMuted: 'rgba(11,15,23,0.62)',
  textFaint: 'rgba(11,15,23,0.42)',
  overlay: 'rgba(255,255,255,0.94)',
  blue: '#2563EB',
  blueSoft: 'rgba(37,99,235,0.10)',
  green: '#16A34A',
  greenSoft: 'rgba(22,163,74,0.10)',
  orange: '#D97706',
  orangeSoft: 'rgba(217,119,6,0.12)',
  red: '#DC2626',
  redSoft: 'rgba(220,38,38,0.10)',
  redDeep: '#FDECEC',
  white: '#FFFFFF',
  onAccent: '#FFFFFF',
};

let saved = null;
try {
  saved = SecureStore.getItem('theme'); // 'dark' | 'light' | 'system'
} catch {
  saved = null;
}
export const themePref = saved || 'dark';
export const isDark = themePref === 'system' ? Appearance.getColorScheme() !== 'light' : themePref !== 'light';
export const colors = isDark ? DARK : LIGHT;

export async function setThemePref(pref) {
  await SecureStore.setItemAsync('theme', pref);
  await reloadAppAsync('theme changed');
}

// 8-point grid.
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, xxxl: 48 };

// Max 4 sizes, 2 weights.
export const type = {
  hero: 32,
  title: 20,
  body: 16,
  small: 13,
  regular: '400',
  bold: '700',
};

export const TAP = 48; // minimum tap target (>= 44pt)

export const safetyColor = (safety) =>
  safety === 'ALERTE' ? colors.red : safety === 'VERIFICATION' ? colors.orange : colors.green;
