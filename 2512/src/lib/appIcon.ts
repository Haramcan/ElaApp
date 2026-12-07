import * as AltIcons from 'expo-alternate-app-icons';
import { Platform } from 'react-native';

export const APP_ICONS: { id: string; label: string; native: string | null; preview: number }[] = [
  { id: 'default', label: 'Altrosa', native: null, preview: require('../../assets/app-icons/default-preview.png') },
  { id: 'dark', label: 'Nacht', native: 'Dark', preview: require('../../assets/app-icons/dark-preview.png') },
  { id: 'minimal', label: 'Minimal', native: 'Minimal', preview: require('../../assets/app-icons/minimal-preview.png') },
  { id: 'polaroid', label: 'Polaroid', native: 'Polaroid', preview: require('../../assets/app-icons/polaroid-preview.png') },
];

export function appIconsSupported(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    return !!AltIcons.supportsAlternateIcons;
  } catch {
    return false;
  }
}

/** switches the home screen icon; returns false if the device doesn't support it */
export async function applyAppIcon(id: string): Promise<boolean> {
  if (!appIconsSupported()) return false;
  const icon = APP_ICONS.find((x) => x.id === id);
  try {
    await AltIcons.setAlternateAppIcon((icon?.native ?? null) as Parameters<typeof AltIcons.setAlternateAppIcon>[0]);
    return true;
  } catch {
    return false;
  }
}
