import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../lib/theme';

/**
 * Soft, blurred colour light behind every screen. The translucent glass cards
 * sit on top of it – that is what gives the app its calm "frosted glass" look.
 */
export function Ambient({ soft }: { soft?: boolean }) {
  const { colors, isDark } = useTheme();
  // unique gradient ids: several screens can be mounted at the same time
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const k = isDark ? 1.25 : 1;
  const third = isDark ? '#a855f7' : '#f59e0b';
  // "soft" is used below a navigation header: the top edge stays plain so the header blends in
  const blobs = soft
    ? [
        { key: 'a', color: colors.primary, cx: '0%', cy: '62%', r: '58%', o: 0.16 * k },
        { key: 'b', color: colors.water, cx: '100%', cy: '58%', r: '55%', o: 0.12 * k },
        { key: 'c', color: third, cx: '40%', cy: '110%', r: '60%', o: 0.1 * k },
      ]
    : [
        { key: 'a', color: colors.primary, cx: '8%', cy: '2%', r: '75%', o: 0.26 * k },
        { key: 'b', color: colors.water, cx: '100%', cy: '30%', r: '70%', o: 0.18 * k },
        { key: 'c', color: third, cx: '15%', cy: '100%', r: '75%', o: 0.13 * k },
      ];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          {blobs.map((b) => (
            <RadialGradient key={b.key} id={`${id}${b.key}`} cx={b.cx} cy={b.cy} rx={b.r} ry={b.r} fx={b.cx} fy={b.cy}>
              <Stop offset="0" stopColor={b.color} stopOpacity={b.o} />
              <Stop offset="0.55" stopColor={b.color} stopOpacity={b.o * 0.35} />
              <Stop offset="1" stopColor={b.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {blobs.map((b) => (
          <Rect key={b.key} x="0" y="0" width="100%" height="100%" fill={`url(#${id}${b.key})`} />
        ))}
      </Svg>
    </View>
  );
}
