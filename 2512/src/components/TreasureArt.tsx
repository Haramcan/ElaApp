import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useLoops } from '../lib/perf';
import { font } from '../lib/theme';

/** Farben der Schatzkarte – in hell und dunkel gleich, es ist ja Papier */
export const INK = '#4a2f1b';
export const SEPIA = '#8a6234';
export const RED = '#a8332a';
const HEART = 'M0 4 C-1.5 0 -8 0 -8 6 C-8 11 -2 14 0 17 C2 14 8 11 8 6 C8 0 1.5 0 0 4 Z';

/** immer gleicher Zufall, damit der Rand beim Neuzeichnen nicht wackelt */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/** Rechteck mit unregelmäßigem, eingerissenem Rand */
function ragged(w: number, h: number, inset: number, seed: number): string {
  const r = rng(seed);
  const pts: [number, number][] = [];
  const j = () => (r() - 0.5) * 5 + (r() > 0.9 ? 3.5 : 0);
  const side = (x0: number, y0: number, x1: number, y1: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(3, Math.round(len / 15));
    const nx = -(y1 - y0) / len;
    const ny = (x1 - x0) / len;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const o = i === 0 ? 4 : j();
      pts.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]);
    }
  };
  const a = inset;
  side(a, a, w - a, a);
  side(w - a, a, w - a, h - a);
  side(w - a, h - a, a, h - a);
  side(a, h - a, a, a);
  const mid = (p: [number, number], q: [number, number]) => `${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
  let d = `M${mid(pts[pts.length - 1], pts[0])}`;
  pts.forEach((p, i) => {
    d += ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[(i + 1) % pts.length])}`;
  });
  return `${d} Z`;
}

function ParchmentSvg({ w, h, seed }: { w: number; h: number; seed: number }) {
  const d = ragged(w, h, 5, seed);
  const clip = `pc${seed}-${w}-${h}`;
  const r = rng(seed + 7);
  const stains = Array.from({ length: Math.max(2, Math.round((w * h) / 60000)) }, () => ({ x: 30 + r() * (w - 60), y: 24 + r() * (h - 48), a: 16 + r() * 26, b: 10 + r() * 18 }));
  return (
    <Svg width={w} height={h}>
      <Defs>
        <ClipPath id={clip}>
          <Path d={d} />
        </ClipPath>
        <LinearGradient id="pg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#f9ecd0" />
          <Stop offset="0.55" stopColor="#f1ddb4" />
          <Stop offset="1" stopColor="#e3c58f" />
        </LinearGradient>
        <RadialGradient id="ps" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#b98a4b" stopOpacity="0.2" />
          <Stop offset="0.75" stopColor="#b98a4b" stopOpacity="0.11" />
          <Stop offset="1" stopColor="#b98a4b" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Path d={d} fill="#3a2412" opacity={0.1} transform="translate(0 3)" />
      <Path d={d} fill="url(#pg)" />
      {/* dunkler, angesengter Rand */}
      <G clipPath={`url(#${clip})`}>
        <Path d={d} fill="none" stroke="#c39a5c" strokeOpacity={0.24} strokeWidth={24} />
        <Path d={d} fill="none" stroke="#a87a40" strokeOpacity={0.32} strokeWidth={11} />
      </G>
      <Path d={d} fill="none" stroke="#8a5f2e" strokeOpacity={0.65} strokeWidth={1.2} />
      {stains.map((s, i) => (
        <Ellipse key={i} cx={s.x} cy={s.y} rx={s.a} ry={s.b} fill="url(#ps)" />
      ))}
      {/* Knicke */}
      {[1 / 3, 2 / 3].map((t) => (
        <G key={t}>
          <Line x1={w * t} y1={9} x2={w * t} y2={h - 9} stroke="#8a5f2e" strokeOpacity={0.12} strokeWidth={1} />
          <Line x1={w * t + 1.2} y1={9} x2={w * t + 1.2} y2={h - 9} stroke="#fffaf0" strokeOpacity={0.55} strokeWidth={1} />
        </G>
      ))}
    </Svg>
  );
}

