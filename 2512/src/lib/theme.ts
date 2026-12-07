import { useColorScheme } from 'react-native';

const light = {
  bg: '#FBF6F2',
  card: '#FFFFFF',
  cardAlt: '#F4ECE7',
  text: '#2A1C20',
  muted: '#8B777C',
  border: '#EADFD9',
  primary: '#E0456B',
  primarySoft: '#FBE3E9',
  onPrimary: '#FFFFFF',
  danger: '#C92A3E',
  overlay: 'rgba(20,10,14,0.55)',
};

const dark: typeof light = {
  bg: '#120E10',
  card: '#1E181B',
  cardAlt: '#2A2226',
  text: '#F7EDEF',
  muted: '#A8969B',
  border: '#33292D',
  primary: '#FF6A8C',
  primarySoft: '#3A1E27',
  onPrimary: '#FFFFFF',
  danger: '#FF6B7A',
  overlay: 'rgba(0,0,0,0.6)',
};

export type Colors = typeof light;

export function useTheme() {
  const isDark = useColorScheme() === 'dark';
  return { colors: isDark ? dark : light, isDark };
}

export const radius = { sm: 10, md: 16, lg: 22, xl: 28 };
