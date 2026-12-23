import React from 'react';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

const SHELL = 'M50 6 C72 6 88 42 88 70 C88 95 71 112 50 112 C29 112 12 95 12 70 C12 42 28 6 50 6 Z';
const heart = (x: number, y: number, s: number) => `M${x} ${y + 4 * s} C${x - 1.5 * s} ${y} ${x - 8 * s} ${y} ${x - 8 * s} ${y + 6 * s} C${x - 8 * s} ${y + 11 * s} ${x - 2 * s} ${y + 14 * s} ${x} ${y + 17 * s} C${x + 2 * s} ${y + 14 * s} ${x + 8 * s} ${y + 11 * s} ${x + 8 * s} ${y + 6 * s} C${x + 8 * s} ${y} ${x + 1.5 * s} ${y} ${x} ${y + 4 * s} Z`;

/** verziertes Ei in der Akzentfarbe – bekommt Risse, je mehr entdeckt ist (0–1) */
export function EggArt({ size = 92, color, soft, progress = 0 }: { size?: number; color: string; soft: string; progress?: number }) {
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 100 120">
      <Defs>
        <ClipPath id="ec">
          <Path d={SHELL} />
        </ClipPath>
        <LinearGradient id="eb" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fffaf2" />
          <Stop offset="1" stopColor="#eadccb" />
        </LinearGradient>
        <RadialGradient id="es" cx="0.36" cy="0.28" r="0.8">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="1" stopColor="#3a1d16" stopOpacity="0.24" />
        </RadialGradient>
      </Defs>
      <Ellipse cx="50" cy="114" rx="27" ry="4" fill="#1c0f06" opacity={0.18} />
      <Path d={SHELL} fill="url(#eb)" />
      <G clipPath="url(#ec)">
        <Rect x="0" y="44" width="100" height="36" fill={color} />
        <Path d="M4 44 q6 -8 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0" fill={color} />
        <Path d="M4 80 q6 8 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0" fill={color} />
        <Path d="M0 50.5 H100 M0 73.5 H100" stroke={soft} strokeWidth="1.6" strokeDasharray="1 5" strokeLinecap="round" />
        {[26, 50, 74].map((x) => (
          <Path key={x} d={heart(x, 53.5, 0.95)} fill={soft} />
        ))}
        <Path d="M0 28 L10 20 L20 28 L30 20 L40 28 L50 20 L60 28 L70 20 L80 28 L90 20 L100 28" fill="none" stroke={color} strokeOpacity="0.7" strokeWidth="2.6" strokeLinejoin="round" />
        <Path d="M0 96 L10 90 L20 96 L30 90 L40 96 L50 90 L60 96 L70 90 L80 96 L90 90 L100 96" fill="none" stroke={color} strokeOpacity="0.7" strokeWidth="2.6" strokeLinejoin="round" />
        <Path d={SHELL} fill="url(#es)" />
        {progress > 0 ? <Path d="M61 8 L55 20 L64 29 L57 40" fill="none" stroke="#4a2f28" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {progress >= 0.5 ? <Path d="M57 40 L66 50 L60 60 M64 29 L74 34" fill="none" stroke="#4a2f28" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {progress >= 1 ? <Path d="M57 40 L45 47 L49 58 M55 20 L43 25 L38 36" fill="none" stroke="#4a2f28" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /> : null}
      </G>
    </Svg>
  );
}

/** noch nicht gefunden: nur der Umriss */
export function EggOutline({ size = 30, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 100 120">
      <Path d={SHELL} fill={color} fillOpacity={0.14} stroke={color} strokeWidth="5" strokeDasharray="11 9" strokeLinecap="round" />
      <Path d="M38 50 Q38 36 50.5 36 Q63 36 63 48 Q63 57 51 63 V71" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <Ellipse cx="51" cy="85" rx="4.6" ry="4.6" fill={color} />
    </Svg>
  );
}
