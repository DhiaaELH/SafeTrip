// Design system — inspired by the reference image: deep indigo surfaces, soft
// rounded cards, vivid gradient accents with a gentle glow, Poppins typography.
//
// Meaning of colors (from the SafeTrip design file): violet = brand / main action,
// blue = tracking, green = safe, orange = warning, red = emergency.
// Corners are rounded; a single sharp corner ("notch") marks the most important
// card on a screen. That is the only place sharp corners appear.
//
// Light / dark mode switches live: `colors` is updated in place and every screen
// re-renders (styles are built with makeStyles so they follow the theme).
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, StyleSheet } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const DARK = {
  bg: '#14131F',
  bgTop: '#1E1A30',
  surface: '#211F32',
  surface2: '#2A2840',
  line: 'rgba(255,255,255,0.07)',
  text: '#F5F4FF',
  textBody: 'rgba(245,244,255,0.80)',
  textMuted: 'rgba(245,244,255,0.58)',
  textFaint: 'rgba(245,244,255,0.36)',
  overlay: 'rgba(20,19,31,0.94)',
  violet: '#9B5CFF',
  violet2: '#6D3AF0',
  blue: '#4D7CFE',
  blue2: '#3461E8',
  pink: '#F0457A',
  green: '#2DD4A3',
  orange: '#FFB547',
  red: '#FF5470',
  white: '#FFFFFF',
  shadow: '#000000',
  blueSoft: 'rgba(77,124,254,0.14)',
  greenSoft: 'rgba(45,212,163,0.14)',
  orangeSoft: 'rgba(255,181,71,0.14)',
  redSoft: 'rgba(255,84,112,0.14)',
  redDeep: '#2B1424',
};

const LIGHT = {
  bg: '#F4F3FA',
  bgTop: '#ECE9FB',
  surface: '#FFFFFF',
  surface2: '#F0EEF8',
  line: 'rgba(23,22,42,0.07)',
  text: '#17162A',
  textBody: 'rgba(23,22,42,0.80)',
  textMuted: 'rgba(23,22,42,0.58)',
  textFaint: 'rgba(23,22,42,0.38)',
  overlay: 'rgba(255,255,255,0.95)',
  violet: '#7C3AED',
  violet2: '#5B21B6',
  blue: '#3D6CF5',
  blue2: '#2550D8',
  pink: '#E23C70',
  green: '#0FB383',
  orange: '#F08C00',
  red: '#EE3E5C',
  white: '#FFFFFF',
  shadow: '#5B4B9A',
  blueSoft: 'rgba(61,108,245,0.10)',
  greenSoft: 'rgba(15,179,131,0.10)',
  orangeSoft: 'rgba(240,140,0,0.12)',
  redSoft: 'rgba(238,62,92,0.10)',
  redDeep: '#FDEEF1',
};

// Soft tints derived from a color (hex + alpha).
export const tint = (hex, alpha = 0.14) =>
  hex + Math.round(alpha * 255).toString(16).padStart(2, '0');

const readPref = () => {
  try {
    return SecureStore.getItem('theme') || 'dark';
  } catch {
    return 'dark';
  }
};
const resolveDark = (pref) => (pref === 'system' ? Appearance.getColorScheme() !== 'light' : pref !== 'light');

// The current palette. It is mutated in place when the theme changes.
const initialPref = readPref();
export const colors = { ...(resolveDark(initialPref) ? DARK : LIGHT) };
let version = 0;

const ThemeContext = createContext({ colors, isDark: true, pref: 'dark', version: 0, setPref: () => {} });

export function ThemeProvider({ children }) {
  const [pref, setPrefState] = useState(initialPref);
  const [systemScheme, setSystemScheme] = useState(Appearance.getColorScheme());
  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => setSystemScheme(colorScheme));
    return () => sub.remove();
  }, []);
  const isDark = pref === 'system' ? systemScheme !== 'light' : pref !== 'light';

  const value = useMemo(() => {
    Object.assign(colors, isDark ? DARK : LIGHT);
    version += 1;
    return {
      colors,
      isDark,
      pref,
      version,
      setPref: (p) => {
        setPrefState(p);
        SecureStore.setItemAsync('theme', p).catch(() => {});
      },
    };
  }, [isDark, pref]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

// Styles that follow the theme: const useStyles = makeStyles((c) => ({ ... }));
export function makeStyles(fn) {
  let builtFor = -1;
  let cache = null;
  return function useStyles() {
    const { version: v } = useTheme();
    if (builtFor !== v) {
      cache = StyleSheet.create(fn(colors));
      builtFor = v;
    }
    return cache;
  };
}

// 8-point grid.
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, xxxl: 48 };

// Rounded by default; `notch` = the one sharp corner of a highlighted card.
export const radius = { s: 10, m: 16, l: 22, xl: 28, pill: 999, notch: 4 };

// Typography: Poppins, max 4 sizes and 2 weights.
export const font = { regular: 'Poppins_400Regular', bold: 'Poppins_600SemiBold' };
export const type = { hero: 30, title: 19, body: 15, small: 12 };

export const TAP = 48; // minimum tap target (>= 44pt)

export const safetyColor = (safety) =>
  safety === 'ALERTE' ? colors.red : safety === 'VERIFICATION' ? colors.orange : colors.green;

// Soft colored glow under gradient elements.
export const glow = (color, strength = 1) => ({
  shadowColor: color,
  shadowOpacity: 0.45 * strength,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 10 * strength,
});
