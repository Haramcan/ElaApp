import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInUp, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cue } from '../lib/feedback';
import { usePopupSlot } from '../lib/popups';
import { photoUri } from '../lib/storage';
import { font, useTheme } from '../lib/theme';
import type { EggEffect } from '../lib/types';
import { VoicePlayer } from './Voice';

export interface EggShow {
  kicker?: string;
  title: string;
  message?: string;
  photo?: string;
  voice?: string;
  voiceSec?: number;
  effect?: EggEffect;
  /** kleine Einblendung oben statt großer Karte */
  small?: boolean;
}

/** ein eigenes Ei gefunden: merken (mit Buchstaben) und zeigen */
export function revealEgg(find: (person: 'a' | 'b', egg: string, letters?: { pos: number; ch: string }[]) => boolean, me: 'a' | 'b', key: string, p: { message: string; photo?: string; voice?: string; voiceSec?: number; effect: EggEffect; letters?: { pos: number; ch: string }[] }, title = 'Psst … 🤫') {
  find(me, key, p.letters);
  const letters = p.letters?.length ? `\n\n🔤 Buchstabe${p.letters.length > 1 ? 'n' : ''} fürs Meisterwort: ${p.letters.map((l) => l.ch).join(' ')}` : '';
  showEgg({ title, message: `${p.message}${letters}`.trim(), photo: p.photo, voice: p.voice, voiceSec: p.voiceSec, effect: p.effect });
}

type L = (e: EggShow) => void;
let listener: L | null = null;
/** zeigt ein entdecktes Geheimnis – von überall aufrufbar */
export function showEgg(e: EggShow) {
  listener?.(e);
}

const EMOJI: Record<EggEffect, string[]> = {
  herzen: ['💖', '💕', '❤️', '💗', '💞'],
  sterne: ['✨', '⭐', '🌟', '💫'],
  konfetti: ['🎉', '🎊', '✨', '💛', '💜', '💚'],
};

export function EggOverlay() {
  const [e, setE] = useState<EggShow | null>(null);
  const [n, setN] = useState(0);
  // solange die große Karte offen ist, kommt kein anderes Popup darüber
  usePopupSlot('egg', !!e && !e.small);
  useEffect(() => {
    listener = (x) => {
      setE(x);
      setN((k) => k + 1);
      cue(x.small ? 'pop' : 'chime', 'success');
    };
    return () => {
      listener = null;
    };
  }, []);
  useEffect(() => {
    if (!e?.small) return;
    const t = setTimeout(() => setE(null), 4500);
    return () => clearTimeout(t);
  }, [e, n]);
  if (!e) return null;
  return e.small ? <Pill key={n} e={e} onClose={() => setE(null)} /> : <Big key={n} e={e} onClose={() => setE(null)} />;
}

function Pill({ e, onClose }: { e: EggShow; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View entering={SlideInUp.springify().damping(15)} exiting={FadeOut} style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, alignItems: 'center' }}>
      <Pressable onPress={onClose} style={{ backgroundColor: colors.card, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 20, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}>
        <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 14.5, textAlign: 'center' }}>{e.title}</Text>
        {e.message ? <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 18, textAlign: 'center' }}>{e.message}</Text> : null}
      </Pressable>
    </Animated.View>
  );
}

function Big({ e, onClose }: { e: EggShow; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const W = Math.min(width - 48, 400);
  return (
    <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(300)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,12,14,0.62)', alignItems: 'center', justifyContent: 'center' }]}>
      <Rain effect={e.effect ?? 'herzen'} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View entering={ZoomIn.springify().damping(12).delay(150)} style={{ width: W, backgroundColor: '#fbf6ee', borderRadius: 22, padding: 24, alignItems: 'center', gap: 10, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 24, elevation: 14 }}>
        <Text style={{ color: '#c25b6a', fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2.6 }}>{e.kicker ?? 'GEHEIMNIS ENTDECKT 🥚'}</Text>
        <Text style={{ color: '#3b2a26', fontFamily: font.handBold, fontSize: 34, textAlign: 'center', lineHeight: 38 }}>{e.title}</Text>
        {e.photo ? (
          <View style={{ backgroundColor: '#fff', padding: 8, paddingBottom: 22, transform: [{ rotate: '-2.5deg' }], elevation: 3, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6 }}>
            <Image source={{ uri: photoUri(e.photo) }} style={{ width: W * 0.62, height: W * 0.62 }} contentFit="cover" />
          </View>
        ) : null}
        {e.message ? <Text style={{ color: '#3b2a26', fontFamily: font.hand, fontSize: 24, lineHeight: 30, textAlign: 'center' }}>{e.message}</Text> : null}
        {e.voice ? (
          <View style={{ alignSelf: 'stretch' }}>
            <VoicePlayer name={e.voice} sec={e.voiceSec} tint="#c25b6a" />
          </View>
        ) : null}
        <Pressable onPress={onClose} style={({ pressed }) => ({ marginTop: 8, backgroundColor: '#3b2a26', borderRadius: 999, paddingVertical: 13, paddingHorizontal: 28, opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ color: '#fbf6ee', fontFamily: font.sansSemi, fontSize: 15 }}>Wie schön 💞</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

function makeDrops(effect: EggEffect, width: number) {
  return Array.from({ length: 30 }, (_, i) => ({
    i,
    x: Math.random() * width,
    size: 18 + Math.random() * 20,
    delay: Math.random() * 1400,
    dur: 2400 + Math.random() * 1800,
    drift: (Math.random() - 0.5) * 80,
    spin: (Math.random() - 0.5) * 360,
    emoji: EMOJI[effect][i % EMOJI[effect].length],
  }));
}

/** fallende Herzen / Sterne / Konfetti */
function Rain({ effect }: { effect: EggEffect }) {
  const { width, height } = useWindowDimensions();
  const [drops] = useState(() => makeDrops(effect, width));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {drops.map((d) => (
        <Drop key={d.i} {...d} height={height} />
      ))}
    </View>
  );
}

function Drop({ x, size, delay, dur, drift, spin, emoji, height }: { x: number; size: number; delay: number; dur: number; drift: number; spin: number; emoji: string; height: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: dur, easing: Easing.in(Easing.quad) })));
  }, [t, delay, dur]);
  const style = useAnimatedStyle(() => ({ opacity: t.get() > 0.92 ? (1 - t.get()) * 12 : t.get() > 0 ? 1 : 0, transform: [{ translateY: -60 + t.get() * (height + 120) }, { translateX: drift * t.get() }, { rotate: `${spin * t.get()}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: 0 }, style]}>
      <Text style={{ fontSize: size }}>{emoji}</Text>
    </Animated.View>
  );
}