/** Pergament als Hintergrund – passt sich der Größe des Inhalts an */
export function Parchment({ children, style, seed = 11 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; seed?: number }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      style={style}
      onLayout={(e) => {
        const w = Math.round(e.nativeEvent.layout.width);
        const h = Math.round(e.nativeEvent.layout.height);
        setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
      }}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {size.w > 40 && size.h > 40 ? <ParchmentSvg w={size.w} h={size.h} seed={seed} /> : null}
      </View>
      {children}
    </View>
  );
}

const cross = (x: number, y: number, r: number) => `M${x - r} ${y - r * 0.9} Q${x} ${y - r * 0.1} ${x + r} ${y + r} M${x + r * 0.95} ${y - r} Q${x + r * 0.1} ${y} ${x - r * 0.9} ${y + r * 0.95}`;

/** kleine aufgerollte Schatzkarte */
export function MapIcon({ size = 72 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.86} viewBox="0 0 120 103">
      <Defs>
        <LinearGradient id="mi" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fbefd4" />
          <Stop offset="1" stopColor="#e8cc97" />
        </LinearGradient>
        <LinearGradient id="mr" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#c08f4f" />
          <Stop offset="0.4" stopColor="#f6e3bb" />
          <Stop offset="1" stopColor="#a97a3f" />
        </LinearGradient>
      </Defs>
      <Ellipse cx="60" cy="96" rx="46" ry="5" fill="#2a180a" opacity={0.14} />
      <G transform="rotate(-4 60 50)">
        <Path d="M14 18 Q38 12 60 17 T106 16 V84 Q82 90 60 85 T14 86 Z" fill="url(#mi)" stroke="#8a5f2e" strokeWidth="1.4" />
        <Path d="M45 15 V87 M76 16 V87" stroke="#8a5f2e" strokeOpacity="0.2" strokeWidth="1.2" />
        {/* Berge, Wellen */}
        <Path d="M24 40 L31 28 L36 36 L40 30 L47 41" fill="none" stroke={SEPIA} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <Path d="M76 73 q3.5 -4 7 0 t7 0 M82 79 q3.5 -4 7 0" fill="none" stroke={SEPIA} strokeWidth="1.8" strokeLinecap="round" />
        {/* Weg zum Kreuz */}
        <Path d="M27 72 C38 56 46 78 57 64 S66 44 78 42" fill="none" stroke={INK} strokeWidth="2.8" strokeDasharray="5.5 5" strokeLinecap="round" />
        <Circle cx="27" cy="72" r="3.4" fill={INK} />
        <Path d={cross(87, 36, 7)} stroke={RED} strokeWidth="4.6" strokeLinecap="round" fill="none" />
        {/* eingerollte Kanten */}
        <Rect x="8" y="12" width="10" height="79" rx="5" fill="url(#mr)" stroke="#7d5427" strokeWidth="1.2" />
        <Rect x="102" y="10" width="10" height="79" rx="5" fill="url(#mr)" stroke="#7d5427" strokeWidth="1.2" />
      </G>
    </Svg>
  );
}

const PLANKS = '#4d2a14';
function Brass({ id }: { id: string }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <Stop offset="0" stopColor="#ffe6a3" />
      <Stop offset="0.5" stopColor="#d9a441" />
      <Stop offset="1" stopColor="#94661f" />
    </LinearGradient>
  );
}

