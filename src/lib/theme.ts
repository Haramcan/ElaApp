import { useColorScheme } from 'react-native';

import { useStore } from './store';
import type { AccentColor, FontScale } from './types';

export const lightColors = {
  bg: '#f2f3f6',
  card: '#ffffff',
  cardAlt: 'rgba(118,118,128,0.10)',
  text: '#0b0b0d',
  textSecondary: '#4f5058',
  muted: '#8a8b93',
  border: 'rgba(60,60,67,0.12)',
  /** translucent "frosted glass" surface for cards */
  glass: 'rgba(255,255,255,0.62)',
  /** bright hairline that makes glass edges catch the light */
  glassBorder: 'rgba(255,255,255,0.9)',
  /** fallback bar colour where no real blur is available (Android) */
  glassBar: 'rgba(250,250,252,0.94)',
  shadow: 'rgba(17,24,39,0.08)',
  primary: '#15803d',
  primarySoft: '#dcfce7',
  onPrimary: '#ffffff',
  danger: '#c62828',
  dangerSoft: '#fde8e8',
  warning: '#b45309',
  warningSoft: '#fef3c7',
  success: '#15803d',
  water: '#2a78d6',
  waterSoft: '#e0edfb',
  protein: '#2a78d6',
  carbs: '#eb6834',
  fat: '#1baf7a',
  track: 'rgba(118,118,128,0.14)',
  overlay: 'rgba(0,0,0,0.45)',
  fire: '#eb6834',
};

export type Colors = typeof lightColors;

export const darkColors: Colors = {
  bg: '#08090b',
  card: '#1c1c1f',
  cardAlt: 'rgba(118,118,128,0.22)',
  text: '#f4f4f6',
  textSecondary: '#b9bac3',
  muted: '#83848d',
  border: 'rgba(255,255,255,0.10)',
  glass: 'rgba(36,37,42,0.55)',
  glassBorder: 'rgba(255,255,255,0.10)',
  glassBar: 'rgba(24,24,28,0.94)',
  shadow: 'rgba(0,0,0,0.35)',
  primary: '#22c55e',
  primarySoft: '#173a24',
  onPrimary: '#06210f',
  danger: '#ef5350',
  dangerSoft: '#3b1717',
  warning: '#f0a020',
  warningSoft: '#3a2a0c',
  success: '#22c55e',
  water: '#3987e5',
  waterSoft: '#16283f',
  protein: '#3987e5',
  carbs: '#d95926',
  fat: '#199e70',
  track: 'rgba(118,118,128,0.26)',
  overlay: 'rgba(0,0,0,0.6)',
  fire: '#d95926',
};

/** accent colours: [light primary, light soft, dark primary, dark soft, text on dark primary] */
export const ACCENTS: Record<AccentColor, { name: string; light: string; lightSoft: string; dark: string; darkSoft: string; onDark: string }> = {
  green: { name: 'Grün', light: '#15803d', lightSoft: '#dcfce7', dark: '#22c55e', darkSoft: '#173a24', onDark: '#06210f' },
  blue: { name: 'Blau', light: '#1d4ed8', lightSoft: '#dbeafe', dark: '#60a5fa', darkSoft: '#172a46', onDark: '#04121f' },
  purple: { name: 'Lila', light: '#7c3aed', lightSoft: '#ede9fe', dark: '#a78bfa', darkSoft: '#2a1f47', onDark: '#140a2e' },
  pink: { name: 'Pink', light: '#db2777', lightSoft: '#fce7f3', dark: '#f472b6', darkSoft: '#3f1a2e', onDark: '#2a0716' },
  orange: { name: 'Orange', light: '#c2410c', lightSoft: '#ffedd5', dark: '#fb923c', darkSoft: '#3d2210', onDark: '#2a1203' },
  red: { name: 'Rot', light: '#b91c1c', lightSoft: '#fee2e2', dark: '#f87171', darkSoft: '#3b1515', onDark: '#2a0606' },
  teal: { name: 'Türkis', light: '#0f766e', lightSoft: '#ccfbf1', dark: '#2dd4bf', darkSoft: '#11302d', onDark: '#04201d' },
};

export const FONT_SCALES: Record<FontScale, number> = { small: 0.9, normal: 1, large: 1.12, xlarge: 1.25 };

export function buildColors(isDark: boolean, accent: AccentColor = 'green', amoled = false): Colors {
  const base = isDark ? darkColors : lightColors;
  const a = ACCENTS[accent] ?? ACCENTS.green;
  const c: Colors = {
    ...base,
    primary: isDark ? a.dark : a.light,
    primarySoft: isDark ? a.darkSoft : a.lightSoft,
    onPrimary: isDark ? a.onDark : '#ffffff',
  };
  if (isDark && amoled) {
    c.bg = '#000000';
    c.card = '#0c0c0c';
    c.glass = 'rgba(22,22,24,0.6)';
    c.glassBar = 'rgba(10,10,10,0.94)';
  }
  return c;
}

export function useTheme() {
  const scheme = useColorScheme();
  const { state } = useStore();
  const s = state.settings;
  const isDark = s.theme === 'dark' || (s.theme === 'system' && scheme === 'dark');
  return {
    colors: buildColors(isDark, s.accent, s.amoled),
    isDark,
    /** font size multiplier */
    scale: FONT_SCALES[s.fontScale] ?? 1,
    compact: !!s.compact,
  };
}

export const radius = { sm: 10, md: 14, lg: 22, xl: 28 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
