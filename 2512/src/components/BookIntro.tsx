import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, Path, RadialGradient, Rect, Stop, SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { photoUri } from '../lib/storage';
import { font } from '../lib/theme';
import { LANDSCAPE, PEDESTAL, PILLAR_L, PILLAR_R, WING_L, WING_R } from './intros/flyArt';
import { useBookPhotos, type BookPhotos, type BookSlot } from './intros/useBookPhotos';

// The scene is drawn on a 390 × 844 stage (like the design canvas) and scaled to cover the screen.
const SW = 390;
const SH = 844;
/** moments of the timeline (seconds) – enough time to look at your photos on each page */
const T = {
  cover: 5.0,
  page1: 7.9,
  page2: 10.0,
  dive: 11.5,
  fade: 12.6,
};
/** total length in seconds – the last 0.7 s fade into the app */
const END = T.fade + 0.7;

/** where a tap jumps to: gate open → in front of the pedestal → book arrived → first page → second page → polaroid → into the app */
const STOPS = [2.4, 3.6, 5.0, T.cover + 1.05, T.page1 + 0.75, T.page2 + 0.75, END];

const ease = {
  gate: Easing.bezierFn(0.55, 0.05, 0.25, 1),
  walk: Easing.bezierFn(0.4, 0, 0.3, 1),
  near: Easing.bezierFn(0.45, 0, 0.35, 1),
  fly: Easing.bezierFn(0.35, 0, 0.2, 1),
  dive: Easing.bezierFn(0.5, 0, 0.3, 1),
  turn: Easing.bezierFn(0.6, 0.05, 0.3, 1),
  page: Easing.bezierFn(0.5, 0, 0.4, 1),
  out: Easing.bezierFn(0, 0, 0.58, 1),
};

/** progress 0…1 of a part of the timeline that starts at `start` and lasts `dur` seconds */
function seg(t: number, start: number, dur: number, fn?: (x: number) => number) {
  'worklet';
  const p = Math.min(1, Math.max(0, (t - start) / dur));
  return fn ? fn(p) : p;
}

/** a drawing rendered at `res`× resolution and scaled down, so it stays sharp when the camera zooms in */
const Art = memo(function Art({ xml, w, h, res = 1 }: { xml: string; w: number; h: number; res?: number }) {
  if (res === 1) return <SvgXml xml={xml} width={w} height={h} />;
  return (
    <View style={{ width: w, height: h }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: w * res, height: h * res, transformOrigin: [0, 0, 0], transform: [{ scale: 1 / res }] }}>
        <SvgXml xml={xml} width={w * res} height={h * res} />
      </View>
    </View>
  );
});

const cover: ViewStyle = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 };
const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: SW, height: SH };

