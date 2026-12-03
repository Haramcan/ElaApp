import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useTheme } from '../lib/theme';

/** true when the device can draw Apple's real "Liquid Glass" (iOS 26+) */
export function hasLiquidGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

/**
 * Background of the floating tab bar:
 * iOS 26+ → real Liquid Glass, older iOS + web → system blur,
 * Android → calm translucent surface (no costly live blur).
 */
export function GlassBar({ radius }: { radius: number }) {
  const { colors, isDark } = useTheme();
  if (hasLiquidGlass()) {
    return <GlassView style={[StyleSheet.absoluteFill, { borderRadius: radius }]} glassEffectStyle="regular" colorScheme={isDark ? 'dark' : 'light'} />;
  }
  if (Platform.OS === 'android') {
    return <View style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: colors.glassBar }]} />;
  }
  return (
    <BlurView
      intensity={Platform.OS === 'web' ? 80 : 90}
      tint={isDark ? 'systemMaterialDark' : 'systemMaterialLight'}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
    />
  );
}
