import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useLoops } from '../lib/perf';
import { mix, useTheme } from '../lib/theme';
import type { CapsuleLook } from '../lib/types';

type Mode = 'idle' | 'ready' | 'opening';

export const LOOKS: { v: CapsuleLook; label: string }[] = [
  { v: 'kapsel', label: 'Kapsel' },
  { v: 'flasche', label: 'Flaschenpost' },
  { v: 'brief', label: 'Brief mit Siegel' },
  { v: 'glas', label: 'Einmachglas' },
];

/** stable look for capsules that never got one */
export function lookOf(c: { id: string; look?: CapsuleLook }): CapsuleLook {
  if (c.look) return c.look;
  let h = 0;
  for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return LOOKS[Math.abs(h) % LOOKS.length].v;
}
export const randomLook = (): CapsuleLook => LOOKS[Math.floor(Math.random() * LOOKS.length)].v;

const HEARTS = Array.from({ length: 14 }, (_, i) => ({ a: -Math.PI / 2 + ((i - 6.5) / 13) * Math.PI * 1.1, d: 0.85 + (i % 3) * 0.28, s: 0.7 + (i % 4) * 0.18, delay: (i % 5) * 0.04 }));

function Heart({ p, a, d, s, delay, size, color }: { p: SharedValue<number>; a: number; d: number; s: number; delay: number; size: number; color: string }) {
  const st = useAnimatedStyle(() => {
    const v = interpolate(p.get(), [0.45 + delay, 1], [0, 1], 'clamp');
    return {
      opacity: v <= 0 ? 0 : v < 0.7 ? 1 : (1 - v) / 0.3,
      transform: [{ translateX: Math.cos(a) * size * d * v }, { translateY: Math.sin(a) * size * d * v + size * 0.4 * v * v }, { scale: s * (0.3 + 0.9 * Math.min(1, v * 2)) }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -9, top: -9 }, st]}>
      <Ionicons name="heart" size={18} color={color} />
    </Animated.View>
  );
}

/** the shared motion: floating, a little shake when ready, the opening progress */
function useMotion(mode: Mode, onOpened?: () => void, duration = 1700) {
  const float = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const glow = useSharedValue(0);
  const open = useSharedValue(0);
  const loops = useLoops();
  useEffect(() => {
    if (!loops) return float.set(withTiming(0, { duration: 400 }));
    float.set(withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [float, loops]);
  useEffect(() => {
    if (mode !== 'ready') return;
    if (!loops) {
      wiggle.set(withTiming(0, { duration: 200 }));
      return glow.set(withTiming(0.7, { duration: 400 }));
    }
    wiggle.set(withRepeat(withSequence(withTiming(1, { duration: 90 }), withTiming(-1, { duration: 120 }), withTiming(0.6, { duration: 110 }), withTiming(0, { duration: 140 }), withTiming(0, { duration: 1800 })), -1, false));
    glow.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [mode, wiggle, glow, loops]);
  useEffect(() => {
    if (mode !== 'opening') return;
    open.set(withTiming(1, { duration, easing: Easing.inOut(Easing.cubic) }, (done) => {
      if (done && onOpened) scheduleOnRN(onOpened);
    }));
  }, [mode, open, onOpened, duration]);
  const whole = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * float.get() * (1 - open.get()) }, { rotate: `${wiggle.get() * 5}deg` }] }));
  const halo = useAnimatedStyle(() => ({ opacity: Math.max(glow.get() * 0.45, interpolate(open.get(), [0.35, 0.6, 1], [0, 1, 0], 'clamp')), transform: [{ scale: 0.8 + glow.get() * 0.2 + open.get() * 1.3 }] }));
  return { open, whole, halo };
}

/** step of the opening between a and b, 0…1 */
const step = (p: number, a: number, b: number) => {
  'worklet';
  return Math.min(1, Math.max(0, (p - a) / (b - a)));
};

// ---------------------------------------------------------------- 1. metal time capsule – the lid unscrews

