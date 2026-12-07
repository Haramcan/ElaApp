import { useColorScheme } from 'react-native';

import { useStore } from './store';

export const ACCENTS: { key: string; label: string; light: string; dark: string }[] = [
  { key: 'rose', label: 'Rosé', light: '#E0456B', dark: '#FF6A8C' },
  { key: 'rot', label: 'Rot', light: '#D7263D', dark: '#FF5A6B' },
  { key: 'lila', label: 'Lila', light: '#8B5CF6', dark: '#A78BFA' },
  { key: 'blau', label: 'Blau', light: '#2F6FEB', dark: '#6EA0FF' },
  { key: 'tuerkis', label: 'Türkis', light: '#0E9F9A', dark: '#2DD4BF' },
  { key: 'gruen', label: 'Grün', light: '#2F9E44', dark: '#5BD07A' },
  { key: 'orange', label: 'Orange', light: '#EA6A12', dark: '#FF9147' },
  { key: 'gold', label: 'Gold', light: '#B7871A', dark: '#E8B84A' },
];

const lightBase = {
  bg: '#FBF7F4',
  card: '#FFFFFF',
  cardAlt: '#F3ECE8',
  text: '#2A1C20',
  muted: '#8B777C',
  border: '#EADFD9',
  onPrimary: '#FFFFFF',
  danger: '#C92A3E',
  overlay: 'rgba(20,10,14,0.55)',
};

const darkBase: typeof lightBase = {
  bg: '#121012',
  card: '#1D191C',
  cardAlt: '#29232A',
  text: '#F7EFF1',
  muted: '#A8999E',
  border: '#332B31',
  onPrimary: '#FFFFFF',
  danger: '#FF6B7A',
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

export function buildColors(isDark: boolean, accentKey?: string): Colors {
  const accent = ACCENTS.find((a) => a.key === accentKey) ?? ACCENTS[0];
  const base = isDark ? darkBase : lightBase;
  const primary = isDark ? accent.dark : accent.light;
  return { ...base, primary, primarySoft: mix(primary, base.bg, isDark ? 0.22 : 0.14) };
}

export function useTheme() {
  const system = useColorScheme();
  const { data } = useStore();
  const mode = data.settings.mode ?? 'system';
  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  return { colors: buildColors(isDark, data.settings.accent), isDark };
}

export const radius = { sm: 10, md: 16, lg: 22, xl: 28 };
