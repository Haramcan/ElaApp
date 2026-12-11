import { Image } from 'expo-image';
import React from 'react';
import { Image as RNImage, StyleSheet, View } from 'react-native';

import { photoUri } from '../lib/storage';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { BgPage } from '../lib/types';

/** veil over the photo – the stronger, the more of the photo shows through */
const VEIL: Record<1 | 2 | 3, number> = { 1: 0.86, 2: 0.7, 3: 0.48 };
const BLUR: Record<1 | 2 | 3, number> = { 1: 14, 2: 6, 3: 0 };

export function useBackground(page: BgPage) {
  const { data } = useStore();
  const bgs = data.settings.backgrounds;
  return bgs?.[page] ?? (page !== 'all' ? bgs?.all : undefined);
}

/** fixed, softly veiled background photo for a page (renders nothing if none is set) */
export function PageBackground({ page }: { page: BgPage }) {
  const bg = useBackground(page);
  const { colors } = useTheme();
  if (!bg) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={{ uri: photoUri(bg.photo) }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={BLUR[bg.strength]} transition={300} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, opacity: VEIL[bg.strength] }]} />
    </View>
  );
}

/** a fine paper grain under everything – makes the flat background feel like a real album page */
export function PaperTexture() {
  const { isDark } = useTheme();
  return <RNImage pointerEvents="none" source={isDark ? require('../../assets/paper-dark.png') : require('../../assets/paper-light.png')} resizeMode="repeat" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: 1 }]} />;
}
