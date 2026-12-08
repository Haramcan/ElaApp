import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, Path, RadialGradient, Rect, Stop, SvgXml } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { photoUri } from '../lib/storage';
import { font } from '../lib/theme';
import { LANDSCAPE, PEDESTAL, PILLAR_L, PILLAR_R, WING_L, WING_R } from './intros/flyArt';
import { useBookPhotos, type BookPhotos, type BookSlot } from './intros/useBookPhotos';

// The scene is drawn on a 390 × 844 stage (like the design canvas) and scaled to cover the screen.
const SW = 390;
const SH = 844;
/** total length in seconds – the last 0.7 s fade into the app */
const END = 8.1;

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

const Art = memo(function Art({ xml, w, h }: { xml: string; w: number; h: number }) {
  return <SvgXml xml={xml} width={w} height={h} />;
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

const CORNER = '#3A2E2C';
function Corners() {
  const c = 14;
  const base = { position: 'absolute' as const, width: 0, height: 0 };
  return (
    <>
      <View style={[base, { left: -4, top: -4, borderLeftWidth: c, borderLeftColor: CORNER, borderBottomWidth: c, borderBottomColor: 'transparent' }]} />
      <View style={[base, { right: -4, top: -4, borderRightWidth: c, borderRightColor: CORNER, borderBottomWidth: c, borderBottomColor: 'transparent' }]} />
      <View style={[base, { left: -4, bottom: -4, borderLeftWidth: c, borderLeftColor: CORNER, borderTopWidth: c, borderTopColor: 'transparent' }]} />
      <View style={[base, { right: -4, bottom: -4, borderRightWidth: c, borderRightColor: CORNER, borderTopWidth: c, borderTopColor: 'transparent' }]} />
    </>
  );
}

/** one photo glued into the album with black photo corners */
function Snap({ x, y, w, h, rot, slot, colors, caption }: { x: number; y: number; w: number; h: number; rot: number; slot: BookSlot; colors: [string, string]; caption?: boolean }) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: [{ rotate: `${rot}deg` }], shadowColor: '#3C281E', shadowOpacity: 0.2, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 3, backgroundColor: colors[1] }}>
      {slot.photo ? (
        <Image source={{ uri: photoUri(slot.photo) }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <LinearGradient colors={colors} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      )}
      <Corners />
      {caption && slot.caption ? (
        <Text numberOfLines={1} style={{ position: 'absolute', left: -20, right: -20, bottom: -22, textAlign: 'center', fontFamily: font.serifItalic, fontSize: 13, color: '#5A4A44' }}>
          {slot.caption}
        </Text>
      ) : null}
    </View>
  );
}

