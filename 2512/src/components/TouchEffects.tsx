import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { TouchEffect } from '../lib/types';

/**
 * Hearts / sparkles that float up where the screen is touched.
 * A fixed pool of particles lives on the UI thread: spawning only writes shared values,
 * so nothing re-renders and the effect stays smooth even while scrolling.
 */
const POOL = 36;

interface Slot {
  x: SharedValue<number>;
  y: SharedValue<number>;
  t: SharedValue<number>;
  size: SharedValue<number>;
  dx: SharedValue<number>;
  rise: SharedValue<number>;
  spin: SharedValue<number>;
  wobble: SharedValue<number>;
}

function touchPos(e: GestureResponderEvent): { x: number; y: number } | null {
  const n = e.nativeEvent as unknown as { pageX?: number; pageY?: number; touches?: ArrayLike<{ pageX: number; pageY: number }>; changedTouches?: ArrayLike<{ pageX: number; pageY: number }> };
  if (typeof n.pageX === 'number' && typeof n.pageY === 'number') return { x: n.pageX, y: n.pageY };
  const t = n.touches?.[0] ?? n.changedTouches?.[0];
  return t ? { x: t.pageX, y: t.pageY } : null;
}

function Particle({ slot, mode, color, alt }: { slot: Slot; mode: TouchEffect; color: string; alt: string }) {
  const style = useAnimatedStyle(() => {
    const t = slot.t.get();
    // gentle pop in, long soft fade out
    const appear = Math.min(1, t / 0.12);
    const fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
    const scale = (0.35 + 0.75 * (1 - Math.pow(1 - Math.min(1, t / 0.3), 3))) * (1 - t * 0.25) * (slot.size.get() / 22);
    return {
      opacity: t <= 0 || t >= 1 ? 0 : appear * fade * fade,
      transform: [
        { translateX: slot.x.get() - 11 + slot.dx.get() * t + Math.sin(t * Math.PI * 2 + slot.wobble.get()) * 7 * t },
        { translateY: slot.y.get() - 11 - slot.rise.get() * (1 - Math.pow(1 - t, 2)) },
        { rotate: `${slot.spin.get() * t}deg` },
        { scale },
      ],
    };
  });
  return (
    <Animated.View style={[styles.particle, style]}>
      <Ionicons name={mode === 'hearts' ? 'heart' : 'sparkles'} size={22} color={color} style={styles.icon} />
      {mode === 'sparkles' ? <View style={[styles.glow, { backgroundColor: alt }]} /> : null}
    </Animated.View>
  );
}

function useSlot(): Slot {
  return {
    x: useSharedValue(0),
    y: useSharedValue(0),
    t: useSharedValue(1),
    size: useSharedValue(16),
    dx: useSharedValue(0),
    rise: useSharedValue(60),
    spin: useSharedValue(0),
    wobble: useSharedValue(0),
  };
}

/** wraps the app; touches are observed, never intercepted */
export function TouchEffects({ children }: { children: React.ReactNode }) {
  const { data } = useStore();
  const { colors } = useTheme();
  const mode: TouchEffect = data.settings.touchEffect ?? 'hearts';
  // a fixed number of hooks – POOL never changes
  const slots: Slot[] = [];
  for (let i = 0; i < POOL; i++) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    slots.push(useSlot());
  }
  const next = useRef(0);
  const last = useRef({ x: 0, y: 0 });
  const tints = useMemo(() => (mode === 'hearts' ? [colors.primary, colors.primary, '#E8A9B5', '#F2C9D1'] : ['#F1C977', colors.primary, '#FFE8B0', '#F6D9A8']), [mode, colors.primary]);

  const spawn = (x: number, y: number, small: boolean, burstAngle?: number) => {
    const s = slots[next.current];
    next.current = (next.current + 1) % POOL;
    const size = small ? 9 + Math.random() * 6 : 14 + Math.random() * 8;
    s.x.set(x);
    s.y.set(y);
    s.size.set(size);
    s.dx.set(burstAngle === undefined ? (Math.random() - 0.5) * 36 : Math.cos(burstAngle) * (28 + Math.random() * 16));
    s.rise.set(burstAngle === undefined ? 60 + Math.random() * 50 : 50 + Math.sin(burstAngle) * -18 + Math.random() * 30);
    s.spin.set((Math.random() - 0.5) * 40);
    s.wobble.set(Math.random() * Math.PI * 2);
    s.t.set(0);
    s.t.set(withTiming(1, { duration: 1200 + Math.random() * 600, easing: Easing.out(Easing.quad) }));
  };

  const onStart = (e: GestureResponderEvent) => {
    if (mode === 'off') return;
    const p = touchPos(e);
    if (!p) return;
    last.current = p;
    spawn(p.x, p.y, false);
    // small burst around the finger
    for (let i = 0; i < 4; i++) spawn(p.x, p.y, true, -Math.PI / 2 + (i - 1.5) * 0.7);
  };

  const onMove = (e: GestureResponderEvent) => {
    if (mode === 'off') return;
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
    <View style={styles.fill} onTouchStart={onStart} onTouchMove={onMove}>
      {children}
      {mode !== 'off' ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {slots.map((s, i) => (
            <Particle key={i} slot={s} mode={mode} color={tints[i % tints.length]} alt={tints[(i + 2) % tints.length]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  particle: { position: 'absolute', left: 0, top: 0, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  icon: {},
  glow: { position: 'absolute', width: '60%', height: '60%', borderRadius: 99, opacity: 0.35, zIndex: -1 },
});