/** Schatztruhe – zu, oder offen mit Gold */
export function ChestArt({ size = 150, open }: { size?: number; open?: boolean }) {
  return (
    <Svg width={size} height={size * 0.92} viewBox="0 0 200 184">
      <Defs>
        <LinearGradient id="cw" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#a8672f" />
          <Stop offset="1" stopColor="#6b3a19" />
        </LinearGradient>
        <LinearGradient id="cl" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#c58242" />
          <Stop offset="1" stopColor="#874c22" />
        </LinearGradient>
        <RadialGradient id="cg" cx="0.5" cy="0.6" r="0.55">
          <Stop offset="0" stopColor="#fff3c0" stopOpacity="1" />
          <Stop offset="0.5" stopColor="#ffd35c" stopOpacity="0.5" />
          <Stop offset="1" stopColor="#ffd35c" stopOpacity="0" />
        </RadialGradient>
        <Brass id="cb" />
      </Defs>
      <Ellipse cx="100" cy="172" rx="82" ry="8" fill="#1c0f06" opacity={0.2} />
      {open ? (
        <>
          <Ellipse cx="100" cy="72" rx="98" ry="70" fill="url(#cg)" />
          {/* Deckel von innen */}
          <Path d="M26 88 V42 Q26 12 60 12 H140 Q174 12 174 42 V88 Z" fill="#5a3015" stroke="#3a1d0b" strokeWidth="2.5" />
          <Path d="M36 88 V46 Q36 22 64 22 H136 Q164 22 164 46 V88 Z" fill="#3a1d0b" />
          <Path d="M36 60 H164 M38 40 H162" stroke="#5a3015" strokeWidth="2" />
          <Path d="M26 44 Q26 12 60 12 H140 Q174 12 174 44" fill="none" stroke="url(#cb)" strokeWidth="6" />
          {/* Goldberg */}
          <Path d="M32 100 Q48 72 74 74 Q88 58 108 66 Q132 62 142 80 Q160 80 168 100 Z" fill="#dda234" />
          {([[48, 90], [66, 80], [84, 73], [104, 72], [124, 75], [142, 86], [156, 94], [58, 96], [78, 90], [98, 86], [118, 88], [134, 97], [90, 99], [110, 99]] as const).map(([x, y], i) => (
            <G key={i}>
              <Ellipse cx={x} cy={y} rx="9.5" ry="7" fill="#f7cb5b" stroke="#a87421" strokeWidth="1.3" />
              <Ellipse cx={x - 1.5} cy={y - 1.5} rx="5" ry="3.2" fill="#ffe8a4" />
            </G>
          ))}
          <G transform="translate(100 48) scale(1.7)">
            <Path d={HEART} fill="#c23b52" stroke="#7e1e30" strokeWidth="1" />
            <Path d="M-5 5 Q-4.5 2.5 -2.5 2.6" stroke="#ffd0d8" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          </G>
        </>
      ) : (
        <>
          <Path d="M20 92 V62 Q20 26 58 26 H142 Q180 26 180 62 V92 Z" fill="url(#cl)" stroke={PLANKS} strokeWidth="2.5" />
          <Path d="M23 56 H177 M31 40 H169 M21 74 H179" stroke={PLANKS} strokeOpacity="0.45" strokeWidth="1.8" />
          <Path d="M34 38 Q44 30 60 30 H112" stroke="#eab77a" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <Path d="M42 30 Q50 26 58 26 V92 H42 Z M142 26 Q150 26 158 30 V92 H142 Z" fill="url(#cb)" stroke="#7a5218" strokeWidth="1.2" />
          {[46, 82].map((y) => [50, 150].map((x) => <Circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#7a5218" />))}
        </>
      )}
      {/* Kasten */}
      <Path d="M22 96 H178 V160 Q178 168 170 168 H30 Q22 168 22 160 Z" fill="url(#cw)" stroke={PLANKS} strokeWidth="2.5" />
      <Path d="M23 120 H177 M23 144 H177" stroke={PLANKS} strokeOpacity="0.5" strokeWidth="1.8" />
      <Path d="M60 108 q12 3 26 0 M112 132 q14 -3 24 0 M66 156 q14 3 30 0" stroke="#3e200e" strokeOpacity="0.35" strokeWidth="1.4" fill="none" />
      <Rect x="42" y="96" width="16" height="72" fill="url(#cb)" stroke="#7a5218" strokeWidth="1.2" />
      <Rect x="142" y="96" width="16" height="72" fill="url(#cb)" stroke="#7a5218" strokeWidth="1.2" />
      {[108, 132, 156].map((y) => [50, 150].map((x) => <Circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#7a5218" />))}
      <Rect x="17" y="89" width="166" height="11" rx="4" fill="url(#cb)" stroke="#7a5218" strokeWidth="1.2" />
      {/* Schloss mit Herz */}
      <Path d="M82 86 H118 V108 Q118 122 100 126 Q82 122 82 108 Z" fill="url(#cb)" stroke="#6b4513" strokeWidth="1.8" />
      <G transform="translate(100 95) scale(1.05)">
        <Path d={HEART} fill={open ? '#fff3c0' : '#4a2408'} />
      </G>
    </Svg>
  );
}

/** Truhe, die vor sich hin wackelt und beim Öffnen aufspringt */
export function TreasureChest({ open, size = 190 }: { open: boolean; size?: number }) {
  const bob = useSharedValue(0);
  const pop = useSharedValue(open ? 1 : 0);
  const shine = useSharedValue(0);
  const loops = useLoops();
  useEffect(() => {
    bob.set(open || !loops ? withTiming(0.5, { duration: 150 }) : withRepeat(withSequence(withDelay(700, withTiming(1, { duration: 90 })), withTiming(0, { duration: 90 }), withTiming(1, { duration: 90 }), withTiming(0.5, { duration: 120 })), -1));
    pop.set(open ? withSpring(1, { damping: 9, stiffness: 130 }) : 0);
    shine.set(open && loops ? withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.quad) }), -1, true) : open ? withTiming(0.6, { duration: 400 }) : 0);
  }, [open, bob, pop, shine, loops]);
  const wrap = useAnimatedStyle(() => ({ transform: [{ rotate: `${(bob.get() - 0.5) * 5}deg` }, { scale: 0.92 + 0.08 * (open ? pop.get() : 1) }] }));
  const rays = useAnimatedStyle(() => ({ opacity: open ? 0.45 + 0.4 * shine.get() : 0, transform: [{ scale: 0.7 + 0.3 * pop.get() }, { rotate: `${shine.get() * 9}deg` }] }));
  return (
    <View style={{ width: size * 1.3, height: size * 1.05, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -size * 0.28 }, rays]}>
        <Svg width={size * 1.4} height={size * 1.4} viewBox="-100 -100 200 200">
          <Defs>
            <RadialGradient id="tr" cx="0" cy="0" r="96" gradientUnits="userSpaceOnUse">
              <Stop offset="0.1" stopColor="#ffd76a" stopOpacity="0.75" />
              <Stop offset="1" stopColor="#ffd76a" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          {Array.from({ length: 12 }, (_, i) => (
            <Path key={i} d="M0 0 L-9 -96 L9 -96 Z" fill="url(#tr)" transform={`rotate(${i * 30})`} />
          ))}
        </Svg>
      </Animated.View>
      <Animated.View style={wrap}>
        <ChestArt size={size} open={open} />
      </Animated.View>
    </View>
  );
}

// ---------- Weg über die Karte

type P = { x: number; y: number };

/** Stationen schlängeln sich über die Karte – höchstens fünf pro Reihe */
function layout(n: number, width: number): { pts: P[]; height: number } {
  const perRow = Math.min(5, n);
  const rows = Math.ceil(n / perRow);
  const padX = 38;
  const rowH = 74;
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? n - row * perRow : perRow;
    const k = i - row * perRow;
    const t = perRow === 1 ? 0.5 : k / Math.max(1, (rows === 1 ? inRow : perRow) - 1);
    const x = padX + (row % 2 ? 1 - t : t) * (width - padX * 2);
    pts.push({ x, y: 50 + row * rowH + (k % 2 ? 24 : 0) });
  }
  return { pts, height: 74 + (rows - 1) * rowH + 36 };
}

