import * as AltIcons from 'expo-alternate-app-icons';
import { Platform } from 'react-native';

import type { AppIconId } from './types';

export const APP_ICONS: { id: AppIconId; label: string; native: string | null; preview: number }[] = [
  { id: 'default', label: 'Grün', native: null, preview: require('../../assets/app-icons/default-preview.png') },
  { id: 'dark', label: 'Dunkel', native: 'Dark', preview: require('../../assets/app-icons/dark-preview.png') },
  { id: 'colorful', label: 'Bunt', native: 'Colorful', preview: require('../../assets/app-icons/colorful-preview.png') },
  { id: 'minimal', label: 'Minimal', native: 'Minimal', preview: require('../../assets/app-icons/minimal-preview.png') },
];

type IconModule = typeof AltIcons;

function mod(): IconModule | null {
  return Platform.OS === 'web' ? null : AltIcons;
}

export function appIconsSupported(): boolean {
  try {
    return !!mod()?.supportsAlternateIcons;
  } catch {
    return false;
  }
}

/** switches the home screen icon; returns false if the device doesn't support it */
export async function applyAppIcon(id: AppIconId): Promise<boolean> {
  const m = mod();
  if (!m || !m.supportsAlternateIcons) return false;
  const icon = APP_ICONS.find((x) => x.id === id);
  try {
    await m.setAlternateAppIcon((icon?.native ?? null) as Parameters<IconModule['setAlternateAppIcon']>[0]);
    return true;
  } catch {
    return false;
  }
}
