import Ionicons from '@expo/vector-icons/Ionicons';
import * as Updates from 'expo-updates';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, Text } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { restartIntoUpdate } from '../lib/appUpdate';
import { font, useTheme } from '../lib/theme';

const CHECK_EVERY = 30 * 60 * 1000;

/** looks for a new version when the app comes back to the front, and offers a restart once it is downloaded */
export function UpdateBanner() {
  const { isUpdatePending } = Updates.useUpdates();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [hidden, setHidden] = useState(false);
  const lastCheck = useRef(0);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    const check = async () => {
      if (Date.now() - lastCheck.current < CHECK_EVERY) return;
      lastCheck.current = Date.now();
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // offline or server not reachable – try again later
      }
    };
    lastCheck.current = Date.now(); // the launch itself already checks
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    return () => sub.remove();
  }, []);

  if (!isUpdatePending || hidden) return null;
  return (
    <Animated.View entering={FadeInDown.duration(400)} exiting={FadeOutDown} style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 78, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.text, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, elevation: 8 }}>
      <Ionicons name="sparkles-outline" size={18} color={colors.bg} />
      <Text style={{ flex: 1, color: colors.bg, fontFamily: font.sansMedium, fontSize: 14 }}>Neue Version ist da</Text>
      <Pressable onPress={() => void restartIntoUpdate()} hitSlop={8}>
        <Text style={{ color: colors.bg, fontFamily: font.sansSemi, fontSize: 14 }}>Neu starten</Text>
      </Pressable>
      <Pressable onPress={() => setHidden(true)} hitSlop={8} accessibilityLabel="Später">
        <Ionicons name="close" size={18} color={colors.bg} />
      </Pressable>
    </Animated.View>
  );
}
