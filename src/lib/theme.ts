import { useColorScheme } from 'react-native';

import { useStore } from './store';
import type { AccentColor, FontScale } from './types';

export const lightColors = {
  bg: '#f4f5f2',
  card: '#ffffff',
  cardAlt: '#f0f1ed',
  text: '#0b0b0b',
  textSecondary: '#52514e',
  muted: '#7a7974',
  border: '#e3e3de',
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
  track: '#e8e9e4',
  overlay: 'rgba(0,0,0,0.45)',
  fire: '#eb6834',
};

export type Colors = typeof lightColors;

export const darkColors: Colors = {
  bg: '#0f0f0e',
  card: '#1a1a19',
  cardAlt: '#232322',
  text: '#f0efec',
  textSecondary: '#c3c2b7',
  muted: '#8f8e86',
  border: '#2e2e2c',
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
  track: '#2a2a28',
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
    c.cardAlt = '#171717';
    c.border = '#242424';
    c.track = '#1f1f1f';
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

export const radius = { sm: 8, md: 12, lg: 16, xl: 22 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
