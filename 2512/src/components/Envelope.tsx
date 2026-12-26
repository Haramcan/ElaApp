import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import type { MoodInfo } from '../lib/letters';

import { useLoops } from '../lib/perf';

/** kleiner Umschlag in der Farbe der Stimmung, mit Siegel; zu = Klappe unten, offen = Klappe hoch */
export function Envelope({ mood, width, open, wiggle, index = 0 }: { mood: MoodInfo; width: number; open?: boolean; wiggle?: boolean; index?: number }) {
  const h = Math.round(width * 0.66);
  const flapH = h * 0.56;
  const r = 7;
  const t = useSharedValue(0);
  const loops = useLoops();
  useEffect(() => {
    if (!wiggle || !loops) return t.set(withTiming(0, { duration: 200 }));
    // ab und zu ein kleines Wackeln – "mich gibt es noch zu öffnen"
    t.set(withDelay(800 + index * 350, withRepeat(withSequence(withTiming(1, { duration: 140 }), withTiming(-1, { duration: 140 }), withTiming(0.6, { duration: 120 }), withTiming(0, { duration: 160, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 3600 })), -1)));
  }, [t, wiggle, index, loops]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.get() * 3}deg` }] }));

  const darker = 'rgba(0,0,0,0.07)';
  return (
    <Animated.View style={[{ width, height: open ? h + flapH * 0.7 : h }, style]}>
      <Svg width={width} height={open ? h + flapH * 0.7 : h} viewBox={`0 ${open ? -flapH * 0.7 : 0} ${width} ${open ? h + flapH * 0.7 : h}`}>
        {open ? <Path d={`M0 ${r} L${width / 2} ${-flapH * 0.7} L${width} ${r} Z`} fill={mood.paper} stroke={darker} strokeWidth={1} /> : null}
        <Rect x={0} y={0} width={width} height={h} rx={r} fill={mood.paper} />
        {/* seitliche Falten */}
        <Path d={`M0 ${h} L${width * 0.5} ${h * 0.5} L${width} ${h}`} fill="none" stroke={darker} strokeWidth={1.2} />
        <Path d={`M0 ${r} L${width * 0.42} ${h * 0.62}`} stroke={darker} strokeWidth={1} />
        <Path d={`M${width} ${r} L${width * 0.58} ${h * 0.62}`} stroke={darker} strokeWidth={1} />
        {!open ? <Path d={`M0 ${r} L${width / 2} ${flapH} L${width} ${r} L${width} 0 L0 0 Z`} fill={mood.paper} stroke={darker} strokeWidth={1} /> : null}
        {open ? <Rect x={width * 0.14} y={-flapH * 0.35} width={width * 0.72} height={h * 0.5} rx={3} fill="#fffdf9" stroke={darker} strokeWidth={1} /> : null}
      </Svg>
      {!open ? (
        <View style={{ position: 'absolute', left: width / 2 - width * 0.12, top: flapH - width * 0.12, width: width * 0.24, height: width * 0.24, borderRadius: width, backgroundColor: mood.seal, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 3 }}>
          <Text style={{ fontSize: width * 0.11 }}>{mood.emoji}</Text>
        </View>
      ) : (
        <View style={{ position: 'absolute', left: 0, right: 0, top: flapH * 0.7 + h * 0.12, alignItems: 'center' }}>
          <Text style={{ fontSize: width * 0.13 }}>{mood.emoji}</Text>
        </View>
      )}
    </Animated.View>
  );
}