/** soft light / shadow ellipse drawn with a radial gradient */
function Glow({ id, color, opacity, cx = '50%', cy = '50%', r = '50%', inverse }: { id: string; color: string; opacity: number; cx?: string; cy?: string; r?: string; inverse?: boolean }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx={cx} cy={cy} r={r}>
          <Stop offset="0" stopColor={color} stopOpacity={inverse ? 0 : opacity} />
          <Stop offset={inverse ? '0.55' : '0.35'} stopColor={color} stopOpacity={inverse ? 0 : opacity * 0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={inverse ? opacity : 0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

// ---------------------------------------------------------------- the album
// The album is laid out at Z× its size and scaled down, so it stays sharp when the camera flies close.
const Z = 3;
/** the polaroid page is laid out even bigger, because the camera ends inside it */
const ZP = 7;

const CORNER = '#3A2E2C';
function Corners() {
  const c = 14 * Z;
  const o = -4 * Z;
  const base = { position: 'absolute' as const, width: 0, height: 0 };
  return (
    <>
      <View style={[base, { left: o, top: o, borderLeftWidth: c, borderLeftColor: CORNER, borderBottomWidth: c, borderBottomColor: 'transparent' }]} />
      <View style={[base, { right: o, top: o, borderRightWidth: c, borderRightColor: CORNER, borderBottomWidth: c, borderBottomColor: 'transparent' }]} />
      <View style={[base, { left: o, bottom: o, borderLeftWidth: c, borderLeftColor: CORNER, borderTopWidth: c, borderTopColor: 'transparent' }]} />
      <View style={[base, { right: o, bottom: o, borderRightWidth: c, borderRightColor: CORNER, borderTopWidth: c, borderTopColor: 'transparent' }]} />
    </>
  );
}

/** a photo in the album – decoded at the album's enlarged layout size, so it stays sharp up close */
function Photo({ name }: { name: string }) {
  return <Image source={{ uri: photoUri(name) }} style={StyleSheet.absoluteFill} contentFit="cover" />;
}

/** one photo glued into the album with black photo corners (sizes in album units) */
function Snap({ x, y, w, h, rot, slot, colors, caption }: { x: number; y: number; w: number; h: number; rot: number; slot: BookSlot; colors: [string, string]; caption?: boolean }) {
  return (
    <View style={{ position: 'absolute', left: x * Z, top: y * Z, width: w * Z, height: h * Z, transform: [{ rotate: `${rot}deg` }], shadowColor: '#3C281E', shadowOpacity: 0.2, shadowRadius: 5 * Z, shadowOffset: { width: 0, height: 3 * Z }, elevation: 3 * Z, backgroundColor: colors[1] }}>
      {slot.photo ? <Photo name={slot.photo} /> : <LinearGradient colors={colors} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />}
      <Corners />
      {caption && slot.caption ? (
        <Text numberOfLines={1} style={{ position: 'absolute', left: -20 * Z, right: -20 * Z, bottom: -22 * Z, textAlign: 'center', fontFamily: font.serifItalic, fontSize: 13 * Z, color: '#5A4A44' }}>
          {slot.caption}
        </Text>
      ) : null}
    </View>
  );
}

function Paper({ children }: { children?: React.ReactNode }) {
  return (
    <View style={{ ...cover, borderTopLeftRadius: 2 * Z, borderBottomLeftRadius: 2 * Z, borderTopRightRadius: 8 * Z, borderBottomRightRadius: 8 * Z, backgroundColor: '#FBF6EE', borderWidth: Z, borderColor: '#E6DACB', overflow: 'hidden' }}>
      <LinearGradient colors={['#E3D6C4', '#FBF6EE']} start={{ x: 0, y: 0 }} end={{ x: 0.09, y: 0 }} style={StyleSheet.absoluteFill} />
      {children}
    </View>
  );
}

const HEART = 'M12 21 C5 15 1 11.5 1 7 A5.5 5.5 0 0 1 12 4.4 A5.5 5.5 0 0 1 23 7 C23 11.5 19 15 12 21Z';
const FRAME_CORNER = 'M1 21 V1 H21 M5 21 V5 H21 M1 1 L8 8';
const GOLD = '#EBCD96';

function Cover() {
  return (
    <View style={{ ...cover, borderTopLeftRadius: 2 * Z, borderBottomLeftRadius: 2 * Z, borderTopRightRadius: 9 * Z, borderBottomRightRadius: 9 * Z, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 10 * Z }}>
      <LinearGradient colors={['#B85A6F', '#8E3F52']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(0,0,0,0.32)', 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.08, y: 0 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', left: 16 * Z, right: 16 * Z, top: 16 * Z, bottom: 16 * Z, borderWidth: 1.5 * Z, borderColor: 'rgba(235,205,150,0.75)', borderRadius: 3 * Z }} />
      <View style={{ position: 'absolute', left: 22 * Z, right: 22 * Z, top: 22 * Z, bottom: 22 * Z, borderWidth: 0.8 * Z, borderColor: 'rgba(235,205,150,0.55)', borderRadius: 2 * Z }} />
      <Svg width={22 * Z} height={22 * Z} viewBox="0 0 22 22" style={{ position: 'absolute', left: 16 * Z, top: 16 * Z }}>
        <Path d={FRAME_CORNER} stroke={GOLD} strokeWidth={1} fill="none" />
      </Svg>
      <Svg width={22 * Z} height={22 * Z} viewBox="0 0 22 22" style={{ position: 'absolute', right: 16 * Z, bottom: 16 * Z, transform: [{ rotate: '180deg' }] }}>
        <Path d={FRAME_CORNER} stroke={GOLD} strokeWidth={1} fill="none" />
      </Svg>
      <Svg width={36 * Z} height={32 * Z} viewBox="0 0 24 22">
        <Path d={HEART} fill="none" stroke={GOLD} strokeWidth={1.3} />
        <Path d="M12 17 C7 13 4.5 10.5 4.5 7.5" fill="none" stroke={GOLD} strokeWidth={0.6} />
      </Svg>
      <Text style={{ fontFamily: font.serifItalic, fontSize: 46 * Z, color: '#EED39E', letterSpacing: 2 * Z, textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: Z }, textShadowRadius: 0 }}>2512</Text>
      <View style={{ width: 60 * Z, height: Z, backgroundColor: 'rgba(235,205,150,0.7)' }} />
      <Text style={{ fontFamily: font.sans, fontSize: 9 * Z, letterSpacing: 3.5 * Z, color: 'rgba(238,211,158,0.9)' }}>UNSERE GESCHICHTE</Text>
    </View>
  );
}

/** a leaf that turns over its left edge between `start` and `start + dur` */
function Leaf({ t, start, dur, fn, children }: { t: SharedValue<number>; start: number; dur: number; fn: (x: number) => number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 1300 * Z }, { rotateY: `${-174 * seg(t.get(), start, dur, fn)}deg` }],
  }));
  return <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'left center', backfaceVisibility: 'hidden' }, style]}>{children}</Animated.View>;
}

