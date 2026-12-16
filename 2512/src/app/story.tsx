import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cue } from '../lib/feedback';
import { photoUri } from '../lib/storage';
import { storyMemories, storySlides, type StorySlide } from '../lib/stories';
import { usePeople, useStore } from '../lib/store';
import { font } from '../lib/theme';

const MS = { title: 5200, photo: 4200, quote: 7500 } as const;

/** Erinnerungen wie Stories: tippen = weiter/zurück, halten = Pause, nach unten wischen = schließen */
export default function StoryScreen() {
  const { s } = useLocalSearchParams<{ s?: string }>();
  const { data } = useStore();
  const people = usePeople();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { title, list } = useMemo(() => storyMemories(data, s ?? ''), [data, s]);
  const slides = useMemo(() => storySlides(list, people), [list, people]);
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const [end, setEnd] = useState(false);

  // Fortschritt des aktuellen Bildes (läuft auf dem UI-Thread, pausierbar)
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  const slide = slides[i];
  const dur = slide ? MS[slide.type] : 0;

  const next = () => {
    if (i >= slides.length - 1) {
      setEnd(true);
      return;
    }
    setI((x) => x + 1);
  };
  const prev = () => {
    setEnd(false);
    setI((x) => Math.max(0, x - 1));
  };

  const lastI = useRef(-1);
  useEffect(() => {
    if (!slide || end) return;
    const fresh = lastI.current !== i;
    if (fresh) {
      lastI.current = i;
      progress.set(0);
    }
    if (held) {
      cancelAnimation(progress);
      return;
    }
    const from = fresh ? 0 : progress.get();
    progress.set(
      withTiming(1, { duration: Math.max(1, dur * (1 - from)), easing: Easing.linear }, (done) => {
        if (done) scheduleOnRN(next);
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, held, end]);

  const close = () => router.back();
  const pan = Gesture.Pan()
    .activeOffsetY(12)
    .failOffsetX([-20, 20])
    .onUpdate((e) => {
      drag.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) scheduleOnRN(close);
      else drag.set(withSpring(0));
    });
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }, { scale: 1 - Math.min(0.08, drag.get() / 3000) }], borderRadius: Math.min(28, drag.get() / 4) }));
  const bar = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  if (!slides.length) {
    return (
      <View style={{ flex: 1, backgroundColor: '#100D0E', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 22 }}>Hier gibt es noch nichts zu sehen</Text>
        <Pressable onPress={close}>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontFamily: font.sansMedium }}>Zurück</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ flex: 1, overflow: 'hidden', backgroundColor: '#100D0E' }, sheet]}>
          {slide ? <Slide key={slide.key} s={slide} width={width} height={height} bottom={insets.bottom} dur={dur} paused={held || end} /> : null}

          {/* Tippen links/rechts, Halten = Pause */}
          <View style={StyleSheet.absoluteFill}>
            <View style={{ flex: 1, flexDirection: 'row' }}>
              <Pressable style={{ flex: 1 }} onPress={prev} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)} delayLongPress={180} />
              <Pressable style={{ flex: 2 }} onPress={next} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)} delayLongPress={180} />
            </View>
          </View>

          <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 10, right: 10, gap: 10, opacity: held ? 0 : 1 }}>
            <View style={{ flexDirection: 'row', gap: 3 }}>
              {slides.map((sl, n) => (
                <View key={sl.key} style={{ flex: 1, height: 2.5, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' }}>
                  {n < i || (n === i && end) ? <View style={{ flex: 1, backgroundColor: '#fff' }} /> : n === i ? <Animated.View style={[{ height: '100%', backgroundColor: '#fff' }, bar]} /> : null}
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="heart" size={14} color="#fff" />
              </View>
              <Text style={{ flex: 1, color: '#fff', fontFamily: font.sansSemi, fontSize: 14 }} numberOfLines={1}>
                {title}
              </Text>
              <Pressable onPress={close} hitSlop={12} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={24} color="#fff" />
              </Pressable>
            </View>
          </View>

          {end ? (
            <Animated.View entering={FadeIn.duration(400)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(16,13,14,0.78)', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 30 }]}>
              <Text style={{ color: '#fff', fontFamily: font.handBold, fontSize: 40 }}>Das war’s 💞</Text>
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontFamily: font.sans, fontSize: 14.5, textAlign: 'center' }}>{list.length === 1 ? '1 Erinnerung' : `${list.length} Erinnerungen`} · {slides.length} Seiten</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                <Pressable onPress={() => { lastI.current = -1; setEnd(false); setI(0); cue('page', 'light'); }} style={styles.endBtn}>
                  <Ionicons name="refresh" size={17} color="#2a1c1e" />
                  <Text style={styles.endTxt}>Nochmal</Text>
                </Pressable>
                {slide ? (
                  <Pressable onPress={() => router.replace({ pathname: '/memory/[id]', params: { id: slide.memoryId } })} style={[styles.endBtn, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                    <Text style={[styles.endTxt, { color: '#fff' }]}>Erinnerung öffnen</Text>
                  </Pressable>
                ) : null}
              </View>
            </Animated.View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

/** ein Bild der Story: langsamer Zoom auf dem Foto, Text weich eingeblendet */
function Slide({ s, width, height, bottom, dur, paused }: { s: StorySlide; width: number; height: number; bottom: number; dur: number; paused: boolean }) {
  const zoom = useSharedValue(0);
  useEffect(() => {
    if (paused) {
      cancelAnimation(zoom);
      return;
    }
    zoom.set(withTiming(1, { duration: (dur + 1200) * (1 - zoom.get()), easing: Easing.out(Easing.quad) }));
  }, [paused, dur, zoom]);
  const kb = useAnimatedStyle(() => ({ transform: [{ scale: 1.02 + zoom.get() * 0.1 }, { translateX: (s.key.length % 2 ? -1 : 1) * zoom.get() * 10 }] }));

  return (
    <View style={StyleSheet.absoluteFill}>
      {s.photo ? (
        <Animated.View entering={FadeIn.duration(450)} style={[StyleSheet.absoluteFill, kb]}>
          <Image source={{ uri: photoUri(s.photo) }} style={{ width, height }} contentFit="cover" blurRadius={s.type === 'quote' ? 28 : 0} />
        </Animated.View>
      ) : null}
      {s.type === 'quote' ? (
        <>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,12,14,0.45)' }]} />
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 30 }}>
            <Animated.View entering={FadeInDown.delay(150).duration(700)} style={{ backgroundColor: '#fbf6ee', borderRadius: 6, padding: 24, gap: 10, transform: [{ rotate: '-1.5deg' }], shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}>
              <Text style={{ color: '#c25b6a', fontFamily: font.serif, fontSize: 44, lineHeight: 40, marginBottom: -12 }}>“</Text>
              <Text style={{ color: '#3b2a26', fontFamily: font.hand, fontSize: 25, lineHeight: 31 }}>{s.quote}</Text>
              {s.by ? <Text style={{ color: '#8a7a72', fontFamily: font.hand, fontSize: 20, textAlign: 'right' }}>— {s.by}</Text> : null}
            </Animated.View>
            {s.title ? <Text style={{ color: 'rgba(255,255,255,0.8)', fontFamily: font.serifItalic, fontSize: 16, textAlign: 'center', marginTop: 22 }}>{s.title}</Text> : null}
          </View>
        </>
      ) : (
        <>
          <LinearGradient colors={['rgba(16,13,14,0.45)', 'transparent', 'rgba(16,13,14,0.82)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
          {s.type === 'title' ? (
            <Animated.View entering={FadeInDown.delay(200).duration(800)} style={{ position: 'absolute', left: 26, right: 26, bottom: bottom + 56, gap: 6 }}>
              <Text style={{ color: 'rgba(255,255,255,0.78)', fontFamily: font.sansMedium, fontSize: 11.5, letterSpacing: 1.6 }}>{s.kicker?.toUpperCase()}</Text>
              <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 38, lineHeight: 44 }}>{s.title}</Text>
              {s.sub ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="location-outline" size={14} color="rgba(255,255,255,0.8)" />
                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontFamily: font.sans, fontSize: 14.5 }}>{s.sub}</Text>
                </View>
              ) : null}
            </Animated.View>
          ) : s.sub ? (
            <Animated.Text entering={FadeIn.delay(300).duration(700)} style={{ position: 'absolute', left: 26, right: 26, bottom: bottom + 40, color: 'rgba(255,255,255,0.85)', fontFamily: font.hand, fontSize: 24 }}>
              {s.sub}
            </Animated.Text>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  endBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fbf6ee', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 },
  endTxt: { color: '#2a1c1e', fontFamily: font.sansSemi, fontSize: 14.5 },
});
