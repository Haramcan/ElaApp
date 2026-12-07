import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { TouchEffect } from '../lib/types';

interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  dx: number;
  rise: number;
  rot: number;
  alt: boolean;
}

let nextId = 1;

/** page position of a touch – native gives pageX/pageY, the web gives a TouchEvent */
function touchPos(e: GestureResponderEvent): { x: number; y: number } | null {
  const n = e.nativeEvent as unknown as { pageX?: number; pageY?: number; touches?: ArrayLike<{ pageX: number; pageY: number }>; changedTouches?: ArrayLike<{ pageX: number; pageY: number }> };
  if (typeof n.pageX === 'number' && typeof n.pageY === 'number') return { x: n.pageX, y: n.pageY };
  const t = n.touches?.[0] ?? n.changedTouches?.[0];
  return t ? { x: t.pageX, y: t.pageY } : null;
}
const MAX = 28;

function makeParticle(x: number, y: number, small = false): Particle {
  return {
    id: nextId++,
    x,
    y,
    size: (small ? 9 : 12) + Math.random() * (small ? 6 : 9),
    dx: (Math.random() - 0.5) * 50,
    rise: 50 + Math.random() * 50,
    rot: (Math.random() - 0.5) * 50,
    alt: Math.random() < 0.35,
  };
}

/** wraps the app; little hearts / sparkles float up wherever the screen is touched */
export function TouchEffects({ children }: { children: React.ReactNode }) {
  const { data } = useStore();
  const mode: TouchEffect = data.settings.touchEffect ?? 'hearts';
  const [parts, setParts] = useState<Particle[]>([]);
  const last = useRef({ x: 0, y: 0, t: 0 });

  const add = useCallback((list: Particle[]) => setParts((p) => [...p, ...list].slice(-MAX)), []);
  const remove = useCallback((id: number) => setParts((p) => p.filter((x) => x.id !== id)), []);

  const onStart = (e: GestureResponderEvent) => {
    if (mode === 'off') return;
    const pos = touchPos(e);
    if (!pos) return;
    const { x, y } = pos;
    last.current = { x, y, t: Date.now() };
    add([makeParticle(x, y), makeParticle(x, y, true), makeParticle(x, y, true)]);
  };

  const onMove = (e: GestureResponderEvent) => {
    if (mode === 'off') return;
    const pos = touchPos(e);
    if (!pos) return;
    const { x, y } = pos;
    const now = Date.now();
    const l = last.current;
    if (now - l.t < 45 || Math.hypot(x - l.x, y - l.y) < 22) return;
    last.current = { x, y, t: now };
    add([makeParticle(x, y, true)]);
  };

  return (
    <View style={{ flex: 1 }} onTouchStart={onStart} onTouchMove={onMove}>
      {children}
      {mode !== 'off' ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {parts.map((p) => (
            <FloatingParticle key={p.id} p={p} mode={mode} onDone={remove} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function FloatingParticle({ p, mode, onDone }: { p: Particle; mode: TouchEffect; onDone: (id: number) => void }) {
  const { colors } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withTiming(1, { duration: 1000, easing: Easing.out(Easing.quad) }, (finished) => {
        if (finished) scheduleOnRN(onDone, p.id);
      }),
    );
  }, [t, onDone, p.id]);
  const style = useAnimatedStyle(() => {
    const v = t.get();
    return {
      opacity: v < 0.15 ? v / 0.15 : 1 - (v - 0.15) / 0.85,
      transform: [{ translateX: p.dx * v }, { translateY: -p.rise * v }, { scale: 0.5 + v * 0.7 }, { rotate: `${p.rot * v}deg` }],
    };
  });
  const color = mode === 'hearts' ? (p.alt ? colors.faint : colors.primary) : p.alt ? '#E8C26A' : colors.primary;
  return (
    <Animated.View style={[{ position: 'absolute', left: p.x - p.size / 2, top: p.y - p.size / 2 }, style]}>
      <Ionicons name={mode === 'hearts' ? 'heart' : 'sparkles'} size={p.size} color={color} />
    </Animated.View>
  );
}
