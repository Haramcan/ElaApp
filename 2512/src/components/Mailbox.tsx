import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useLoops } from '../lib/perf';

export const STAMPS = ['💌', '🌹', '☀️', '🌙', '🧸', '🍕', '✈️', '🌻', '🧭', '⭐'];

/** gezeichneter Briefkasten – das Fähnchen geht hoch, wenn Post da ist */
export function Mailbox({ size = 120, flag, color = '#c25b6a', count = 0 }: { size?: number; flag: boolean; color?: string; count?: number }) {
  const up = useSharedValue(flag ? 1 : 0);
  const bob = useSharedValue(0);
  const loops = useLoops();
  useEffect(() => {
    up.set(flag ? withDelay(250, withSpring(1, { damping: 7, stiffness: 140 })) : withTiming(0, { duration: 300 }));
  }, [flag, up]);
  useEffect(() => {
    bob.set(flag && loops ? withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) })), -1) : withTiming(0));
  }, [flag, bob, loops]);
  const s = size / 120;
  // Fähnchen dreht sich um seinen Fuß nach oben
  const flagStyle = useAnimatedStyle(() => ({ transform: [{ translateX: 4 * s }, { translateY: 26 * s }, { rotate: `${-90 + up.get() * 90}deg` }, { translateX: -4 * s }, { translateY: -26 * s }] }));
  const boxStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * bob.get() * s }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, boxStyle]}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        {/* Pfosten */}
        <Rect x={54} y={70} width={12} height={46} rx={3} fill="#8a6a55" />
        {/* Kasten */}
        <Path d="M18 72 V44 a26 26 0 0 1 26 -26 h40 a22 22 0 0 1 22 22 V72 Z" fill={color} />
        <Path d="M18 72 V44 a26 26 0 0 1 52 0 V72 Z" fill="rgba(0,0,0,0.12)" />
        <Rect x={28} y={44} width={30} height={5} rx={2.5} fill="rgba(0,0,0,0.25)" />
        {/* Herz */}
        <Path d="M86 42 c-3 -5 -11 -3 -9 3 c1 3 9 9 9 9 s8 -6 9 -9 c2 -6 -6 -8 -9 -3 z" fill="#fff" opacity={0.9} />
        <Circle cx={44} cy={62} r={2.5} fill="rgba(255,255,255,0.6)" />
      </Svg>
      <Animated.View style={[{ position: 'absolute', left: 102 * s, top: 26 * s, width: 8 * s, height: 30 * s }, flagStyle]}>
        <View style={{ position: 'absolute', left: 2 * s, top: 0, width: 4 * s, height: 30 * s, borderRadius: 2, backgroundColor: '#5a4a42' }} />
        <View style={{ position: 'absolute', left: 4 * s, top: 0, width: 16 * s, height: 11 * s, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: '#f2b33d' }} />
      </Animated.View>
      {count > 0 ? (
        <View style={{ position: 'absolute', right: -2 * s, top: -2 * s, minWidth: 26 * s, height: 26 * s, borderRadius: 13 * s, backgroundColor: '#2a1c1e', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
          <Text style={{ color: '#fff', fontSize: 13 * s, fontWeight: '700' }}>{count}</Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

/** kleine Briefmarke */
export function Stamp({ emoji = '💌', size = 40, tilt = 6 }: { emoji?: string; size?: number; tilt?: number }) {
  return (
    <View style={{ width: size, height: size * 1.15, transform: [{ rotate: `${tilt}deg` }] }}>
      <View style={{ flex: 1, backgroundColor: '#fffdf8', padding: size * 0.1, borderRadius: 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#e6d6cc', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
        <View style={{ flex: 1, borderWidth: 1, borderColor: '#e2cfc4', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fbefe8' }}>
          <Text style={{ fontSize: size * 0.42 }}>{emoji}</Text>
        </View>
      </View>
    </View>
  );
}
