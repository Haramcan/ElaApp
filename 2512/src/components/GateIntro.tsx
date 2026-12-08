import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient as SvgGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { photoUri } from '../lib/storage';
import { useStore } from '../lib/store';
import { font } from '../lib/theme';
import { isVideo } from '../lib/types';

const OPEN_AT = 600;
const OPEN_MS = 1600;
const WALK_AT = 1650;
const WALK_MS = 1700;

/** painted evening landscape – used when there is no photo yet */
function Landscape({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <SvgGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F3C9B5" />
          <Stop offset="0.45" stopColor="#EBB2A6" />
          <Stop offset="0.7" stopColor="#C9A0B4" />
          <Stop offset="1" stopColor="#9A8FB0" />
        </SvgGradient>
        <RadialGradient id="sun">
          <Stop offset="0" stopColor="#FFF4E2" />
          <Stop offset="0.45" stopColor="#FFE3C4" stopOpacity="0.9" />
          <Stop offset="1" stopColor="#FFD9B8" stopOpacity="0" />
        </RadialGradient>
        <SvgGradient id="lake" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E9C2BA" />
          <Stop offset="1" stopColor="#B9A9C2" />
        </SvgGradient>
        <SvgGradient id="path" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#EAD6C2" />
          <Stop offset="1" stopColor="#D9BFA4" />
        </SvgGradient>
      </Defs>
      <Rect width="390" height="844" fill="url(#sky)" />
      <Circle cx="195" cy="455" r="120" fill="url(#sun)" />
      <Circle cx="195" cy="455" r="34" fill="#FFF3E4" />
      <Path d="M0 470 Q70 430 130 452 T260 440 T390 455 V844 H0Z" fill="#B49AB3" />
      <Path d="M0 505 Q90 470 170 498 T390 490 V844 H0Z" fill="#8C8DA6" />
      <Rect x="0" y="520" width="390" height="70" fill="url(#lake)" />
      <Path d="M0 575 Q100 548 200 566 T390 560 V844 H0Z" fill="#7F946F" />
      <Path d="M0 640 Q120 610 230 630 T390 622 V844 H0Z" fill="#6A8160" />
      <Path d="M182 560 Q170 640 120 844 H270 Q222 650 208 560Z" fill="url(#path)" />
      <G fill="#4E6448">
        <Ellipse cx="60" cy="560" rx="22" ry="34" />
        <Ellipse cx="88" cy="568" rx="16" ry="26" />
        <Ellipse cx="318" cy="556" rx="24" ry="38" />
        <Ellipse cx="345" cy="566" rx="15" ry="24" />
      </G>
      <G fill="none" stroke="#6E5A6E" strokeWidth="1.4" strokeLinecap="round">
        <Path d="M110 330 q6 -5 12 0 q6 -5 12 0" />
        <Path d="M140 312 q5 -4 10 0 q5 -4 10 0" />
        <Path d="M262 345 q5 -4 10 0 q5 -4 10 0" />
      </G>
    </Svg>
  );
}

/** one wrought-iron gate wing (drawn as the left wing; the right one is mirrored) */
function GateWing({ width, height, accent }: { width: number; height: number; accent: string }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 137 644" preserveAspectRatio="none">
      <G stroke="#2A2325" strokeWidth="5" fill="none" strokeLinecap="round">
        <Path d="M3 644 V40 Q70 0 134 30 V644" />
        <Path d="M3 140 H134 M3 560 H134" />
        <Path d="M26 644 V35 M49 644 V22 M72 644 V18 M95 644 V20 M118 644 V26" strokeWidth="3.2" />
        <Circle cx="37" cy="350" r="14" strokeWidth="3" />
        <Circle cx="100" cy="350" r="14" strokeWidth="3" />
        <Path d="M37 336 Q68 300 100 336 M37 364 Q68 400 100 364" strokeWidth="3" />
        <Path d="M134 82 C120 70 104 74 104 90 C104 108 124 118 134 128" stroke={accent} strokeWidth="4" />
      </G>
      <G fill="#2A2325">
        <Path d="M26 35 l-5 10 h10z M49 22 l-5 10 h10z M72 18 l-5 10 h10z M95 20 l-5 10 h10z M118 26 l-5 10 h10z" />
      </G>
    </Svg>
  );
}

