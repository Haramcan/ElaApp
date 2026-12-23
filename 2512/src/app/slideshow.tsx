import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatLong } from '../lib/date';
import { useScreenOn } from '../lib/keepAwake';
import { memoriesIn, photosOf, scopeFromParams } from '../lib/selection';
import { photoUri } from '../lib/storage';
import { useStore } from '../lib/store';
import { font } from '../lib/theme';

const SHOW_MS = 5000;

function Slide({ uri, width, height, flip }: { uri: string; width: number; height: number; flip: boolean }) {
  const o = useSharedValue(0);
  const s = useSharedValue(1);
  useEffect(() => {
    o.set(withTiming(1, { duration: 1200 }));
    s.set(withTiming(1.09, { duration: SHOW_MS + 1500, easing: Easing.linear }));
  }, [o, s]);
  const style = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ scale: s.get() }, { translateX: (flip ? -1 : 1) * (s.get() - 1) * 120 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', width, height }, style]}>
      <Image source={{ uri }} style={{ width, height }} contentFit="cover" />
    </Animated.View>
  );
}

/** calm full-screen slideshow with slow zoom and crossfade */
export default function Slideshow() {
  const params = useLocalSearchParams<{ id?: string; m?: string; y?: string; fav?: string }>();
  const { data } = useStore();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const items = useMemo(() => photosOf(memoriesIn(data, scopeFromParams(params))), [data, params]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useScreenOn(!paused, 'diashow');

  useEffect(() => {
    if (paused || items.length < 2) return;
    const t = setTimeout(() => setI((x) => (x + 1) % items.length), SHOW_MS);
    return () => clearTimeout(t);
  }, [i, paused, items.length]);

  if (!items.length) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 20 }}>Noch keine Fotos für eine Diashow</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontFamily: font.sans }}>Zurück</Text>
        </Pressable>
      </View>
    );
  }

  const cur = items[i % items.length];
  const prev = items[(i - 1 + items.length) % items.length];

  return (
    <Pressable onPress={() => setPaused(!paused)} style={{ flex: 1, backgroundColor: '#000' }}>
      {items.length > 1 ? <Image source={{ uri: photoUri(prev.p) }} style={{ position: 'absolute', width, height, transform: [{ scale: 1.09 }] }} contentFit="cover" /> : null}
      <Slide key={`${cur.p}-${i}`} uri={photoUri(cur.p)} width={width} height={height} flip={i % 2 === 1} />
      <LinearGradient pointerEvents="none" colors={['transparent', 'rgba(0,0,0,0.6)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, paddingBottom: insets.bottom + 34, paddingTop: 90 }}>
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontFamily: font.sansMedium, fontSize: 11.5, letterSpacing: 1.5 }}>{formatLong(cur.m.date).toUpperCase()}</Text>
        <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 28, lineHeight: 34, marginTop: 4 }}>{cur.m.title}</Text>
      </LinearGradient>
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.45)', 'transparent']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 90 }} />
      <View style={{ position: 'absolute', top: insets.top + 10, left: 14, right: 14, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontFamily: font.sans, fontSize: 13 }}>
          {paused ? 'Pause · ' : ''}
          {(i % items.length) + 1} / {items.length}
        </Text>
      </View>
    </Pressable>
  );
}