/** weiche Kurve durch zwei Nachbarpunkte (Catmull-Rom) */
function curve(pts: P[], i: number): string {
  const p0 = pts[i - 1] ?? pts[i];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[i + 2] ?? p2;
  const c = (a: number, b: number) => (b - a) / 5;
  return `M${p1.x} ${p1.y} C${p1.x + c(p0.x, p2.x)} ${p1.y + c(p0.y, p2.y)} ${p2.x - c(p1.x, p3.x)} ${p2.y - c(p1.y, p3.y)} ${p2.x} ${p2.y}`;
}

/** Karte mit gestricheltem Weg: erledigte Stationen gestempelt, die aktuelle pulsiert, am Ende das Kreuz */
export function TreasurePath({ count, step, width, label }: { count: number; step: number; width: number; label: string }) {
  const { pts, height } = layout(count + 1, width);
  const pulse = useSharedValue(0);
  const loops = useLoops();
  useEffect(() => {
    if (!loops) return pulse.set(withTiming(0.3, { duration: 300 }));
    pulse.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1));
  }, [pulse, loops]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - pulse.get()), transform: [{ scale: 0.8 + pulse.get() * 0.9 }] }));
  const here = pts[Math.min(step, count)];
  return (
    <Parchment seed={count * 13 + 5} style={{ width, paddingBottom: 14 }}>
      <View style={{ height }}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          {/* Landschaft */}
          <G stroke={SEPIA} strokeOpacity={0.5} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <Path d={`M${width * 0.27} 30 l8 -13 l6 9 l5 -7 l8 11`} />
            <Path d={`M${width * 0.62} 28 q4 -4 8 0 t8 0 M${width * 0.62 + 7} 34 q4 -4 8 0`} />
            <Path d={`M22 ${height - 14} q4 -4 8 0 t8 0 t8 0`} />
            <Path d={`M${width - 58} ${height - 10} v-13 M${width - 58} ${height - 23} q-8 -5 -12 1 M${width - 58} ${height - 23} q8 -6 13 1 M${width - 58} ${height - 23} q-3 -8 -9 -7 M${width - 58} ${height - 23} q4 -8 9 -6`} />
          </G>
          {pts.slice(0, -1).map((_, i) => (
            <Path key={i} d={curve(pts, i)} fill="none" stroke={i < step ? RED : INK} strokeOpacity={i < step ? 0.85 : 0.5} strokeWidth={i < step ? 3 : 2.4} strokeDasharray="7 7" strokeLinecap="round" />
          ))}
          {pts.map((p, i) => {
            const goal = i === count;
            const done = i < step;
            const now = i === step;
            if (goal) {
              return (
                <G key={i}>
                  <Circle cx={p.x} cy={p.y} r={19} fill="#f1ddb4" />
                  <Path d={cross(p.x, p.y, 11)} stroke={RED} strokeWidth={6.5} strokeLinecap="round" fill="none" opacity={now ? 1 : 0.75} />
                </G>
              );
            }
            return (
              <G key={i}>
                <Circle cx={p.x} cy={p.y} r={now ? 19 : 16} fill={done ? RED : now ? '#fffaf0' : '#f1ddb4'} stroke={done ? '#7a2019' : now ? RED : SEPIA} strokeWidth={now ? 3 : 1.6} />
                {done ? <Path d={`M${p.x - 6} ${p.y + 0.5} l4.4 4.6 l8 -9.6`} stroke="#fff5e2" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : <Circle cx={p.x} cy={p.y} r={now ? 14.5 : 12.5} fill="none" stroke={now ? RED : SEPIA} strokeOpacity={0.35} strokeWidth={0.9} />}
              </G>
            );
          })}
        </Svg>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: here.x - 21, top: here.y - 21, width: 42, height: 42, borderRadius: 21, borderWidth: 2.5, borderColor: RED }, ring]} />
        {pts.slice(0, count).map((p, i) =>
          i < step ? null : (
            <View key={i} pointerEvents="none" style={{ position: 'absolute', left: p.x - 18, top: p.y - 18, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: i === step ? RED : INK, fontFamily: font.serifSemi, fontSize: i === step ? 17 : 14 }}>{i + 1}</Text>
            </View>
          ),
        )}
      </View>
      <Text style={{ color: INK, fontFamily: font.handBold, fontSize: 21, textAlign: 'center' }}>{label}</Text>
    </Parchment>
  );
}