function Kapsel({ size, open }: { size: number; open: SharedValue<number> }) {
  const w = size * 0.5;
  const h = size * 1.02;
  const lid = useAnimatedStyle(() => {
    const p = open.get();
    const screw = step(p, 0, 0.35);
    const fly = step(p, 0.35, 0.75);
    return { opacity: 1 - step(p, 0.7, 0.9), transform: [{ translateY: -size * 0.9 * fly }, { translateX: size * 0.3 * fly }, { rotate: `${Math.sin(screw * Math.PI * 4) * 6 + fly * 35}deg` }] };
  });
  const rivet = (x: number, y: number) => <View key={`${x}-${y}`} style={{ position: 'absolute', left: x, top: y, width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(80,55,20,0.45)' }} />;
  return (
    <View style={{ width: w, height: h }}>
      <LinearGradient colors={['#8E6B2E', '#E9C47A', '#B88C42', '#7A5A24']} locations={[0, 0.35, 0.65, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h * 0.58, borderBottomLeftRadius: w / 2, borderBottomRightRadius: w / 2 }}>
        <View style={{ position: 'absolute', top: h * 0.2, alignSelf: 'center', width: w * 0.36, height: w * 0.36, borderRadius: w * 0.18, borderWidth: 1.5, borderColor: 'rgba(80,55,20,0.5)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="heart" size={w * 0.18} color="rgba(80,55,20,0.6)" />
        </View>
      </LinearGradient>
      <View style={{ position: 'absolute', left: -2, right: -2, top: h * 0.4, height: h * 0.05, borderRadius: 3, backgroundColor: '#5E4519' }} />
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: h * 0.42 }, lid]}>
        <LinearGradient colors={['#9C7832', '#F3D58E', '#C49A4C', '#8A6828']} locations={[0, 0.35, 0.65, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2 }}>
          {[0.25, 0.5, 0.75].map((f) => rivet(w * f - 2.5, h * 0.33))}
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

// ---------------------------------------------------------------- 2. message in a bottle – the cork pops, the letter slides out

function Flasche({ size, open, accent }: { size: number; open: SharedValue<number>; accent: string }) {
  const w = size * 0.56;
  const h = size * 1.0;
  const cork = useAnimatedStyle(() => {
    const p = step(open.get(), 0.05, 0.4);
    return { opacity: 1 - step(open.get(), 0.6, 0.8), transform: [{ translateY: -size * 0.7 * p }, { rotate: `${p * 220}deg` }] };
  });
  const letter = useAnimatedStyle(() => {
    const p = step(open.get(), 0.35, 0.9);
    return { transform: [{ translateY: -h * 0.75 * p }, { rotate: `${p * -8}deg` }] };
  });
  return (
    <View style={{ width: w, height: h, alignItems: 'center' }}>
      {/* letter rolled inside */}
      <Animated.View style={[{ position: 'absolute', top: h * 0.42, width: w * 0.32, height: h * 0.42, borderRadius: 4, backgroundColor: '#F6EAD3', borderWidth: 1, borderColor: '#D9C6A2', alignItems: 'center', justifyContent: 'center' }, letter]}>
        <View style={{ width: '100%', height: 5, backgroundColor: accent }} />
      </Animated.View>
      {/* neck + body (glass) */}
      <View style={{ position: 'absolute', top: h * 0.1, width: w * 0.3, height: h * 0.26, backgroundColor: 'rgba(140,190,175,0.28)', borderWidth: 2, borderColor: 'rgba(90,140,125,0.55)', borderBottomWidth: 0, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
      <View style={{ position: 'absolute', top: h * 0.32, width: w, height: h * 0.68, borderRadius: w * 0.3, backgroundColor: 'rgba(140,190,175,0.28)', borderWidth: 2, borderColor: 'rgba(90,140,125,0.55)' }}>
        <View style={{ position: 'absolute', left: w * 0.12, top: h * 0.08, width: 6, height: h * 0.4, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.55)' }} />
      </View>
      <Animated.View style={[{ position: 'absolute', top: h * 0.02, width: w * 0.34, height: h * 0.12, borderRadius: 4, backgroundColor: '#A97A4E', borderWidth: 1, borderColor: '#7E5833' }, cork]} />
    </View>
  );
}

// ---------------------------------------------------------------- 3. envelope with a wax seal – the seal breaks, the flap opens

function Brief({ size, open, accent }: { size: number; open: SharedValue<number>; accent: string }) {
  const w = size * 1.05;
  const h = size * 0.7;
  const seal = useAnimatedStyle(() => {
    const p = step(open.get(), 0, 0.3);
    return { opacity: 1 - p, transform: [{ scale: 1 + p * 0.7 }, { rotate: `${p * 40}deg` }] };
  });
  const flap = useAnimatedStyle(() => {
    const p = step(open.get(), 0.2, 0.55);
    return { transform: [{ perspective: 500 }, { rotateX: `${p * 178}deg` }], zIndex: p > 0.5 ? 0 : 3 };
  });
  const letter = useAnimatedStyle(() => {
    const p = step(open.get(), 0.45, 0.95);
    return { transform: [{ translateY: -h * 0.85 * p }] };
  });
  return (
    <View style={{ width: w, height: h }}>
      <Animated.View style={[{ position: 'absolute', left: w * 0.1, right: w * 0.1, top: h * 0.08, height: h * 0.8, borderRadius: 4, backgroundColor: '#FFFDF8', borderWidth: 1, borderColor: '#E3D6C1', padding: 10, gap: 6 }, letter]}>
        {[0.8, 0.6, 0.7].map((f, i) => <View key={i} style={{ width: `${f * 100}%`, height: 3, borderRadius: 2, backgroundColor: '#E6D9C4' }} />)}
      </Animated.View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, borderRadius: 6, backgroundColor: '#F1E3CB', borderWidth: 1, borderColor: '#D9C4A2', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: -w * 0.1, bottom: -h * 0.55, width: w * 0.75, height: w * 0.75, backgroundColor: '#EAD9BC', transform: [{ rotate: '45deg' }] }} />
        <View style={{ position: 'absolute', right: -w * 0.1, bottom: -h * 0.55, width: w * 0.75, height: w * 0.75, backgroundColor: '#E6D3B3', transform: [{ rotate: '45deg' }] }} />
      </View>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: h * 0.52, alignItems: 'center', overflow: 'hidden', transformOrigin: 'center top' }, flap]}>
        <View style={{ width: w * 0.72, height: w * 0.72, marginTop: -w * 0.36, backgroundColor: '#E3CFAE', borderWidth: 1, borderColor: '#D3BC95', transform: [{ rotate: '45deg' }] }} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: w / 2 - size * 0.13, top: h * 0.38, width: size * 0.26, height: size * 0.26, borderRadius: size * 0.13, backgroundColor: mix(accent, '#5A0F1E', 0.7), alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 3, elevation: 3 }, seal]}>
        <Ionicons name="heart" size={size * 0.12} color="rgba(255,220,220,0.75)" />
      </Animated.View>
    </View>
  );
}

