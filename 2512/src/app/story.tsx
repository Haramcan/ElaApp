import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { StoryPhoto, storyFrame, StoryTexts } from '../components/StoryCanvas';
import { StorySound } from '../components/StorySound';
import { useScreenOn } from '../lib/keepAwake';
import { storyBubbles, storyMemories, storySlides } from '../lib/stories';
import { useStore } from '../lib/store';
import { font } from '../lib/theme';

const PHOTO_MS = 5000;
/** mit Musik darf ein Bild länger stehen */
const MUSIC_MS = 8000;

/** Storys wie bei Instagram: Bild für Bild, dann die nächste Story. Tippen = weiter/zurück, halten = Pause, nach unten wischen = schließen */
export default function StoryScreen() {
  const { s } = useLocalSearchParams<{ s?: string }>();
  const { data, updateSettings } = useStore();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const frame = storyFrame(width, height, insets);

  // Reihenfolge der Kreise beim Öffnen merken; eine Story ohne Kreis (aus einer Erinnerung) steht für sich
  const [order] = useState(() => {
    const keys = storyBubbles(data).map((b) => b.key);
    return s && keys.includes(s) ? keys : [s ?? ''];
  });
  const [pos, setPos] = useState({ at: Math.max(0, order.indexOf(s ?? '')), i: 0 });
  const story = order[pos.at];
  const { title, list } = useMemo(() => storyMemories(data, story), [data, story]);
  const slides = useMemo(() => storySlides(list), [list]);
  const i = Math.min(pos.i, Math.max(0, slides.length - 1));
  const slide = slides[i];
  const upcoming = useMemo(() => (order[pos.at + 1] ? storySlides(storyMemories(data, order[pos.at + 1]).list)[0]?.photo : undefined), [data, order, pos.at]);

  const [held, setHeld] = useState(false);
  const [away, setAway] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState<string[]>([]);
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  useScreenOn(true, 'story');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (x) => setAway(x !== 'active'));
    return () => sub.remove();
  }, []);

  // gesehen: der Ring um den Kreis wird grau
  const seen = data.settings.storiesSeen;
  const sig = useMemo(() => storyBubbles(data).find((b) => b.key === story)?.sig, [data, story]);
  useEffect(() => {
    if (sig && seen?.[story] !== sig) updateSettings({ storiesSeen: { ...seen, [story]: sig } });
  }, [sig, seen, story, updateSettings]);

  const close = () => router.back();
  const next = () => {
    if (i < slides.length - 1) setPos({ at: pos.at, i: i + 1 });
    else if (pos.at < order.length - 1) setPos({ at: pos.at + 1, i: 0 });
    else close();
  };
  const prev = () => {
    if (i > 0) setPos({ at: pos.at, i: i - 1 });
    else if (pos.at > 0) setPos({ at: pos.at - 1, i: 0 });
    else progress.set(0);
  };

  // die Zeit läuft erst, wenn das Bild da ist
  const photo = slide?.photo;
  const loaded = !!photo && ready.includes(photo);
  const paused = held || away;
  const dur = slide?.music ? MUSIC_MS : PHOTO_MS;
  const tok = slide ? `${pos.at}|${slide.key}` : '';
  const last = useRef('');
  useEffect(() => {
    if (!tok) return;
    if (last.current !== tok) {
      last.current = tok;
      cancelAnimation(progress);
      progress.set(0);
    }
    if (!loaded || paused) {
      cancelAnimation(progress);
      return;
    }
    progress.set(
      withTiming(1, { duration: Math.max(1, dur * (1 - progress.get())), easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => {
        if (done) scheduleOnRN(next);
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tok, loaded, paused, dur]);
  // ein kaputtes Bild hält die Story nicht auf
  useEffect(() => {
    if (!photo || loaded) return;
    const t = setTimeout(() => setReady((r) => [...r, photo]), 4000);
    return () => clearTimeout(t);
  }, [photo, loaded]);

  const pan = Gesture.Pan()
    .activeOffsetY(12)
    .failOffsetX([-20, 20])
    .onUpdate((e) => {
      drag.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) scheduleOnRN(close);
      else drag.set(withSpring(0, { overshootClamping: true }));
    });
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }] }));
  const bar = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  if (!slide) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 22 }}>Hier gibt es noch nichts zu sehen</Text>
        <Pressable onPress={close}>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontFamily: font.sansMedium }}>Zurück</Text>
        </Pressable>
      </View>
    );
  }

  // Nachbarbilder liegen schon geladen dahinter – so wechselt das Bild ohne Lücke
  const stack = [...new Set([slides[i - 1]?.photo, slide.photo, slides[i + 1]?.photo ?? upcoming])].filter((p): p is string => !!p);
  const music = slide.music;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ flex: 1, backgroundColor: '#000' }, sheet]}>
          <View style={{ position: 'absolute', top: frame.top, left: frame.left, width: frame.w, height: frame.h, borderRadius: 14, overflow: 'hidden', backgroundColor: '#161314' }}>
            {stack.map((p) => (
              <View key={p} style={[StyleSheet.absoluteFill, { opacity: p === slide.photo ? 1 : 0 }]}>
                <StoryPhoto name={p} onReady={() => setReady((r) => (r.includes(p) ? r : [...r, p]))} />
              </View>
            ))}
            <StoryTexts list={slide.texts} w={frame.w} h={frame.h} />
            <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.5)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 120, opacity: held ? 0 : 1 }} />
          </View>
          {music ? <StorySound key={`${slide.memoryId}${music.url ?? music.file}`} music={music} paused={paused || !loaded} muted={muted} /> : null}

          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
            <Pressable accessibilityLabel="Zurück" style={{ flex: 1 }} onPress={prev} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)} delayLongPress={180} />
            <Pressable accessibilityLabel="Weiter" style={{ flex: 2 }} onPress={next} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)} delayLongPress={180} />
          </View>

          <View pointerEvents={held ? 'none' : 'box-none'} style={{ position: 'absolute', top: frame.top + 10, left: frame.left + 10, width: frame.w - 20, gap: 8, opacity: held ? 0 : 1 }}>
            <View pointerEvents="none" style={{ flexDirection: 'row', gap: 3 }}>
              {slides.map((x, n) => (
                <View key={x.key} style={{ flex: 1, height: 2.5, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' }}>
                  {n < i ? <View style={{ flex: 1, backgroundColor: '#fff' }} /> : n === i ? <Animated.View style={[{ height: '100%', backgroundColor: '#fff' }, bar]} /> : null}
                </View>
              ))}
            </View>
            <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable onPress={() => router.replace({ pathname: '/memory/[id]', params: { id: slide.memoryId } })} accessibilityLabel="Erinnerung öffnen" style={{ flex: 1, paddingVertical: 4, paddingLeft: 4 }}>
                <Text numberOfLines={1} style={{ color: '#fff', fontFamily: font.sansSemi, fontSize: 14.5 }}>{list.length > 1 ? `${title} · ${slide.title}` : slide.title}</Text>
                <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.8)', fontFamily: font.sans, fontSize: 12 }}>{music ? `♫ ${[music.title, music.artist].filter(Boolean).join(' · ')}` : slide.sub}</Text>
              </Pressable>
              {music ? <Top icon={muted ? 'volume-mute' : 'volume-high'} label={muted ? 'Ton an' : 'Ton aus'} onPress={() => setMuted(!muted)} /> : null}
              {slide.own ? <Top icon="create-outline" label="Story bearbeiten" onPress={() => router.replace({ pathname: '/story-new', params: { id: slide.memoryId } })} /> : null}
              <Top icon="close" label="Schließen" onPress={close} />
            </View>
          </View>
        </Animated.View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

function Top({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} hitSlop={4} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={icon === 'close' ? 26 : 21} color="#fff" />
    </Pressable>
  );
}