// ---------- Kompass

/** Zifferblatt im Messingring – dreht sich mit dem Handy, die Nadel zeigt zum Versteck */
export function CompassDial({ size = 210, children }: { size?: number; children?: React.ReactNode }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="-110 -110 220 220">
        <Defs>
          <LinearGradient id="kb" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#ffe9b0" />
            <Stop offset="0.35" stopColor="#c98f35" />
            <Stop offset="0.65" stopColor="#f0c66a" />
            <Stop offset="1" stopColor="#87591a" />
          </LinearGradient>
          <RadialGradient id="kf" cx="0.45" cy="0.4" r="0.7">
            <Stop offset="0" stopColor="#fdf4df" />
            <Stop offset="1" stopColor="#e6cb97" />
          </RadialGradient>
        </Defs>
        <Circle r="107" cy="1.5" fill="#1c0f06" opacity={0.16} />
        <Circle r="105" fill="url(#kb)" />
        <Circle r="93" fill="#7a5218" />
        <Circle r="91" fill="url(#kf)" />
      </Svg>
      <View style={StyleSheet.absoluteFill}>{children}</View>
    </View>
  );
}

const DIRS = [['N', 0], ['O', 90], ['S', 180], ['W', 270]] as const;

/** drehender Teil: Striche, Himmelsrichtungen, Windrose */
export function CompassRose({ size = 210 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="-110 -110 220 220">
        {Array.from({ length: 72 }, (_, i) => (
          <Line key={i} x1={0} y1={-88} x2={0} y2={i % 18 === 0 ? -80 : i % 6 === 0 ? -80 : -84} stroke={INK} strokeOpacity={i % 6 === 0 ? 0.8 : 0.4} strokeWidth={i % 6 === 0 ? 1.6 : 0.9} transform={`rotate(${i * 5})`} />
        ))}
        <Circle r="46" fill="none" stroke={SEPIA} strokeOpacity="0.45" strokeWidth="1" />
        <Circle r="42" fill="none" stroke={SEPIA} strokeOpacity="0.3" strokeWidth="0.8" />
        {[45, 135, 225, 315].map((a) => (
          <G key={a} transform={`rotate(${a})`}>
            <Path d="M0 -40 L6 -6 L0 0 Z" fill="#c9a468" />
            <Path d="M0 -40 L-6 -6 L0 0 Z" fill="#a67a3d" />
          </G>
        ))}
        {[0, 90, 180, 270].map((a) => (
          <G key={a} transform={`rotate(${a})`}>
            <Path d="M0 -56 L8 -8 L0 0 Z" fill={SEPIA} fillOpacity="0.85" />
            <Path d="M0 -56 L-8 -8 L0 0 Z" fill="#c9a468" />
          </G>
        ))}
      </Svg>
      {DIRS.map(([d, a]) => (
        <View key={d} pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', transform: [{ rotate: `${a}deg` }] }]}>
          <Text style={{ marginTop: size * 0.148, color: d === 'N' ? RED : INK, fontFamily: font.serifSemi, fontSize: size * 0.076, lineHeight: size * 0.095 }}>{d}</Text>
        </View>
      ))}
    </View>
  );
}

