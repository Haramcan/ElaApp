import { Image, type ImageStyle } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { isLite, reportIntro } from '../lib/perf';
import { photoUri } from '../lib/storage';
import { font } from '../lib/theme';
import { thumbUri } from '../lib/thumbs';
import { useCalmStart } from './intros/useCalmStart';
import { useBookPhotos, type BookPhotos, type BookSlot } from './intros/useBookPhotos';

// The scene is drawn on a 390 × 844 stage (like the design canvas) and scaled to cover the screen.
// Alles Gemalte liegt als fertiges Bild bei (assets/intro): das Handy verschiebt nur noch Bilder,
// statt Zeichnungen, Schatten und Verläufe selbst zu berechnen – so bleibt es auch auf älteren Handys flüssig.
const ART = {
  land: require('../../assets/intro/landschaft.webp'),
  pedestal: require('../../assets/intro/sockel.webp'),
  pillarL: require('../../assets/intro/pfeiler-l.webp'),
  pillarR: require('../../assets/intro/pfeiler-r.webp'),
  wingL: require('../../assets/intro/tor-l.webp'),
  wingR: require('../../assets/intro/tor-r.webp'),
  light: require('../../assets/intro/licht.webp'),
  glow: require('../../assets/intro/schein.webp'),
  vignette: require('../../assets/intro/vignette.webp'),
  fly1: require('../../assets/intro/schmetterling-1.webp'),
  fly2: require('../../assets/intro/schmetterling-2.webp'),
  heart1: require('../../assets/intro/herz-1.webp'),
  heart2: require('../../assets/intro/herz-2.webp'),
  heart3: require('../../assets/intro/herz-3.webp'),
  cover: require('../../assets/intro/einband.webp'),
  shadow: require('../../assets/intro/schatten.webp'),
};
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
/** ab hier wird die App hinter der Animation wieder gezeichnet (das Buch steht gerade still) */
const REVEAL = T.page2 + 1;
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

/** der Teil der Uhr zwischen a und b: steht davor und danach still, dann wird auch nichts neu gezeichnet */
function useSpan(t: SharedValue<number>, a: number, b: number) {
  return useDerivedValue(() => Math.min(b, Math.max(a, t.get())));
}

const cover: ViewStyle = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 };
const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: SW, height: SH };

/** ein fertig gemaltes Bild der Szene */
function Art({ src, style, onReady }: { src: number; style?: ImageStyle; onReady?: () => void }) {
  return <Image source={src} style={style ?? StyleSheet.absoluteFill} contentFit="fill" onLoad={onReady} onError={onReady} />;
}

/** weicher Schatten als Bild – echte Schatten müssten in jedem Einzelbild neu berechnet werden */
function Shadow({ w, h, dy, opacity }: { w: number; h: number; dy: number; opacity: number }) {
  return <Image source={ART.shadow} style={{ position: 'absolute', left: -w * 0.25, top: -h * 0.25 + dy, width: w * 1.5, height: h * 1.5, opacity }} contentFit="fill" />;
}

// ---------------------------------------------------------------- the album
// The album is laid out at Z× its size and scaled down, so it stays sharp when the camera comes closer.
const Z = 1.5;
/** the polaroid page is laid out bigger, because the camera ends inside it */
const ZP = 3.2;
/** das Foto hinter dem Tor wird beim Hineingehen größer */
const ZG = 1.4;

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
function Photo({ name, big, onReady }: { name: string; big?: boolean; onReady: () => void }) {
  return <Image source={{ uri: big ? photoUri(name) : thumbUri(name) }} style={StyleSheet.absoluteFill} contentFit="cover" onLoad={onReady} onError={onReady} />;
}

/** one photo glued into the album with black photo corners (sizes in album units) */
function Snap({ x, y, w, h, rot, slot, colors, caption, onReady }: { x: number; y: number; w: number; h: number; rot: number; slot: BookSlot; colors: [string, string]; caption?: boolean; onReady: () => void }) {
  return (
    <View style={{ position: 'absolute', left: x * Z, top: y * Z, width: w * Z, height: h * Z, transform: [{ rotate: `${rot}deg` }] }}>
      <Shadow w={w * Z} h={h * Z} dy={3 * Z} opacity={0.28} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors[1] }]}>{slot.photo ? <Photo name={slot.photo} onReady={onReady} /> : <LinearGradient colors={colors} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />}</View>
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
    <View style={{ ...cover, borderTopLeftRadius: 2 * Z, borderBottomLeftRadius: 2 * Z, borderTopRightRadius: 8 * Z, borderBottomRightRadius: 8 * Z, backgroundColor: '#FBF6EE', borderWidth: Z, borderColor: '#E6DACB' }}>
      <LinearGradient colors={['#E3D6C4', '#FBF6EE']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 22 * Z }} />
      {children}
    </View>
  );
}

