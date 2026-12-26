import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useLoops } from '../lib/perf';
import { mix, useTheme } from '../lib/theme';

type Mode = 'idle' | 'ready' | 'opening';

const HEARTS = Array.from({ length: 14 }, (_, i) => ({ a: -Math.PI / 2 + ((i - 6.5) / 13) * Math.PI * 1.25, d: 0.9 + (i % 3) * 0.28, s: 0.7 + (i % 4) * 0.18, delay: (i % 5) * 0.04 }));

function Heart({ p, a, d, s, delay, size, color }: { p: SharedValue<number>; a: number; d: number; s: number; delay: number; size: number; color: string }) {
  const st = useAnimatedStyle(() => {
    const v = interpolate(p.get(), [0.35 + delay, 1], [0, 1], 'clamp');
    return {
      opacity: v <= 0 ? 0 : v < 0.7 ? 1 : (1 - v) / 0.3,
      transform: [{ translateX: Math.cos(a) * size * d * v }, { translateY: Math.sin(a) * size * d * v + size * 0.5 * v * v }, { scale: s * (0.3 + 0.9 * Math.min(1, v * 2)) }, { rotate: `${(a + v) * 30}deg` }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -9, top: -9 }, st]}>
      <Ionicons name="heart" size={18} color={color} />
    </Animated.View>
  );
}

/**
 * A wrapped present, drawn with plain views.
 * idle: floats gently · ready: wiggles and glows now and then · opening: bow comes off, lid flies up, hearts burst out
 */