function Paper({ children }: { children?: React.ReactNode }) {
  return (
    <View style={{ ...cover, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, borderTopRightRadius: 8, borderBottomRightRadius: 8, backgroundColor: '#FBF6EE', borderWidth: 1, borderColor: '#E6DACB', overflow: 'hidden' }}>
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
    <View style={{ ...cover, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, borderTopRightRadius: 9, borderBottomRightRadius: 9, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <LinearGradient colors={['#B85A6F', '#8E3F52']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(0,0,0,0.32)', 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.08, y: 0 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', left: 16, right: 16, top: 16, bottom: 16, borderWidth: 1.5, borderColor: 'rgba(235,205,150,0.75)', borderRadius: 3 }} />
      <View style={{ position: 'absolute', left: 22, right: 22, top: 22, bottom: 22, borderWidth: 0.8, borderColor: 'rgba(235,205,150,0.55)', borderRadius: 2 }} />
      <Svg width={22} height={22} viewBox="0 0 22 22" style={{ position: 'absolute', left: 16, top: 16 }}>
        <Path d={FRAME_CORNER} stroke={GOLD} strokeWidth={1} fill="none" />
      </Svg>
      <Svg width={22} height={22} viewBox="0 0 22 22" style={{ position: 'absolute', right: 16, bottom: 16, transform: [{ rotate: '180deg' }] }}>
        <Path d={FRAME_CORNER} stroke={GOLD} strokeWidth={1} fill="none" />
      </Svg>
      <Svg width={36} height={32} viewBox="0 0 24 22">
        <Path d={HEART} fill="none" stroke={GOLD} strokeWidth={1.3} />
        <Path d="M12 17 C7 13 4.5 10.5 4.5 7.5" fill="none" stroke={GOLD} strokeWidth={0.6} />
      </Svg>
      <Text style={{ fontFamily: font.serifItalic, fontSize: 46, color: '#EED39E', letterSpacing: 2, textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0 }}>2512</Text>
      <View style={{ width: 60, height: 1, backgroundColor: 'rgba(235,205,150,0.7)' }} />
      <Text style={{ fontFamily: font.sans, fontSize: 9, letterSpacing: 3.5, color: 'rgba(238,211,158,0.9)' }}>UNSERE GESCHICHTE</Text>
    </View>
  );
}

/** a leaf that turns over its left edge between `start` and `start + dur` */
function Leaf({ t, start, dur, fn, children }: { t: SharedValue<number>; start: number; dur: number; fn: (x: number) => number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 1300 }, { rotateY: `${-174 * seg(t.get(), start, dur, fn)}deg` }],
  }));
  return <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'left center', backfaceVisibility: 'hidden' }, style]}>{children}</Animated.View>;
}