/** Nadel zum Versteck, mit dem Kreuz am Rand */
export function CompassNeedle({ size = 210, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="-110 -110 220 220">
      <G opacity={0.18} transform="translate(2 4)">
        <Path d="M0 -84 L13 0 L0 34 L-13 0 Z" fill="#1c0f06" />
      </G>
      <Path d="M0 -84 L13 0 L0 0 Z" fill={color} />
      <Path d="M0 -84 L-13 0 L0 0 Z" fill={color} />
      <Path d="M0 -84 L-13 0 L0 0 Z" fill="#fff" fillOpacity={0.28} />
      <Path d="M0 34 L13 0 L0 0 Z" fill="#6d563c" />
      <Path d="M0 34 L-13 0 L0 0 Z" fill="#8d7352" />
      <Circle r="8" fill="#d9a441" stroke="#7a5218" strokeWidth="1.5" />
      <Circle r="3" fill="#7a5218" />
      <Path d={cross(0, -99, 5)} stroke={RED} strokeWidth={3.6} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** großes Kreuz – angekommen */
export function CrossMark({ size = 210 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="-110 -110 220 220">
      <Circle r="70" fill="none" stroke={SEPIA} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="7 7" />
      <Path d={cross(0, 0, 38)} stroke={RED} strokeWidth={18} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** Messing-Plakette mit Symbol (Pause, Schloss, Sanduhr) */
export function Medal({ size = 84, children }: { size?: number; children: React.ReactNode }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="-50 -50 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <Brass id="mb" />
          <LinearGradient id="mf" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#fbefd4" />
            <Stop offset="1" stopColor="#e6cb97" />
          </LinearGradient>
        </Defs>
        <Circle r="47" cy="1.5" fill="#1c0f06" opacity={0.14} />
        <Circle r="46" fill="url(#mb)" />
        <Circle r="38.5" fill="url(#mf)" stroke="#7a5218" strokeWidth="1.2" />
      </Svg>
      {children}
    </View>
  );
}