// ---------------------------------------------------------------- 4. mason jar with little notes and fairy lights – the lid comes off

function Twinkle({ x, y, d }: { x: number; y: number; d: number }) {
  const t = useSharedValue(0);
  const loops = useLoops();
  useEffect(() => {
    if (!loops) return t.set(withTiming(0.8, { duration: 400 }));
    t.set(withRepeat(withSequence(withTiming(0, { duration: d }), withTiming(1, { duration: 700 }), withTiming(0.2, { duration: 900 })), -1, false));
  }, [t, d, loops]);
  const st = useAnimatedStyle(() => ({ opacity: 0.35 + t.get() * 0.65 }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFE3A1', shadowColor: '#FFD27A', shadowOpacity: 1, shadowRadius: 5 }, st]} />;
}

function Glas({ size, open, accent }: { size: number; open: SharedValue<number>; accent: string }) {
  const w = size * 0.72;
  const h = size * 0.92;
  const lid = useAnimatedStyle(() => {
    const screw = step(open.get(), 0, 0.3);
    const fly = step(open.get(), 0.3, 0.7);
    return { opacity: 1 - step(open.get(), 0.65, 0.85), transform: [{ translateY: -size * 0.8 * fly }, { translateX: -size * 0.25 * fly }, { rotate: `${Math.sin(screw * Math.PI * 4) * 7 - fly * 30}deg` }] };
  });
  return (
    <View style={{ width: w, height: h, alignItems: 'center' }}>
      <View style={{ position: 'absolute', top: h * 0.14, width: w, height: h * 0.86, borderRadius: w * 0.16, backgroundColor: 'rgba(210,225,230,0.32)', borderWidth: 2, borderColor: 'rgba(130,155,165,0.55)', overflow: 'hidden' }}>
        {/* folded notes inside */}
        {[[0.18, 0.55, -12, '#F6E2C4'], [0.45, 0.62, 10, mix(accent, '#ffffff', 0.35)], [0.3, 0.75, 4, '#F1D3DA'], [0.58, 0.78, -8, '#F6E2C4']].map(([x, y, r, c], i) => (
          <View key={i} style={{ position: 'absolute', left: w * (x as number), top: h * (y as number), width: w * 0.28, height: h * 0.14, borderRadius: 3, backgroundColor: c as string, transform: [{ rotate: `${r}deg` }] }} />
        ))}
        <Twinkle x={w * 0.2} y={h * 0.2} d={0} />
        <Twinkle x={w * 0.62} y={h * 0.3} d={400} />
        <Twinkle x={w * 0.4} y={h * 0.42} d={900} />
        <Twinkle x={w * 0.75} y={h * 0.5} d={1300} />
        <View style={{ position: 'absolute', left: w * 0.1, top: h * 0.1, width: 6, height: h * 0.5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.55)' }} />
      </View>
      <View style={{ position: 'absolute', top: h * 0.1, width: w * 0.84, height: h * 0.07, borderRadius: 3, backgroundColor: 'rgba(130,155,165,0.4)' }} />
      <Animated.View style={[{ position: 'absolute', top: 0, width: w * 0.9, height: h * 0.13, borderRadius: 5, overflow: 'hidden' }, lid]}>
        <LinearGradient colors={['#9AA3AA', '#E5EAEE', '#A9B1B7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}

/** a time capsule in one of four looks: idle floats, ready wiggles and glows, opening plays the reveal */
export function CapsuleArt({ look, size = 120, mode = 'idle', onOpened }: { look: CapsuleLook; size?: number; mode?: Mode; onOpened?: () => void }) {
  const { colors } = useTheme();
  const { open, whole, halo } = useMotion(mode, onOpened);
  const accent = colors.primary;
  return (
    <View style={{ width: size * 1.3, height: size * 1.25, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: size * 0.1, width: size * 1.15, height: size * 1.15, borderRadius: size * 0.6, backgroundColor: mix(colors.primary, '#FFF2D6', 0.22) }, halo]} />
      <Animated.View style={[{ alignItems: 'center', justifyContent: 'flex-end', paddingBottom: size * 0.05 }, whole]}>
        {look === 'kapsel' ? <Kapsel size={size} open={open} /> : look === 'flasche' ? <Flasche size={size} open={open} accent={accent} /> : look === 'brief' ? <Brief size={size} open={open} accent={accent} /> : <Glas size={size} open={open} accent={accent} />}
        <View pointerEvents="none" style={{ position: 'absolute', top: size * 0.05, left: '50%' }}>
          {mode === 'opening' ? HEARTS.map((x, i) => <Heart key={i} p={open} a={x.a} d={x.d} s={x.s} delay={x.delay} size={size} color={i % 3 === 0 ? '#E8C27A' : i % 3 === 1 ? colors.primary : '#F2A3B4'} />) : null}
        </View>
      </Animated.View>
    </View>
  );
}