function Album({ t, photos }: { t: SharedValue<number>; photos: BookPhotos }) {
  const [p0, p1, p2, p3, p4, p5] = photos.pages;
  const ribbon = useAnimatedStyle(() => ({ opacity: 1 - seg(t.get(), 5.0, 0.4) }));
  return (
    <View style={{ position: 'absolute', left: 70, top: 250, width: 250, height: 330 }}>
      {/* page block */}
      <View style={{ position: 'absolute', left: 6, right: -6, top: 6, bottom: -8, borderTopRightRadius: 8, borderBottomRightRadius: 8, backgroundColor: '#E6DACA', borderRightWidth: 2, borderBottomWidth: 2, borderColor: '#D3C4B0', shadowColor: '#321E19', shadowOpacity: 0.35, shadowRadius: 15, shadowOffset: { width: 0, height: 18 }, elevation: 12 }} />
      <View style={{ position: 'absolute', left: 3, right: -3, top: 3, bottom: -4, borderTopRightRadius: 8, borderBottomRightRadius: 8, backgroundColor: '#F1E8DB', borderRightWidth: 1, borderBottomWidth: 1, borderColor: '#DCCFBD' }} />

      {/* last page: the polaroid the camera flies into */}
      <Paper>
        <View style={{ position: 'absolute', left: 40, top: 34, width: 170, height: 204, backgroundColor: '#FFFDFA', transform: [{ rotate: '-3deg' }], shadowColor: '#3C281E', shadowOpacity: 0.22, shadowRadius: 7, shadowOffset: { width: 0, height: 6 }, elevation: 5 }}>
          <View style={{ position: 'absolute', left: 10, top: 10, right: 10, height: 150, overflow: 'hidden' }}>
            {photos.polaroid.photo ? (
              <Image source={{ uri: photoUri(photos.polaroid.photo) }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <LinearGradient colors={['#F3C9B5', '#E5A9A2', '#8C8DA6']} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={StyleSheet.absoluteFill} />
            )}
          </View>
          <Text numberOfLines={1} style={{ position: 'absolute', left: 8, right: 8, bottom: 11, textAlign: 'center', fontFamily: font.serifItalic, fontSize: 16, color: '#4A3F3C' }}>
            {photos.polaroid.caption}
          </Text>
          <View style={{ position: 'absolute', left: 58, top: -9, width: 56, height: 16, backgroundColor: 'rgba(226,212,192,0.8)', transform: [{ rotate: '3deg' }] }} />
        </View>
        {photos.polaroid.date ? (
          <Text style={{ position: 'absolute', left: 0, right: 0, bottom: 30, textAlign: 'center', fontFamily: font.serifItalic, fontSize: 14, color: '#8C7F78' }}>{photos.polaroid.date}</Text>
        ) : null}
        <Svg width={34} height={30} viewBox="0 0 34 30" style={{ position: 'absolute', right: 26, bottom: 58 }}>
          <Path d="M17 27 C8 20 3 15 3 9 A6.5 6.5 0 0 1 17 6 A6.5 6.5 0 0 1 31 9 C31 15 26 20 17 27Z" fill="none" stroke="#C8637A" strokeWidth={1.3} strokeDasharray="2 2" />
        </Svg>
      </Paper>

      <Leaf t={t} start={6.0} dur={0.6} fn={ease.page}>
        <Paper>
          <Snap x={30} y={36} w={92} h={120} rot={2} slot={p3} colors={['#F3E1C8', '#C9A07A']} />
          <Snap x={132} y={30} w={92} h={92} rot={-4} slot={p4} colors={['#D8CDE6', '#9A8FB0']} caption />
          <Snap x={60} y={190} w={140} h={96} rot={3} slot={p5} colors={['#F7E1D6', '#D47F8F']} caption />
        </Paper>
      </Leaf>
      <Leaf t={t} start={5.75} dur={0.6} fn={ease.page}>
        <Paper>
          <Snap x={26} y={30} w={110} h={86} rot={-3} slot={p0} colors={['#C9D6C3', '#7F946F']} caption />
          <Snap x={140} y={50} w={86} h={110} rot={4} slot={p1} colors={['#F2D3C0', '#D9939F']} />
          <Snap x={40} y={170} w={170} h={110} rot={-1} slot={p2} colors={['#BFD3E0', '#EAD7BE']} caption />
        </Paper>
      </Leaf>
      <Leaf t={t} start={5.0} dur={1.05} fn={ease.turn}>
        <Cover />
      </Leaf>
      <Animated.View style={[{ position: 'absolute', left: 196, top: -4, width: 12, height: 362 }, ribbon]}>
        <LinearGradient colors={['#B3824E', '#E3BA82', '#B3824E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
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
  const photos = useBookPhotos();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);
  const t = useSharedValue(0);
  const flap = useSharedValue(0);

  useEffect(() => {
    t.set(
      withTiming(END, { duration: END * 1000, easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(setDone, true);
      }),
    );
    flap.set(withRepeat(withTiming(1, { duration: 130, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [t, flap]);

  const k = Math.max(width / SW, height / SH);

  const root = useAnimatedStyle(() => ({ opacity: 1 - seg(t.get(), 7.4, 0.7) }));
  // camera: a few soft steps while walking
  const bob = useAnimatedStyle(() => {
    const p = seg(t.get(), 2.05, 2.2);
    return { transform: [{ translateY: -2.5 + 2.5 * Math.cos(p * Math.PI * 4) }] };
  });
  const far = useAnimatedStyle(() => {
    const v = t.get();
    return { transform: [{ scale: 1 + 0.22 * seg(v, 2, 1.6, ease.walk) + 0.48 * seg(v, 6.3, 1.2, ease.dive) }] };
  });
  const light = useAnimatedStyle(() => ({ opacity: 0.55 * seg(t.get(), 1.2, 2.2) }));
  const ped = useAnimatedStyle(() => ({ transform: [{ scale: 0.12 + 0.18 * seg(t.get(), 2, 1.6, ease.walk) }] }));
  const near = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 5.5 * seg(t.get(), 2, 1.6, ease.near) }] }));
  const sign = useAnimatedStyle(() => ({ transform: [{ translateY: -280 * seg(t.get(), 2, 1.6, ease.near) }] }));
  const leftWing = useAnimatedStyle(() => ({ transform: [{ perspective: 1100 }, { rotateY: `${-112 * seg(t.get(), 0.6, 1.8, ease.gate)}deg` }] }));
  const rightWing = useAnimatedStyle(() => ({ transform: [{ perspective: 1100 }, { rotateY: `${112 * seg(t.get(), 0.6, 1.8, ease.gate)}deg` }] }));
  const dive = useAnimatedStyle(() => {
    const p = seg(t.get(), 6.3, 1.3, ease.dive);
    return { transform: [{ scale: 1 + 6.6 * p }, { rotate: `${3 * p}deg` }] };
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
    }
    return { transform: [{ translateY: y }, { scale: s }, { rotate: `${r}deg` }] };
  });
  const glow = useAnimatedStyle(() => ({ opacity: seg(t.get(), 3.4, 1.2) }));

  if (done) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#F6F2EC', overflow: 'hidden' }, root]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setDone(true)} accessibilityLabel="Start-Animation überspringen">
        <View style={{ position: 'absolute', left: (width - SW) / 2, top: (height - SH) / 2, width: SW, height: SH, transform: [{ scale: k }] }}>
          <Animated.View style={[fill, bob]}>
            <Animated.View style={[fill, { transformOrigin: [195, 560, 0] }, far]}>
              {photos.gate ? (
                <>
                  <Image source={{ uri: photoUri(photos.gate) }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <LinearGradient colors={['rgba(246,221,203,0.35)', 'rgba(246,221,203,0)', 'rgba(70,90,60,0)', 'rgba(70,90,60,0.55)']} locations={[0, 0.35, 0.6, 1]} style={StyleSheet.absoluteFill} />
                </>
              ) : (
                <Art xml={LANDSCAPE} w={SW} h={SH} />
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
                <Art xml={PILLAR_L} w={78} h={SH} />
              </View>
              <View style={{ position: 'absolute', right: -8, top: 0 }}>
                <Art xml={PILLAR_R} w={78} h={SH} />
              </View>
              <Animated.View style={[{ position: 'absolute', left: 61, top: 200, width: 134, height: 644, transformOrigin: 'left center' }, leftWing]}>
                <Art xml={WING_L} w={134} h={644} />
              </Animated.View>
              <Animated.View style={[{ position: 'absolute', right: 61, top: 200, width: 134, height: 644, transformOrigin: 'right center' }, rightWing]}>
                <View style={{ transform: [{ scaleX: -1 }] }}>
                  <Art xml={WING_R} w={134} h={644} />
                </View>
              </Animated.View>
            </Animated.View>

            <Animated.View style={[{ position: 'absolute', left: 145, top: 96, width: 100, alignItems: 'center' }, sign]}>
              <View style={{ width: 1, height: 22, backgroundColor: '#2A2325' }} />
              <View style={{ paddingHorizontal: 24, paddingTop: 7, paddingBottom: 8, borderRadius: 3, backgroundColor: '#F7F1E8', borderWidth: 1, borderColor: 'rgba(160,140,120,0.35)', shadowColor: '#281914', shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 8 }, elevation: 6 }}>
                <Text style={{ fontFamily: font.serifItalic, fontSize: 25, color: '#2A2325', letterSpacing: 1.5 }}>2512</Text>
              </View>
            </Animated.View>

            <Butterfly t={t} flap={flap} start={3.7} dur={3.6} path={B1} stops={[0, 0.3, 0.55, 0.8, 1]} size={1} c1="#F2C2A8" c2="#D47F8F" id="bi-b1" />
            <Butterfly t={t} flap={flap} start={3.95} dur={3.4} path={B2} stops={[0, 0.35, 0.6, 0.85, 1]} size={0.8} c1="#F6D9C4" c2="#E8A9B5" id="bi-b2" />
            {HEARTS.map(([x, y, at, size, color]) => (
              <FloatHeart key={at} t={t} x={x} y={y} at={at} size={size} color={color} />
            ))}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Glow id="bi-vignette" color="#281419" opacity={0.35} r="75%" inverse />
            </View>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}