function Pillar({ side, top, width }: { side: 'left' | 'right'; top: number; width: number }) {
  const colors = side === 'left' ? (['#CFC3B6', '#E6DCD1', '#BFB2A4'] as const) : (['#BFB2A4', '#E6DCD1', '#CFC3B6'] as const);
  return (
    <View style={{ position: 'absolute', [side]: 0, top, bottom: 0, width, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, elevation: 6 }}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', left: -6, right: -6, top: -18, height: 22, backgroundColor: '#D9CEC2', borderRadius: 3 }} />
      <View style={{ position: 'absolute', left: width / 2 - 8, top: -46, width: 16, height: 28, borderRadius: 5, backgroundColor: '#2C2527', shadowColor: '#FFE2B4', shadowOpacity: 0.9, shadowRadius: 14 }} />
    </View>
  );
}

/** the photo shown behind the gate: chosen one → first favourite photo → none (painted landscape) */
function useGatePhoto(): string | undefined {
  const { data } = useStore();
  return useMemo(() => {
    if (data.settings.introPhoto) return data.settings.introPhoto;
    const fav = data.memories.find((m) => m.favorite && m.photos.some((p) => !isVideo(p)));
    return fav ? (fav.photos[fav.cover] && !isVideo(fav.photos[fav.cover]) ? fav.photos[fav.cover] : fav.photos.find((p) => !isVideo(p))) : undefined;
    // only decided once per start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** opening animation: a garden gate swings open and you walk into your own photo */
export function GateIntro({ accent }: { accent: string }) {
  const { width, height } = useWindowDimensions();
  const photo = useGatePhoto();
  const [done, setDone] = useState(false);
  const open = useSharedValue(0);
  const walk = useSharedValue(0);
  const sign = useSharedValue(1);

  useEffect(() => {
    open.set(withDelay(OPEN_AT, withTiming(1, { duration: OPEN_MS, easing: Easing.bezier(0.6, 0.05, 0.3, 1) })));
    sign.set(withDelay(WALK_AT - 150, withTiming(0, { duration: 500 })));
    walk.set(
      withDelay(WALK_AT, withTiming(1, { duration: WALK_MS, easing: Easing.bezier(0.55, 0, 0.35, 1) }, (finished) => {
        if (finished) scheduleOnRN(setDone, true);
      })),
    );
  }, [open, walk, sign]);

  const pillarW = Math.round(width * 0.15);
  const pillarTop = Math.round(height * 0.18);
  const gateTop = Math.round(height * 0.24);
  const wingW = width / 2 - pillarW;
  const wingH = height - gateTop;

  const sceneStyle = useAnimatedStyle(() => ({ opacity: 1 - walk.get() * walk.get(), transform: [{ scale: 1 + walk.get() * 0.9 }] }));
  const leftStyle = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: `${-108 * open.get()}deg` }] }));
  const rightStyle = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: `${108 * open.get()}deg` }] }));
  const photoStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1.08 - open.get() * 0.08 }] }));
  const signStyle = useAnimatedStyle(() => ({ opacity: sign.get() }));

  if (done) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, sceneStyle]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setDone(true)} accessibilityLabel="Start-Animation überspringen">
        <Animated.View style={[StyleSheet.absoluteFill, photoStyle]}>
          {photo ? (
            <>
              <Image source={{ uri: photoUri(photo) }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <LinearGradient colors={['rgba(243,201,181,0.25)', 'rgba(20,14,16,0)', 'rgba(20,14,16,0.25)']} style={StyleSheet.absoluteFill} />
            </>
          ) : (
            <Landscape width={width} height={height} />
          )}
        </Animated.View>
        <Pillar side="left" top={pillarTop} width={pillarW} />
        <Pillar side="right" top={pillarTop} width={pillarW} />
        <Animated.View style={[{ position: 'absolute', left: pillarW, top: gateTop, width: wingW, height: wingH, transformOrigin: 'left center' }, leftStyle]}>
          <GateWing width={wingW} height={wingH} accent={accent} />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', right: pillarW, top: gateTop, width: wingW, height: wingH, transformOrigin: 'right center' }, rightStyle]}>
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <GateWing width={wingW} height={wingH} accent={accent} />
          </View>
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', top: Math.round(height * 0.11), left: 0, right: 0, alignItems: 'center' }, signStyle]}>
          <View style={{ paddingHorizontal: 22, paddingVertical: 8, borderRadius: 4, backgroundColor: '#FBF7F1', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 10, elevation: 5 }}>
            <Text style={{ fontFamily: font.serifItalic, fontSize: 24, color: '#2A2325', letterSpacing: 1 }}>2512</Text>
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
