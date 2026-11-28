// Design system.
// Dark theme (from the SafeTrip design file). Colors carry meaning:
// blue = tracking / main actions, green = safe, orange = warning, red = emergency.
// 60/30/10: dark neutral base, light text, blue accent only for key actions.
// Sharp corners everywhere (no border radius).

export const colors = {
  bg: '#0B0F17',
  surface: '#131A26',
  surface2: '#1A2232',
  line: '#232D3F',
  text: '#F2F5FA',
  textBody: 'rgba(242,245,250,0.80)',
  textMuted: 'rgba(242,245,250,0.64)',
  textFaint: 'rgba(242,245,250,0.40)',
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
};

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
