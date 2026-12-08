import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';
import { BookIntro } from './BookIntro';
import { GateIntro } from './GateIntro';

/** the opening animation chosen in "Aussehen" */
export function StartAnimation() {
  const { data } = useStore();
  const { colors } = useTheme();
  const [style] = useState(data.settings.intro ?? 'book');
  if (style === 'off') return null;
  if (style === 'book') return <BookIntro />;
  if (style === 'gate') return <GateIntro accent={colors.primary} />;
  return <Intro />;
}

/** short, calm opening: the heart grows in, "2512" fades in, then everything fades away */
export function Intro() {
  const { colors } = useTheme();
  const [done, setDone] = useState(false);
  const heart = useSharedValue(0);
  const word = useSharedValue(0);
  const veil = useSharedValue(1);

  useEffect(() => {
    heart.set(withTiming(1, { duration: 650, easing: Easing.out(Easing.back(1.6)) }));
    word.set(withDelay(250, withTiming(1, { duration: 500 })));
    veil.set(
      withDelay(1150, withTiming(0, { duration: 450 }, (finished) => {
        if (finished) scheduleOnRN(setDone, true);
      })),
    );
  }, [heart, word, veil]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.get() }));
  const heartStyle = useAnimatedStyle(() => ({ opacity: heart.get(), transform: [{ scale: 0.5 + heart.get() * 0.5 }] }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: word.get(), transform: [{ translateY: (1 - word.get()) * 8 }] }));

  if (done) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 14 }, veilStyle]}>
      <Animated.View style={heartStyle}>
        <Ionicons name="heart" size={54} color={colors.primary} />
      </Animated.View>
      <Animated.View style={wordStyle}>
        <Text style={{ color: colors.text, fontFamily: font.serifItalic, fontSize: 30, letterSpacing: 1 }}>2512</Text>
      </Animated.View>
    </Animated.View>
  );
}