export function GiftBox({ size = 120, mode = 'idle', onOpened }: { size?: number; mode?: Mode; onOpened?: () => void }) {
  const { colors } = useTheme();
  const box = colors.primary;
  const lidC = mix(colors.primary, '#000000', 0.82);
  const ribbon = '#F3D9A4';
  const ribbonDark = '#D9B472';
  const float = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const glow = useSharedValue(0);
  const open = useSharedValue(0);

  const loops = useLoops();
  useEffect(() => {
    if (!loops) return float.set(withTiming(0, { duration: 400 }));
    float.set(withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [float, loops]);
  useEffect(() => {
    if (mode !== 'ready') return;
    if (!loops) {
      wiggle.set(withTiming(0, { duration: 200 }));
      return glow.set(withTiming(0.7, { duration: 400 }));
    }
    const shake = withSequence(withTiming(1, { duration: 90 }), withTiming(-1, { duration: 120 }), withTiming(0.7, { duration: 110 }), withTiming(-0.5, { duration: 110 }), withTiming(0, { duration: 140 }), withTiming(0, { duration: 1700 }));
    wiggle.set(withRepeat(shake, -1, false));
    glow.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [mode, wiggle, glow, loops]);
  useEffect(() => {
    if (mode !== 'opening') return;
    open.set(
      withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }, (done) => {
        if (done && onOpened) scheduleOnRN(onOpened);
      }),
    );
  }, [mode, open, onOpened]);

  const whole = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * float.get() * (1 - open.get()) }, { rotate: `${wiggle.get() * 6}deg` }, { scale: 1 + interpolate(open.get(), [0, 0.15, 0.35], [0, -0.08, 0.04], 'clamp') }],
  }));
  const bow = useAnimatedStyle(() => {
    const v = interpolate(open.get(), [0, 0.3], [0, 1], 'clamp');
    return { opacity: 1 - v, transform: [{ translateY: -size * 0.25 * v }, { rotate: `${v * 80}deg` }, { scale: 1 + v * 0.4 }] };
  });
  const lid = useAnimatedStyle(() => {
    const v = interpolate(open.get(), [0.25, 0.7], [0, 1], 'clamp');
    return { opacity: 1 - interpolate(open.get(), [0.6, 0.85], [0, 1], 'clamp'), transform: [{ translateY: -size * 1.1 * v }, { translateX: size * 0.35 * v }, { rotate: `${28 * v}deg` }] };
  });
  const halo = useAnimatedStyle(() => ({
    opacity: Math.max(glow.get() * 0.5, interpolate(open.get(), [0.25, 0.5, 1], [0, 1, 0], 'clamp')),
    transform: [{ scale: 0.8 + glow.get() * 0.2 + open.get() * 1.4 }],
  }));

  const w = size;
  const h = size * 0.72;
  const lidH = size * 0.24;
  return (
    <View style={{ width: w * 1.3, height: w * 1.25, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: h * 0.2, width: w * 1.2, height: w * 1.2, borderRadius: w * 0.6, backgroundColor: mix(colors.primary, '#FFF2D6', 0.25) }, halo]} />
      <Animated.View style={[{ width: w, height: h + lidH, alignItems: 'center', justifyContent: 'flex-end' }, whole]}>
        {/* box */}
        <View style={{ width: w * 0.9, height: h, borderRadius: 6, backgroundColor: box, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 5 }, elevation: 5 }}>
          <View style={{ position: 'absolute', left: w * 0.45 - w * 0.07, width: w * 0.14, top: 0, bottom: 0, backgroundColor: ribbon }} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h * 0.18, backgroundColor: 'rgba(0,0,0,0.12)' }} />
        </View>
        {/* lid */}
        <Animated.View style={[{ position: 'absolute', top: size * 0.05, width: w, height: lidH, borderRadius: 6, backgroundColor: lidC, alignItems: 'center' }, lid]}>
          <View style={{ position: 'absolute', left: w * 0.5 - w * 0.075, width: w * 0.15, top: 0, bottom: 0, backgroundColor: ribbon }} />
          {/* bow */}
          <Animated.View style={[{ position: 'absolute', top: -size * 0.2, width: w * 0.6, height: size * 0.26, alignItems: 'center', justifyContent: 'center' }, bow]}>
            <View style={{ position: 'absolute', left: w * 0.04, width: w * 0.26, height: size * 0.2, borderRadius: size * 0.1, borderWidth: size * 0.05, borderColor: ribbon, transform: [{ rotate: '-24deg' }] }} />
            <View style={{ position: 'absolute', right: w * 0.04, width: w * 0.26, height: size * 0.2, borderRadius: size * 0.1, borderWidth: size * 0.05, borderColor: ribbon, transform: [{ rotate: '24deg' }] }} />
            <View style={{ width: size * 0.13, height: size * 0.13, borderRadius: size * 0.04, backgroundColor: ribbonDark }} />
          </Animated.View>
        </Animated.View>
        {/* hearts flying out of the open box */}
        <View pointerEvents="none" style={{ position: 'absolute', top: size * 0.2, left: w / 2 }}>
          {mode === 'opening' ? HEARTS.map((x, i) => <Heart key={i} p={open} a={x.a} d={x.d} s={x.s} delay={x.delay} size={size} color={i % 3 === 0 ? ribbonDark : i % 3 === 1 ? colors.primary : '#F2A3B4'} />) : null}
        </View>
      </Animated.View>
    </View>
  );
}

/** a few small sparkles around a ready present */
export function Sparkles({ size = 120 }: { size?: number }) {
  const p = useSharedValue(0);
  const loops = useLoops();
  useEffect(() => {
    if (!loops) return p.set(withTiming(0.5, { duration: 400 }));
    p.set(withRepeat(withDelay(300, withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) })), -1, true));
  }, [p, loops]);
  const a = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ scale: 0.6 + p.get() * 0.5 }] }));
  const b = useAnimatedStyle(() => ({ opacity: 1 - p.get(), transform: [{ scale: 1.1 - p.get() * 0.5 }] }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: size * 0.05, right: size * 0.05 }, a]}>
        <Ionicons name="sparkles" size={size * 0.16} color="#E8C27A" />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: size * 0.35, left: size * 0.02 }, b]}>
        <Ionicons name="sparkles" size={size * 0.12} color="#E8C27A" />
      </Animated.View>
    </>
  );
}