function Album({ t, photos }: { t: SharedValue<number>; photos: BookPhotos }) {
  const [p0, p1, p2, p3, p4, p5] = photos.pages;
  const ribbon = useAnimatedStyle(() => ({ opacity: 1 - seg(t.get(), T.cover, 0.4) }));
  return (
    <View style={{ position: 'absolute', left: 70, top: 250, width: 250, height: 330 }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: 250 * Z, height: 330 * Z, transformOrigin: [0, 0, 0], transform: [{ scale: 1 / Z }] }}>
        {/* page block */}
        <View style={{ position: 'absolute', left: 6 * Z, right: -6 * Z, top: 6 * Z, bottom: -8 * Z, borderTopRightRadius: 8 * Z, borderBottomRightRadius: 8 * Z, backgroundColor: '#E6DACA', borderRightWidth: 2 * Z, borderBottomWidth: 2 * Z, borderColor: '#D3C4B0', shadowColor: '#321E19', shadowOpacity: 0.35, shadowRadius: 15 * Z, shadowOffset: { width: 0, height: 18 * Z }, elevation: 12 }} />
        <View style={{ position: 'absolute', left: 3 * Z, right: -3 * Z, top: 3 * Z, bottom: -4 * Z, borderTopRightRadius: 8 * Z, borderBottomRightRadius: 8 * Z, backgroundColor: '#F1E8DB', borderRightWidth: Z, borderBottomWidth: Z, borderColor: '#DCCFBD' }} />

        {/* last page: the polaroid the camera flies into */}
        <Paper>
          {/* drawn even larger: the camera flies right into it */}
          <View style={{ position: 'absolute', left: 0, top: 0, width: 250 * ZP, height: 330 * ZP, transformOrigin: [0, 0, 0], transform: [{ scale: Z / ZP }] }}>
            <View style={{ position: 'absolute', left: 40 * ZP, top: 34 * ZP, width: 170 * ZP, height: 204 * ZP, backgroundColor: '#FFFDFA', transform: [{ rotate: '-3deg' }], shadowColor: '#3C281E', shadowOpacity: 0.22, shadowRadius: 7 * ZP, shadowOffset: { width: 0, height: 6 * ZP }, elevation: 8 }}>
              <View style={{ position: 'absolute', left: 10 * ZP, top: 10 * ZP, right: 10 * ZP, height: 150 * ZP, overflow: 'hidden' }}>
                {photos.polaroid.photo ? <Photo name={photos.polaroid.photo} /> : <LinearGradient colors={['#F3C9B5', '#E5A9A2', '#8C8DA6']} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={StyleSheet.absoluteFill} />}
              </View>
              <Text numberOfLines={1} style={{ position: 'absolute', left: 8 * ZP, right: 8 * ZP, bottom: 11 * ZP, textAlign: 'center', fontFamily: font.serifItalic, fontSize: 16 * ZP, color: '#4A3F3C' }}>
                {photos.polaroid.caption}
              </Text>
              <View style={{ position: 'absolute', left: 58 * ZP, top: -9 * ZP, width: 56 * ZP, height: 16 * ZP, backgroundColor: 'rgba(226,212,192,0.8)', transform: [{ rotate: '3deg' }] }} />
            </View>
            {photos.polaroid.date ? (
              <Text style={{ position: 'absolute', left: 0, right: 0, bottom: 30 * ZP, textAlign: 'center', fontFamily: font.serifItalic, fontSize: 14 * ZP, color: '#8C7F78' }}>{photos.polaroid.date}</Text>
            ) : null}
            <Svg width={34 * ZP} height={30 * ZP} viewBox="0 0 34 30" style={{ position: 'absolute', right: 26 * ZP, bottom: 58 * ZP }}>
              <Path d="M17 27 C8 20 3 15 3 9 A6.5 6.5 0 0 1 17 6 A6.5 6.5 0 0 1 31 9 C31 15 26 20 17 27Z" fill="none" stroke="#C8637A" strokeWidth={1.3} strokeDasharray="2 2" />
            </Svg>
          </View>
        </Paper>

        <Leaf t={t} start={T.page2} dur={0.75} fn={ease.page}>
          <Paper>
            <Snap x={30} y={36} w={92} h={120} rot={2} slot={p3} colors={['#F3E1C8', '#C9A07A']} />
            <Snap x={132} y={30} w={92} h={92} rot={-4} slot={p4} colors={['#D8CDE6', '#9A8FB0']} caption />
            <Snap x={60} y={190} w={140} h={96} rot={3} slot={p5} colors={['#F7E1D6', '#D47F8F']} caption />
          </Paper>
        </Leaf>
        <Leaf t={t} start={T.page1} dur={0.75} fn={ease.page}>
          <Paper>
            <Snap x={26} y={30} w={110} h={86} rot={-3} slot={p0} colors={['#C9D6C3', '#7F946F']} caption />
            <Snap x={140} y={50} w={86} h={110} rot={4} slot={p1} colors={['#F2D3C0', '#D9939F']} />
            <Snap x={40} y={170} w={170} h={110} rot={-1} slot={p2} colors={['#BFD3E0', '#EAD7BE']} caption />
          </Paper>
        </Leaf>
        <Leaf t={t} start={T.cover} dur={1.05} fn={ease.turn}>
          <Cover />
        </Leaf>
        <Animated.View style={[{ position: 'absolute', left: 196 * Z, top: -4 * Z, width: 12 * Z, height: 362 * Z }, ribbon]}>
          <LinearGradient colors={['#B3824E', '#E3BA82', '#B3824E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- butterflies & hearts

const WING = 'M44 28 C36 4 14 -4 4 6 C-3 14 6 26 20 30 C8 34 2 46 10 56 C18 64 34 52 44 34Z';

function Wing({ flap, mirror, c1, c2, id }: { flap: SharedValue<number>; mirror?: boolean; c1: string; c2: string; id: string }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - 0.75 * flap.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: mirror ? 23 : 0, top: 0, width: 23, height: 31, transformOrigin: mirror ? '0% 60%' : '100% 60%' }, style]}>
      <Svg width={23} height={31} viewBox="0 0 46 62" style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}>
        <Defs>
          <RadialGradient id={id} cx="80%" cy="45%" r="90%">
            <Stop offset="0" stopColor={c1} />
            <Stop offset="0.6" stopColor={c2} />
            <Stop offset="1" stopColor="#8E3F52" />
          </RadialGradient>
        </Defs>
        <Path d={WING} fill={`url(#${id})`} stroke="#5A2E38" strokeWidth={1.4} />
        <Ellipse cx={12} cy={12} rx={2.6} ry={2.6} fill="#FFF6EC" />
        <Ellipse cx={14} cy={52} rx={2} ry={2} fill="#FFF6EC" />
      </Svg>
    </Animated.View>
  );
}

