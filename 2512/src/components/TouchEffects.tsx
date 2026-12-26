import Ionicons from '@expo/vector-icons/Ionicons';
import { usePathname } from 'expo-router';
import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useIntroRunning, useLite } from '../lib/perf';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { TouchEffect } from '../lib/types';

/**
 * Hearts / sparkles that float up where the screen is touched.
 * A fixed pool of particles lives on the UI thread: spawning only writes two shared values,
 * so nothing re-renders and the effect stays smooth even while scrolling.
 */
const POOL = Platform.OS === 'android' ? 18 : 30;
/** auf langsamen Handys: nur ein kleiner Gruß, keine Spur */
const POOL_LITE = 6;

interface Flight {
  x: number;
  y: number;
  size: number;
  dx: number;
  rise: number;
  spin: number;
  wobble: number;
}
type Launch = (f: Flight, ms: number) => void;

function touchPos(e: GestureResponderEvent): { x: number; y: number } | null {
  const n = e.nativeEvent as unknown as { pageX?: number; pageY?: number; touches?: ArrayLike<{ pageX: number; pageY: number }>; changedTouches?: ArrayLike<{ pageX: number; pageY: number }> };
  if (typeof n.pageX === 'number' && typeof n.pageY === 'number') return { x: n.pageX, y: n.pageY };
  const t = n.touches?.[0] ?? n.changedTouches?.[0];
  return t ? { x: t.pageX, y: t.pageY } : null;
}

const Particle = React.memo(function Particle({ index, register, mode, color, alt }: { index: number; register: (i: number, launch: Launch | null) => void; mode: TouchEffect; color: string; alt: string }) {
  const flight = useSharedValue<Flight>({ x: 0, y: 0, size: 16, dx: 0, rise: 60, spin: 0, wobble: 0 });
  const time = useSharedValue(1);
  useEffect(() => {
    register(index, (f, ms) => {
      flight.set(f);
      time.set(0);
      time.set(withTiming(1, { duration: ms, easing: Easing.out(Easing.quad) }));
    });
    return () => register(index, null);
  }, [index, register, flight, time]);
  const style = useAnimatedStyle(() => {
    const t = time.get();
    if (t <= 0 || t >= 1) return { opacity: 0, transform: [{ translateX: 0 }] };
    const f = flight.get();
    // gentle pop in, long soft fade out
    const appear = Math.min(1, t / 0.12);
    const fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
    const scale = (0.35 + 0.75 * (1 - Math.pow(1 - Math.min(1, t / 0.3), 3))) * (1 - t * 0.25) * (f.size / 22);
    return {
      opacity: appear * fade * fade,
      transform: [
        { translateX: f.x - 11 + f.dx * t + Math.sin(t * Math.PI * 2 + f.wobble) * 7 * t },
        { translateY: f.y - 11 - f.rise * (1 - Math.pow(1 - t, 2)) },
        { rotate: `${f.spin * t}deg` },
        { scale },
      ],
    };
  });
  return (
    <Animated.View style={[styles.particle, style]}>
      <Ionicons name={mode === 'hearts' ? 'heart' : 'sparkles'} size={22} color={color} />
      {mode === 'sparkles' ? <View style={[styles.glow, { backgroundColor: alt }]} /> : null}
    </Animated.View>
  );
});

/** wraps the app; touches are observed, never intercepted */
export function TouchEffects({ children }: { children: React.ReactNode }) {
  const { data } = useStore();
  const { colors } = useTheme();
  const mode: TouchEffect = data.settings.touchEffect ?? 'hearts';
  const lite = useLite();
  // während der Start-Animation gibt es keine – das Handy hat dann genug zu tun
  const intro = useIntroRunning();
  // Storys bleiben schlicht
  const story = usePathname().startsWith('/story');
  const count = mode === 'off' || intro || story ? 0 : lite ? POOL_LITE : POOL;
  const launchers = useRef<(Launch | null)[]>([]);
  const register = useMemo(() => (i: number, launch: Launch | null) => {
    launchers.current[i] = launch;
  }, []);
  const next = useRef(0);
  const last = useRef({ x: 0, y: 0 });
  const tints = useMemo(() => (mode === 'hearts' ? [colors.primary, colors.primary, '#E8A9B5', '#F2C9D1'] : ['#F1C977', colors.primary, '#FFE8B0', '#F6D9A8']), [mode, colors.primary]);

  const spawn = (x: number, y: number, small: boolean, burstAngle?: number) => {
    const launch = launchers.current[next.current % count];
    next.current = (next.current + 1) % count;
    launch?.(
      {
        x,
        y,
        size: small ? 9 + Math.random() * 6 : 14 + Math.random() * 8,
        dx: burstAngle === undefined ? (Math.random() - 0.5) * 36 : Math.cos(burstAngle) * (28 + Math.random() * 16),
        rise: burstAngle === undefined ? 60 + Math.random() * 50 : 50 + Math.sin(burstAngle) * -18 + Math.random() * 30,
        spin: (Math.random() - 0.5) * 40,
        wobble: Math.random() * Math.PI * 2,
      },
      1200 + Math.random() * 600,
    );
  };

  const onStart = (e: GestureResponderEvent) => {
    const p = touchPos(e);
    if (!p) return;
    last.current = p;
    spawn(p.x, p.y, false);
    // small burst around the finger
    const burst = lite ? 2 : 4;
    for (let i = 0; i < burst; i++) spawn(p.x, p.y, true, -Math.PI / 2 + (i - (burst - 1) / 2) * 0.7);
  };

  const onMove = (e: GestureResponderEvent) => {
    const p = touchPos(e);
    if (!p) return;
    const l = last.current;
    const dist = Math.hypot(p.x - l.x, p.y - l.y);
    const step = 26;
    if (dist < step) return;
    // evenly spaced trail along the finger's path
    const n = Math.min(4, Math.floor(dist / step));
    for (let i = 1; i <= n; i++) spawn(l.x + ((p.x - l.x) * i) / n, l.y + ((p.y - l.y) * i) / n, true);
    last.current = p;
  };

  return (
    <View style={styles.fill} onTouchStart={count ? onStart : undefined} onTouchMove={count && !lite ? onMove : undefined}>
      {children}
      {count ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {Array.from({ length: count }, (_, i) => (
            <Particle key={i} index={i} register={register} mode={mode} color={tints[i % tints.length]} alt={tints[(i + 2) % tints.length]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  particle: { position: 'absolute', left: 0, top: 0, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: '60%', height: '60%', borderRadius: 99, opacity: 0.35, zIndex: -1 },
});