/** a leaf that turns over its left edge between `start` and `start + dur` */
function Leaf({ t, start, dur, fn, children }: { t: SharedValue<number>; start: number; dur: number; fn: (x: number) => number; children: React.ReactNode }) {
  const at = useSpan(t, start, start + dur);
  const style = useAnimatedStyle(() => {
    const p = seg(at.get(), start, dur, fn);
    // umgeblättert: gar nicht mehr zeichnen
    return { opacity: p >= 1 ? 0 : 1, transform: [{ perspective: 1300 * Z }, { rotateY: `${-174 * p}deg` }] };
  });
  // die ganze Seite wird einmal als Bild abgelegt und dann nur noch gedreht
  return (
    <Animated.View renderToHardwareTextureAndroid shouldRasterizeIOS style={[StyleSheet.absoluteFill, { transformOrigin: 'left center', backfaceVisibility: 'hidden' }, style]}>
      {children}
    </Animated.View>
  );
}

const Album = memo(function Album({ t, photos, onReady }: { t: SharedValue<number>; photos: BookPhotos; onReady: () => void }) {
  const [p0, p1, p2, p3, p4, p5] = photos.pages;
  const ribbonAt = useSpan(t, T.cover, T.cover + 0.4);
  const ribbon = useAnimatedStyle(() => ({ opacity: 1 - seg(ribbonAt.get(), T.cover, 0.4) }));
  return (
    <View style={{ position: 'absolute', left: 70, top: 250, width: 250, height: 330 }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: 250 * Z, height: 330 * Z, transformOrigin: [0, 0, 0], transform: [{ scale: 1 / Z }] }}>
        <Shadow w={250 * Z} h={330 * Z} dy={18 * Z} opacity={0.5} />
        {/* page block */}
        <View style={{ position: 'absolute', left: 6 * Z, right: -6 * Z, top: 6 * Z, bottom: -8 * Z, borderTopRightRadius: 8 * Z, borderBottomRightRadius: 8 * Z, backgroundColor: '#E6DACA', borderRightWidth: 2 * Z, borderBottomWidth: 2 * Z, borderColor: '#D3C4B0' }} />
        <View style={{ position: 'absolute', left: 3 * Z, right: -3 * Z, top: 3 * Z, bottom: -4 * Z, borderTopRightRadius: 8 * Z, borderBottomRightRadius: 8 * Z, backgroundColor: '#F1E8DB', borderRightWidth: Z, borderBottomWidth: Z, borderColor: '#DCCFBD' }} />

        {/* last page: the polaroid the camera flies into */}
        <Paper>
          {/* drawn even larger: the camera flies right into it */}
          <View style={{ position: 'absolute', left: 0, top: 0, width: 250 * ZP, height: 330 * ZP, transformOrigin: [0, 0, 0], transform: [{ scale: Z / ZP }] }}>
            <View style={{ position: 'absolute', left: 40 * ZP, top: 34 * ZP, width: 170 * ZP, height: 204 * ZP, transform: [{ rotate: '-3deg' }] }}>
              <Shadow w={170 * ZP} h={204 * ZP} dy={6 * ZP} opacity={0.3} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFDFA' }]} />
              <View style={{ position: 'absolute', left: 10 * ZP, top: 10 * ZP, right: 10 * ZP, height: 150 * ZP, overflow: 'hidden' }}>
                {photos.polaroid.photo ? <Photo name={photos.polaroid.photo} big onReady={onReady} /> : <LinearGradient colors={['#F3C9B5', '#E5A9A2', '#8C8DA6']} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={StyleSheet.absoluteFill} />}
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
            <Snap x={30} y={36} w={92} h={120} rot={2} slot={p3} colors={['#F3E1C8', '#C9A07A']} onReady={onReady} />
            <Snap x={132} y={30} w={92} h={92} rot={-4} slot={p4} colors={['#D8CDE6', '#9A8FB0']} caption onReady={onReady} />
            <Snap x={60} y={190} w={140} h={96} rot={3} slot={p5} colors={['#F7E1D6', '#D47F8F']} caption onReady={onReady} />
          </Paper>
        </Leaf>
        <Leaf t={t} start={T.page1} dur={0.75} fn={ease.page}>
          <Paper>
            <Snap x={26} y={30} w={110} h={86} rot={-3} slot={p0} colors={['#C9D6C3', '#7F946F']} caption onReady={onReady} />
            <Snap x={140} y={50} w={86} h={110} rot={4} slot={p1} colors={['#F2D3C0', '#D9939F']} onReady={onReady} />
            <Snap x={40} y={170} w={170} h={110} rot={-1} slot={p2} colors={['#BFD3E0', '#EAD7BE']} caption onReady={onReady} />
          </Paper>
        </Leaf>
        <Leaf t={t} start={T.cover} dur={1.05} fn={ease.turn}>
          <Art src={ART.cover} onReady={onReady} />
        </Leaf>
        <Animated.View style={[{ position: 'absolute', left: 196 * Z, top: -4 * Z, width: 12 * Z, height: 362 * Z }, ribbon]}>
          <LinearGradient colors={['#B3824E', '#E3BA82', '#B3824E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </View>
  );
});

// ---------------------------------------------------------------- butterflies & hearts

type Path5 = { x: number[]; y: number[]; s: number[]; r: number[] };
const B1: Path5 = { x: [-60, -150, 20, 150, 230], y: [140, -40, -210, -60, -300], s: [0.5, 0.9, 1, 0.9, 0.7], r: [0, -15, 10, 20, 30] };
const B2: Path5 = { x: [60, 160, -20, -160, -240], y: [160, 40, -160, -20, -260], s: [0.4, 0.8, 0.85, 0.8, 0.6], r: [0, 12, -10, -20, -30] };

function Butterfly({ t, calm, start, dur, path, stops, size, src }: { t: SharedValue<number>; calm: SharedValue<number>; start: number; dur: number; path: Path5; stops: number[]; size: number; src: number }) {
  const at = useSpan(t, start, start + dur);
  const style = useAnimatedStyle(() => {
    const p = seg(at.get(), start, dur);
    if (p <= 0 || p >= 1 || calm.get()) return { opacity: 0, transform: [{ translateX: 0 }] };
    const e = 0.5 - 0.5 * Math.cos(Math.PI * p); // soft start and end
    // beide Flügel klappen zusammen: das ganze Bild wird schmaler und wieder breiter
    const flap = 0.5 - 0.5 * Math.cos((at.get() / 0.13) * Math.PI);
    return {
      opacity: interpolate(p, [0, 0.1, 0.92, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: interpolate(e, stops, path.x) },
        { translateY: interpolate(e, stops, path.y) },
        { rotate: `${interpolate(e, stops, path.r)}deg` },
        { scale: size * interpolate(e, stops, path.s) },
        { scaleX: 1 - 0.7 * flap },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 172, top: 400, width: 46, height: 32 }, style]}>
      <Art src={src} />
    </Animated.View>
  );
}

const HEARTS: [number, number, number, number, number][] = [
  [60, 520, 4.3, 12, ART.heart1],
  [318, 470, 4.55, 10, ART.heart2],
  [90, 300, 4.8, 9, ART.heart3],
  [300, 330, 5.05, 13, ART.heart1],
  [40, 410, 5.3, 8, ART.heart2],
  [332, 560, 5.5, 9, ART.heart3],
  // a few more whenever a page turns
  [36, 600, 7.9, 10, ART.heart1],
  [340, 380, 8.2, 11, ART.heart2],
  [46, 330, 10.0, 9, ART.heart3],
  [330, 610, 10.3, 12, ART.heart1],
];

function FloatHeart({ t, calm, x, y, at, size, src }: { t: SharedValue<number>; calm: SharedValue<number>; x: number; y: number; at: number; size: number; src: number }) {
  const span = useSpan(t, at, at + 1.8);
  const style = useAnimatedStyle(() => {
    const p = seg(span.get(), at, 1.8, ease.out);
    if (p <= 0 || p >= 1 || calm.get()) return { opacity: 0, transform: [{ translateX: 0 }] };
    return { opacity: interpolate(p, [0, 0.2, 1], [0, 0.95, 0]), transform: [{ translateY: -70 * p }, { scale: 0.5 + 0.6 * p }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size }, style]}>
      <Art src={src} />
    </Animated.View>
  );
}

// ---------------------------------------------------------------- the scene

/** opening animation: through the garden gate, the album lifts off its pedestal, flies to you, opens – into your polaroid */
export function BookIntro({ onReveal, onDone }: { /** die App dahinter wird gleich sichtbar */ onReveal?: () => void; onDone?: () => void } = {}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const photos = useBookPhotos();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);
  const t = useSharedValue(0);
  /** 1 = ohne Schmetterlinge und Herzen (langsames Handy) */
  const calm = useSharedValue(isLite() ? 1 : 0);

  const running = useSharedValue(0);
  const start = useCallback(() => running.set(1), [running]);
  const imageReady = useCalmStart(6 + (photos.gate ? 1 : 0) + photos.pages.filter((p) => p.photo).length + (photos.polaroid.photo ? 1 : 0), start);

  // the clock: advances every frame at `rate` (1 = normal, 2 while the finger is held);
  // a tap sets a goal that the clock glides to softly – nothing jumps or is cut off
  const rate = useSharedValue(1);
  const rateTarget = useSharedValue(1);
  const goal = useSharedValue(-1);
  const ended = useSharedValue(0);
  const revealed = useSharedValue(0);
  // Bilder pro Sekunde mitzählen
  const frames = useSharedValue(0);
  const spent = useSharedValue(0);
  const reveal = useCallback(() => onReveal?.(), [onReveal]);
  useFrameCallback((frame) => {
    'worklet';
    if (!running.get() || ended.get()) return;
    const real = (frame.timeSincePreviousFrame ?? 16) / 1000;
    // fehlen Bilder, läuft die Zeit trotzdem richtig weiter – nur ein langer Hänger wird nicht übersprungen
    const dt = Math.min(0.12, real);
    if (real < 1) {
      frames.set(frames.get() + 1);
      spent.set(spent.get() + real);
      // schon in der ersten Sekunde langsam: Beiwerk weglassen
      if (!calm.get() && spent.get() > 1 && frames.get() / spent.get() < 40) calm.set(1);
    }
    rate.set(rate.get() + (rateTarget.get() - rate.get()) * Math.min(1, dt * 4));
    let v = t.get();
    const g = goal.get();
    if (g > v) {
      v += Math.max((g - v) * Math.min(1, dt * 4.5), dt * rate.get());
      if (g - v < 0.003) {
        v = g;
        goal.set(-1);
      }
    } else {
      v += dt * rate.get();
    }
    if (v >= REVEAL && !revealed.get()) {
      revealed.set(1);
      scheduleOnRN(reveal);
    }
    if (v >= END) {
      v = END;
      ended.set(1);
      if (spent.get() > 2) scheduleOnRN(reportIntro, frames.get() / spent.get());
      scheduleOnRN(setDone, true);
    }
    t.set(v);
  });

  // tap: glide to the next part of the story, then play on normally
  const skip = () => {
    running.set(1);
    const from = Math.max(t.get(), goal.get());
    goal.set(STOPS.find((s) => s > from + 0.05) ?? END);
  };
  // hold: twice as fast, smoothly speeding up and slowing down again
  const speedUp = () => rateTarget.set(2);
  const release = () => rateTarget.set(1);
  // "Überspringen": glides to the end in a moment
  const skipAll = () => {
    running.set(1);
    goal.set(END);
  };
  const early = useSpan(t, 0.4, 5.3);
  const walkAt = useSpan(t, 2, 4.25);
  const diveAt = useSpan(t, T.dive - 0.6, T.dive + 1.3);
  const gateAt = useSpan(t, 0.6, 3.6);
  const lightAt = useSpan(t, 1.2, 3.4);
  const glowAt = useSpan(t, 3.4, 4.6);
  const bookAt = useSpan(t, 2, T.dive + 1.3);
  const endAt = useSpan(t, T.fade, END);
  const hint = useAnimatedStyle(() => ({ opacity: seg(early.get(), 0.6, 0.6) * (1 - seg(early.get(), 4.5, 0.8)) }));
  const skipBtn = useAnimatedStyle(() => ({ opacity: seg(early.get(), 0.4, 0.6) * (1 - seg(diveAt.get(), T.fade - 0.6, 0.5)) }));

  const k = Math.max(width / SW, height / SH);

  const root = useAnimatedStyle(() => ({ opacity: 1 - seg(endAt.get(), T.fade, 0.7) }));
  // camera: a few soft steps while walking
  const bob = useAnimatedStyle(() => {
    const p = seg(walkAt.get(), 2.05, 2.2);
    return { transform: [{ translateY: -2.5 + 2.5 * Math.cos(p * Math.PI * 4) }] };
  });
  const far = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.22 * seg(walkAt.get(), 2, 1.6, ease.walk) + 0.48 * seg(diveAt.get(), T.dive, 1.2, ease.dive) }] }));
  const light = useAnimatedStyle(() => ({ opacity: 0.55 * seg(lightAt.get(), 1.2, 2.2) }));
  const ped = useAnimatedStyle(() => ({ transform: [{ scale: 0.12 + 0.18 * seg(walkAt.get(), 2, 1.6, ease.walk) }] }));
  // you walk through the gate: it grows past you and dissolves before it would look blurry
  const near = useAnimatedStyle(() => {
    const p = seg(gateAt.get(), 2, 1.6, ease.near);
    return { opacity: 1 - seg(p, 0.35, 0.4), transform: [{ scale: 1 + 5.5 * Math.min(p, 0.75) }] };
  });
  const leftWing = useAnimatedStyle(() => ({ transform: [{ perspective: 1100 }, { rotateY: `${-112 * seg(gateAt.get(), 0.6, 1.8, ease.gate)}deg` }] }));
  const rightWing = useAnimatedStyle(() => ({ transform: [{ perspective: 1100 }, { rotateY: `${112 * seg(gateAt.get(), 0.6, 1.8, ease.gate)}deg` }] }));
  const dive = useAnimatedStyle(() => {
    const p = seg(diveAt.get(), T.dive, 1.3, ease.dive);
    return { transform: [{ scale: 1 + 4.2 * p }, { rotate: `${3 * p}deg` }] };
  });
  const book = useAnimatedStyle(() => {
    const v = bookAt.get();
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
  const glow = useAnimatedStyle(() => ({ opacity: seg(glowAt.get(), 3.4, 1.2) }));

  if (done) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#F6F2EC', overflow: 'hidden' }, root]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={skip} onLongPress={speedUp} delayLongPress={280} onPressOut={release} accessibilityLabel="Weiter">
        <View style={{ position: 'absolute', left: (width - SW) / 2, top: (height - SH) / 2, width: SW, height: SH, transform: [{ scale: k }] }}>
          <Animated.View style={[fill, bob]}>
            <Animated.View style={[fill, { transformOrigin: [195, 560, 0] }, far]}>
              {photos.gate ? (
                <>
                  <View style={{ position: 'absolute', left: 0, top: 0, width: SW * ZG, height: SH * ZG, transformOrigin: [0, 0, 0], transform: [{ scale: 1 / ZG }] }}>
                    <Photo name={photos.gate} big onReady={imageReady} />
                  </View>
                  <LinearGradient colors={['rgba(246,221,203,0.35)', 'rgba(246,221,203,0)', 'rgba(70,90,60,0)', 'rgba(70,90,60,0.55)']} locations={[0, 0.35, 0.6, 1]} style={StyleSheet.absoluteFill} />
                </>
              ) : (
                <Art src={ART.land} />
              )}
              <Animated.View style={[StyleSheet.absoluteFill, light]}>
                <Art src={ART.light} />
              </Animated.View>
            </Animated.View>

            <Animated.View style={[fill, { transformOrigin: [195, 560, 0] }, ped]}>
              <Art src={ART.pedestal} style={{ position: 'absolute', left: 0, top: 0, width: SW, height: 900 }} onReady={imageReady} />
            </Animated.View>

            <Animated.View style={[fill, { transformOrigin: [195, 370, 0] }, dive]}>
              <Animated.View style={[fill, { transformOrigin: [195, 415, 0] }, book]}>
                <Animated.View style={[{ position: 'absolute', left: 20, top: 200, width: 350, height: 430 }, glow]}>
                  <Art src={ART.glow} />
                </Animated.View>
                <Album t={t} photos={photos} onReady={imageReady} />
              </Animated.View>
            </Animated.View>

            <Animated.View style={[fill, { transformOrigin: [195, 560, 0] }, near]}>
              <Art src={ART.pillarL} style={{ position: 'absolute', left: -8, top: 0, width: 78, height: SH }} onReady={imageReady} />
              <Art src={ART.pillarR} style={{ position: 'absolute', right: -8, top: 0, width: 78, height: SH }} onReady={imageReady} />
              <Animated.View style={[{ position: 'absolute', left: 61, top: 200, width: 134, height: 644, transformOrigin: 'left center' }, leftWing]}>
                <Art src={ART.wingL} onReady={imageReady} />
              </Animated.View>
              <Animated.View style={[{ position: 'absolute', right: 61, top: 200, width: 134, height: 644, transformOrigin: 'right center' }, rightWing]}>
                <Art src={ART.wingR} onReady={imageReady} />
              </Animated.View>
            </Animated.View>

            <Butterfly t={t} calm={calm} start={3.7} dur={6.4} path={B1} stops={[0, 0.3, 0.55, 0.8, 1]} size={1} src={ART.fly1} />
            <Butterfly t={t} calm={calm} start={4.2} dur={6.8} path={B2} stops={[0, 0.35, 0.6, 0.85, 1]} size={0.8} src={ART.fly2} />
            {HEARTS.map(([x, y, at, size, src]) => (
              <FloatHeart key={at} t={t} calm={calm} x={x} y={y} at={at} size={size} src={src} />
            ))}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Art src={ART.vignette} />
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