type Path5 = { x: number[]; y: number[]; s: number[]; r: number[] };
const B1: Path5 = { x: [-60, -150, 20, 150, 230], y: [140, -40, -210, -60, -300], s: [0.5, 0.9, 1, 0.9, 0.7], r: [0, -15, 10, 20, 30] };
const B2: Path5 = { x: [60, 160, -20, -160, -240], y: [160, 40, -160, -20, -260], s: [0.4, 0.8, 0.85, 0.8, 0.6], r: [0, 12, -10, -20, -30] };

function Butterfly({ t, flap, start, dur, path, stops, size, c1, c2, id }: { t: SharedValue<number>; flap: SharedValue<number>; start: number; dur: number; path: Path5; stops: number[]; size: number; c1: string; c2: string; id: string }) {
  const style = useAnimatedStyle(() => {
    const p = seg(t.get(), start, dur);
    const e = 0.5 - 0.5 * Math.cos(Math.PI * p); // soft start and end
    return {
      opacity: interpolate(p, [0, 0.1, 0.92, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: interpolate(e, stops, path.x) },
        { translateY: interpolate(e, stops, path.y) },
        { rotate: `${interpolate(e, stops, path.r)}deg` },
        { scale: size * interpolate(e, stops, path.s) },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 172, top: 400, width: 46, height: 32 }, style]}>
      <Wing flap={flap} c1={c1} c2={c2} id={`${id}l`} />
      <Wing flap={flap} c1={c1} c2={c2} id={`${id}r`} mirror />
      <View style={{ position: 'absolute', left: 21.5, top: 6, width: 3, height: 20, borderRadius: 2, backgroundColor: '#4A2A32' }} />
    </Animated.View>
  );
}

