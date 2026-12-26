import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageProps } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { introRunning, isLite, useLoops } from '../lib/perf';

/** content that softly rises in when it first appears (staggered by `index`) */
export function Rise({ index = 0, children, style }: { index?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  // hinter der Start-Animation sieht es niemand, und auf langsamen Handys stört es nur
  const [still] = useState(() => introRunning() || isLite());
  if (still) return <View style={style}>{children}</View>;
  return (
    <Animated.View entering={FadeInDown.duration(520).delay(Math.min(index, 8) * 70).easing(Easing.out(Easing.cubic))} style={style}>
      {children}
    </Animated.View>
  );
}

/** a number that counts up once, e.g. the days together */
export function CountUp({ value, style, format = (n) => n.toLocaleString('de-DE'), duration = 1100 }: { value: number; style?: StyleProp<TextStyle>; format?: (n: number) => string; duration?: number }) {
  const [still] = useState(() => introRunning() || isLite());
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (still) return;
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, still]);
  return <Text style={style}>{format(still ? value : shown)}</Text>;
}

const AnimatedImage = Animated.createAnimatedComponent(Image);

/** photo with a very slow, endless zoom ("Ken Burns") */
export function DriftImage(props: ImageProps) {
  const s = useSharedValue(1);
  const loops = useLoops();
  useEffect(() => {
    if (!loops) return cancelAnimation(s);
    s.set(withRepeat(withTiming(1.07, { duration: 14000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [s, loops]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return <AnimatedImage {...props} style={[props.style, style]} />;
}

/** small "pop" whenever `trigger` changes (e.g. a heart that is tapped) */
export function Pop({ trigger, children }: { trigger: unknown; children: React.ReactNode }) {
  const s = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    s.set(withSequence(withTiming(1.35, { duration: 120, easing: Easing.out(Easing.quad) }), withSpring(1, { damping: 7, stiffness: 220 })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const BURST = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * Math.PI * 2 + 0.3, d: 34 + (i % 3) * 8, s: 0.7 + (i % 2) * 0.35 }));

function BurstHeart({ p, a, d, s, color }: { p: SharedValue<number>; a: number; d: number; s: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const v = p.get();
    return { opacity: v <= 0 || v >= 1 ? 0 : 1 - v * v, transform: [{ translateX: Math.cos(a) * d * v }, { translateY: Math.sin(a) * d * v - 10 * v }, { scale: s * (0.4 + 0.8 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.5)) }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: -7, top: -7 }, style]}>
      <Ionicons name="heart" size={14} color={color} />
    </Animated.View>
  );
}

/** little hearts fly out when something becomes a favourite */
export function HeartBurst({ fire, color }: { fire: boolean; color: string }) {
  const p = useSharedValue(0);
  const prev = useRef(fire);
  useEffect(() => {
    if (fire && !prev.current) {
      p.set(0);
      p.set(withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    }
    prev.current = fire;
  }, [fire, p]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 }}>
      {BURST.map((b, i) => <BurstHeart key={i} p={p} a={b.a} d={b.d} s={b.s} color={color} />)}
    </View>
  );
}
