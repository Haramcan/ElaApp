import * as Haptics from 'expo-haptics';
import { Alert, Platform } from 'react-native';

import { useStore } from './store';

/** Cross-platform confirm dialog (Alert on native, window.confirm on web) */
export function confirm(title: string, message: string, confirmText = 'OK', destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') {
    const g = globalThis as unknown as { confirm?: (m: string) => boolean };
    return Promise.resolve(g.confirm ? g.confirm(`${title}\n\n${message}`) : true);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Abbrechen', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    const g = globalThis as unknown as { alert?: (m: string) => void };
    g.alert?.(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

const IMPACT = {
  light: [Haptics.ImpactFeedbackStyle.Soft, Haptics.ImpactFeedbackStyle.Light],
  normal: [Haptics.ImpactFeedbackStyle.Light, Haptics.ImpactFeedbackStyle.Medium],
  strong: [Haptics.ImpactFeedbackStyle.Medium, Haptics.ImpactFeedbackStyle.Heavy],
} as const;

export function useHaptics() {
  const { state } = useStore();
  const enabled = state.settings.haptics && Platform.OS !== 'web';
  const [tapStyle, mediumStyle] = IMPACT[state.settings.hapticStrength] ?? IMPACT.normal;
  const strong = state.settings.hapticStrength === 'strong';
  const impact = (style: Haptics.ImpactFeedbackStyle) => {
    if (enabled) void Haptics.impactAsync(style).catch(() => {});
  };
  return {
    tap: () => impact(tapStyle),
    medium: () => impact(mediumStyle),
    success: () => {
      if (!enabled) return;
      if (state.settings.hapticStrength === 'light') return impact(Haptics.ImpactFeedbackStyle.Light);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (strong) setTimeout(() => impact(Haptics.ImpactFeedbackStyle.Heavy), 180);
    },
    warning: () => {
      if (enabled) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    },
  };
}