const HEARTS: [number, number, number, number, string][] = [
  [60, 520, 4.3, 12, '#E8A9B5'],
  [318, 470, 4.55, 10, '#F2C9D1'],
  [90, 300, 4.8, 9, '#D9939F'],
  [300, 330, 5.05, 13, '#E8A9B5'],
  [40, 410, 5.3, 8, '#F2C9D1'],
  [332, 560, 5.5, 9, '#D9939F'],
  // a few more whenever a page turns
  [36, 600, 7.9, 10, '#E8A9B5'],
  [340, 380, 8.2, 11, '#F2C9D1'],
  [46, 330, 10.0, 9, '#D9939F'],
  [330, 610, 10.3, 12, '#E8A9B5'],
];

function FloatHeart({ t, x, y, at, size, color }: { t: SharedValue<number>; x: number; y: number; at: number; size: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const p = seg(t.get(), at, 1.8, ease.out);
    return {
      opacity: t.get() < at ? 0 : interpolate(p, [0, 0.2, 1], [0, 0.95, 0]),
      transform: [{ translateY: -70 * p }, { scale: 0.5 + 0.6 * p }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y }, style]}>
      <Svg width={size} height={size} viewBox="0 0 24 22">
        <Path d={HEART} fill={color} />
      </Svg>
    </Animated.View>
  );
}

// ---------------------------------------------------------------- the scene

