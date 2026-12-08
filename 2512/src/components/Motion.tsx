import { Image, type ImageProps } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import { Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

/** content that softly rises in when it first appears (staggered by `index`) */
export function Rise({ index = 0, children, style }: { index?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeInDown.duration(520).delay(Math.min(index, 8) * 70).easing(Easing.out(Easing.cubic))} style={style}>
      {children}
    </Animated.View>
  );
}

/** a number that counts up once, e.g. the days together */
export function CountUp({ value, style, format = (n) => n.toLocaleString('de-DE'), duration = 1100 }: { value: number; style?: StyleProp<TextStyle>; format?: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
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
  }, [value, duration]);
  return <Text style={style}>{format(shown)}</Text>;
}

const AnimatedImage = Animated.createAnimatedComponent(Image);

/** photo with a very slow, endless zoom ("Ken Burns") */
export function DriftImage(props: ImageProps) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.set(withRepeat(withTiming(1.07, { duration: 14000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [s]);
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
