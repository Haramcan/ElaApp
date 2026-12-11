import { useColorScheme } from 'react-native';

import { useStore } from './store';

/** muted, "printed" accent colours – used sparingly (hearts, active states, one main action) */
export const ACCENTS: { key: string; label: string; light: string; dark: string }[] = [
  { key: 'rose', label: 'Altrosa', light: '#B4566A', dark: '#D9939F' },
  { key: 'rot', label: 'Bordeaux', light: '#9B3B45', dark: '#D07C83' },
  { key: 'lila', label: 'Flieder', light: '#7A68A6', dark: '#AE9FD6' },
  { key: 'blau', label: 'Taubenblau', light: '#4F6D96', dark: '#93AED3' },
  { key: 'tuerkis', label: 'Salbei', light: '#5B8A7A', dark: '#97C2B2' },
  { key: 'gruen', label: 'Olive', light: '#6E7F4A', dark: '#AEBE88' },
  { key: 'orange', label: 'Terrakotta', light: '#B5643F', dark: '#E09C7B' },
  { key: 'gold', label: 'Messing', light: '#9C7B3C', dark: '#D4B577' },
];

const lightBase = {
  /** warm paper */
  bg: '#F6F2EC',
  /** slightly lighter surface for grouped content */
  card: '#FFFDFA',
  cardAlt: '#EFE9E1',
  /** ink */
  text: '#1F1B1C',
  muted: '#8C837D',
  faint: '#B8AFA8',
  border: '#E6DED5',
  hairline: 'rgba(31,27,28,0.09)',
  onPrimary: '#FFFFFF',
  danger: '#A9443F',
  overlay: 'rgba(20,16,17,0.5)',
};

const darkBase: typeof lightBase = {
  bg: '#161314',
  card: '#1F1B1C',
  cardAlt: '#29242A',
  text: '#F1EBE4',
  muted: '#9E948D',
  faint: '#6B625D',
  border: '#332D2E',
  hairline: 'rgba(241,235,228,0.09)',
  onPrimary: '#161314',
  danger: '#E08A82',
  overlay: 'rgba(0,0,0,0.6)',
};

/** "Nacht & Gold": deep aubergine instead of neutral dark */
const nightBase: typeof lightBase = {
  bg: '#150E13',
  card: '#21161D',
  cardAlt: '#2D1F28',
  text: '#F3E3C4',
  muted: '#A8958A',
  faint: '#6E5D58',
  border: '#3A2A33',
  hairline: 'rgba(243,227,196,0.10)',
  onPrimary: '#150E13',
  danger: '#E08A82',
  overlay: 'rgba(0,0,0,0.6)',
};

export type Colors = typeof lightBase & { primary: string; primarySoft: string };

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** mixes color a into b by t (0–1) */
export function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  return `#${x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, '0')).join('')}`;
}

export function buildColors(isDark: boolean, accentKey?: string, palette?: string): Colors {
  const accent = ACCENTS.find((a) => a.key === accentKey) ?? ACCENTS[0];
  const base = isDark ? (palette === 'nacht' ? nightBase : darkBase) : lightBase;
  const primary = isDark ? accent.dark : accent.light;
  return { ...base, primary, primarySoft: mix(primary, base.bg, isDark ? 0.16 : 0.1) };
}

export function useTheme() {
  const system = useColorScheme();
  const { data } = useStore();
  const mode = data.settings.mode ?? 'system';
  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  return { colors: buildColors(isDark, data.settings.accent, data.settings.palette), isDark };
}

export const radius = { sm: 10, md: 14, lg: 18, xl: 24 };

/** font families (loaded in the root layout) – never combine with fontWeight */
export const font = {
  serif: 'Fraunces_400Regular',
  serifItalic: 'Fraunces_400Regular_Italic',
  serifMedium: 'Fraunces_500Medium',
  serifSemi: 'Fraunces_600SemiBold',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemi: 'Inter_600SemiBold',
  /** handwriting – for small personal touches only */
  hand: 'Caveat_500Medium',
  handBold: 'Caveat_600SemiBold',
};