/** opening animation: through the garden gate, the album lifts off its pedestal, flies to you, opens – into your polaroid */
export function BookIntro({ onDone }: { onDone?: () => void } = {}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const photos = useBookPhotos();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);
  const t = useSharedValue(0);
  const flap = useSharedValue(0);

  /** plays from `from` to the end in real time */
  const playRest = (from: number) =>
    withTiming(END, { duration: Math.max(0, (END - from) * 1000), easing: Easing.linear }, (finished) => {
      if (finished) scheduleOnRN(setDone, true);
    });

  useEffect(() => {
    t.set(playRest(0));
    flap.set(withRepeat(withTiming(1, { duration: 130, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [t, flap]);

  // a tap glides quickly to the next part of the story, then it plays on normally – nothing is cut off
  const goal = useRef({ to: 0, until: 0 });
  const skip = () => {
    const now = Date.now();
    const from = now < goal.current.until ? goal.current.to : t.get();
    const to = STOPS.find((s) => s > from + 0.05) ?? END;
    const dur = Math.min(900, Math.max(450, (to - t.get()) * 260));
    goal.current = { to, until: now + dur };
    t.set(withSequence(withTiming(to, { duration: dur, easing: Easing.inOut(Easing.cubic) }), playRest(to)));
  };

  // holding the finger down plays everything three times as fast
  const fast = useRef(false);
  const speedUp = () => {
    fast.current = true;
    const v = t.get();
    t.set(withTiming(END, { duration: Math.max(0, ((END - v) * 1000) / 3), easing: Easing.linear }, (finished) => {
      if (finished) scheduleOnRN(setDone, true);
    }));
  };
  const release = () => {
    if (!fast.current) return;
    fast.current = false;
    t.set(playRest(t.get()));
  };
  // "Überspringen": glides to the end in a moment instead of cutting off
  const skipAll = () => {
    fast.current = false;
    t.set(withTiming(END, { duration: Math.min(1200, Math.max(500, (END - t.get()) * 120)), easing: Easing.inOut(Easing.cubic) }, (finished) => {
      if (finished) scheduleOnRN(setDone, true);
    }));
  };
  const hint = useAnimatedStyle(() => ({ opacity: seg(t.get(), 0.6, 0.6) * (1 - seg(t.get(), 4.5, 0.8)) }));
  const skipBtn = useAnimatedStyle(() => ({ opacity: seg(t.get(), 0.4, 0.6) * (1 - seg(t.get(), T.fade - 0.6, 0.5)) }));

  const k = Math.max(width / SW, height / SH);

  const root = useAnimatedStyle(() => ({ opacity: 1 - seg(t.get(), T.fade, 0.7) }));
  // camera: a few soft steps while walking
  const bob = useAnimatedStyle(() => {
    const p = seg(t.get(), 2.05, 2.2);
    return { transform: [{ translateY: -2.5 + 2.5 * Math.cos(p * Math.PI * 4) }] };
  });
  const far = useAnimatedStyle(() => {
    const v = t.get();
    return { transform: [{ scale: 1 + 0.22 * seg(v, 2, 1.6, ease.walk) + 0.48 * seg(v, T.dive, 1.2, ease.dive) }] };
  });
  const light = useAnimatedStyle(() => ({ opacity: 0.55 * seg(t.get(), 1.2, 2.2) }));
  const ped = useAnimatedStyle(() => ({ transform: [{ scale: 0.12 + 0.18 * seg(t.get(), 2, 1.6, ease.walk) }] }));
  // you walk through the gate: it grows past you and dissolves before it would look blurry
  const near = useAnimatedStyle(() => {
    const p = seg(t.get(), 2, 1.6, ease.near);
    return { opacity: 1 - seg(p, 0.35, 0.4), transform: [{ scale: 1 + 5.5 * p }] };
  });
  const leftWing = useAnimatedStyle(() => ({ transform: [{ perspective: 1100 }, { rotateY: `${-112 * seg(t.get(), 0.6, 1.8, ease.gate)}deg` }] }));
  const rightWing = useAnimatedStyle(() => ({ transform: [{ perspective: 1100 }, { rotateY: `${112 * seg(t.get(), 0.6, 1.8, ease.gate)}deg` }] }));
  const dive = useAnimatedStyle(() => {
    const p = seg(t.get(), T.dive, 1.3, ease.dive);
    return { transform: [{ scale: 1 + 4.2 * p }, { rotate: `${3 * p}deg` }] };
  });
  const book = useAnimatedStyle(() => {
    const v = t.get();
    let y: number;
    let s: number;
    let r = 0;
    if (v < 3.6) {
      // carried along with the pedestal while you walk in
      const w = seg(v, 2, 1.6, ease.walk);
      y = 127.6 - 26.1 * w;
      s = 0.12 + 0.18 * w;
    } else {
      // lifts off and flies to you, then hovers gently
      const f = seg(v, 3.6, 1.5, ease.fly);
      y = interpolate(f, [0, 0.22, 0.6, 1], [101.5, 70, -14, 0]);
      s = interpolate(f, [0, 0.22, 0.6, 1], [0.3, 0.34, 0.86, 1]);
      r = interpolate(f, [0, 0.22, 0.6, 1], [0, -3, 4, 0]);
      if (v > 5.1) y -= 3 - 3 * Math.cos(((v - 5.1) / 2.4) * Math.PI);
      // while the pages turn the camera comes a little closer, so the photos are easy to see
      s *= 1 + 0.14 * seg(v, T.cover + 0.6, 1.2, ease.walk);
      y += 10 * seg(v, T.cover + 0.6, 1.2, ease.walk);
    }
    return { transform: [{ translateY: y }, { scale: s }, { rotate: `${r}deg` }] };
  });
  const glow = useAnimatedStyle(() => ({ opacity: seg(t.get(), 3.4, 1.2) }));

  if (done) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#F6F2EC', overflow: 'hidden' }, root]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={skip} onLongPress={speedUp} delayLongPress={280} onPressOut={release} accessibilityLabel="Weiter">
        <View style={{ position: 'absolute', left: (width - SW) / 2, top: (height - SH) / 2, width: SW, height: SH, transform: [{ scale: k }] }}>
          <Animated.View style={[fill, bob]}>
            <Animated.View style={[fill, { transformOrigin: [195, 560, 0] }, far]}>
              {photos.gate ? (
                <>
                  <Image source={{ uri: photoUri(photos.gate) }} style={StyleSheet.absoluteFill} contentFit="cover" allowDownscaling={false} />
                  <LinearGradient colors={['rgba(246,221,203,0.35)', 'rgba(246,221,203,0)', 'rgba(70,90,60,0)', 'rgba(70,90,60,0.55)']} locations={[0, 0.35, 0.6, 1]} style={StyleSheet.absoluteFill} />
                </>
              ) : (
                <Art xml={LANDSCAPE} w={SW} h={SH} res={Platform.OS === 'ios' ? 1.8 : 1.5} />
              )}
              <Animated.View style={[StyleSheet.absoluteFill, light]}>
                <Glow id="bi-light" color="#FFEFD6" opacity={0.9} cy="60%" r="62%" />
              </Animated.View>
            </Animated.View>

            <Animated.View style={[fill, { transformOrigin: [195, 560, 0] }, ped]}>
              <Art xml={PEDESTAL} w={SW} h={900} />
            </Animated.View>

            <Animated.View style={[fill, { transformOrigin: [195, 370, 0] }, dive]}>
              <Animated.View style={[fill, { transformOrigin: [195, 415, 0] }, book]}>
                <Animated.View style={[{ position: 'absolute', left: 20, top: 200, width: 350, height: 430 }, glow]}>
                  <Glow id="bi-glow" color="#FFECC8" opacity={0.75} r="50%" />
                </Animated.View>
                <Album t={t} photos={photos} />
              </Animated.View>
            </Animated.View>

            <Animated.View style={[fill, { transformOrigin: [195, 560, 0] }, near]}>
              <View style={{ position: 'absolute', left: -8, top: 0 }}>
                <Art xml={PILLAR_L} w={78} h={SH} res={2} />
              </View>
              <View style={{ position: 'absolute', right: -8, top: 0 }}>
                <Art xml={PILLAR_R} w={78} h={SH} res={2} />
              </View>
              <Animated.View style={[{ position: 'absolute', left: 61, top: 200, width: 134, height: 644, transformOrigin: 'left center' }, leftWing]}>
                <Art xml={WING_L} w={134} h={644} res={2} />
              </Animated.View>
              <Animated.View style={[{ position: 'absolute', right: 61, top: 200, width: 134, height: 644, transformOrigin: 'right center' }, rightWing]}>
                <View style={{ transform: [{ scaleX: -1 }] }}>
                  <Art xml={WING_R} w={134} h={644} res={2} />
                </View>
              </Animated.View>
            </Animated.View>

            <Butterfly t={t} flap={flap} start={3.7} dur={6.4} path={B1} stops={[0, 0.3, 0.55, 0.8, 1]} size={1} c1="#F2C2A8" c2="#D47F8F" id="bi-b1" />
            <Butterfly t={t} flap={flap} start={4.2} dur={6.8} path={B2} stops={[0, 0.35, 0.6, 0.85, 1]} size={0.8} c1="#F6D9C4" c2="#E8A9B5" id="bi-b2" />
            {HEARTS.map(([x, y, at, size, color]) => (
              <FloatHeart key={at} t={t} x={x} y={y} at={at} size={size} color={color} />
            ))}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Glow id="bi-vignette" color="#281419" opacity={0.35} r="75%" inverse />
            </View>
          </Animated.View>
        </View>
      </Pressable>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 74, alignItems: 'center' }, hint]}>
        <Text style={{ color: 'rgba(255,255,255,0.92)', fontFamily: font.sans, fontSize: 12.5, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6 }}>Tippen: weiter · Halten: schneller</Text>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', right: 18, bottom: insets.bottom + 22 }, skipBtn]}>
        <Pressable onPress={skipAll} hitSlop={10} accessibilityLabel="Animation überspringen" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16, paddingRight: 12, paddingVertical: 9, borderRadius: 999, backgroundColor: pressed ? 'rgba(30,22,24,0.7)' : 'rgba(30,22,24,0.45)' })}>
          <Text style={{ color: '#fff', fontFamily: font.sansMedium, fontSize: 13.5 }}>Überspringen</Text>
          <Text style={{ color: '#fff', fontFamily: font.sansMedium, fontSize: 15, marginTop: -1 }}>›</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}
