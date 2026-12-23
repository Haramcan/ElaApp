import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatShort, monthName, parseKey } from '../lib/date';
import { kindInfo } from '../lib/kinds';
import { memoriesIn, photosOf } from '../lib/selection';
import { shareViewAsImage } from '../lib/shareImage';
import { previewUri } from '../lib/storage';
import { usePeople, useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';
import type { Memory } from '../lib/types';

const AUTO_MS = 6500;

interface Slide {
  key: string;
  photo?: string;
  kicker: string;
  big?: string;
  title: string;
  lines?: string[];
  memoryId?: string;
}

function buildSlides(year: number, list: Memory[], ideasDone: number, names: string): Slide[] {
  const photos = photosOf(list);
  const pick = (i: number) => photos[Math.min(photos.length - 1, Math.floor((photos.length * i) / 7))]?.p;
  const slides: Slide[] = [{ key: 'cover', photo: pick(0), kicker: names || 'Euer Jahr', big: String(year), title: 'Ein Jahr voller Momente' }];
  slides.push({ key: 'count', photo: pick(1), kicker: 'Zusammen erlebt', big: String(list.length), title: list.length === 1 ? 'Erinnerung' : 'Erinnerungen', lines: [`${photos.length} Fotos`, `${list.filter((m) => m.kind === 'date').length} Dates`] });

  const byMonth = new Array(12).fill(0) as number[];
  list.forEach((m) => byMonth[parseKey(m.date).getMonth()]++);
  const topM = byMonth.indexOf(Math.max(...byMonth));
  const monthCover = list.find((m) => parseKey(m.date).getMonth() === topM && m.photos.length);
  slides.push({ key: 'month', photo: monthCover?.photos[monthCover.cover] ?? pick(2), kicker: 'Euer Monat', big: monthName(topM), title: `${byMonth[topM]} gemeinsame Momente` });

  const kinds = new Map<string, number>();
  list.forEach((m) => kinds.set(m.kind, (kinds.get(m.kind) ?? 0) + 1));
  const topKind = [...kinds.entries()].sort((a, b) => b[1] - a[1])[0];
  const places = new Map<string, number>();
  list.forEach((m) => m.place && places.set(m.place, (places.get(m.place) ?? 0) + 1));
  const topPlaces = [...places.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (topKind) {
    slides.push({ key: 'kind', photo: pick(3), kicker: 'Was ihr am liebsten macht', big: kindInfo(topKind[0] as Memory['kind']).label, title: `${topKind[1]}× in diesem Jahr`, lines: topPlaces.length ? ['Lieblingsorte:', ...topPlaces.map(([p, n]) => `${p} · ${n}×`)] : undefined });
  }
  const best = [...list].filter((m) => m.rating).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0] ?? list.find((m) => m.favorite);
  if (best) slides.push({ key: 'best', photo: best.photos[best.cover] ?? pick(4), kicker: 'Der schönste Moment', big: undefined, title: best.title, lines: [formatShort(best.date), best.place ?? ''].filter(Boolean), memoryId: best.id });
  const songs = list.filter((m) => m.song?.title).map((m) => m.song!.title!);
  if (songs.length) slides.push({ key: 'songs', photo: pick(5), kicker: 'Der Soundtrack eures Jahres', title: songs[0], lines: songs.slice(1, 5) });
  if (ideasDone) slides.push({ key: 'bucket', photo: pick(6), kicker: 'Von der Bucketlist', big: String(ideasDone), title: ideasDone === 1 ? 'Wunsch erfüllt' : 'Wünsche erfüllt' });
  slides.push({ key: 'end', photo: pick(7) ?? pick(0), kicker: `${year} · ${names || '2512'}`, title: 'Auf alles, was noch kommt.' });
  return slides;
}

export default function YearReview() {
  const { y } = useLocalSearchParams<{ y?: string }>();
  const { data } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const year = Number(y) || new Date().getFullYear();
  const list = useMemo(() => memoriesIn(data, { kind: 'year', year }), [data, year]);
  const ideasDone = data.ideas.filter((i) => i.done && i.doneAt && new Date(i.doneAt).getFullYear() === year).length;
  const names = data.settings.person1 && data.settings.person2 ? `${people.a} & ${people.b}` : '';
  const slides = useMemo(() => buildSlides(year, list, ideasDone, names), [year, list, ideasDone, names]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || i >= slides.length - 1) return;
    const t = setTimeout(() => setI((x) => Math.min(slides.length - 1, x + 1)), AUTO_MS);
    return () => clearTimeout(t);
  }, [i, paused, slides.length]);

  if (!list.length) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 30 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 24, textAlign: 'center' }}>Für {year} gibt es noch keine Erinnerungen</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: colors.muted, fontFamily: font.sansMedium }}>Zurück</Text>
        </Pressable>
      </View>
    );
  }

  const s = slides[i];
  const share = async () => {
    setPaused(true);
    try {
      await shareViewAsImage(ref, `Unser Jahr ${year}`);
    } catch (e) {
      Alert.alert('Teilen', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#100D0E' }}>
      <View ref={ref} collapsable={false} style={{ width, height, backgroundColor: '#100D0E' }}>
        {s.photo ? <Image key={s.key} source={{ uri: previewUri(s.photo) }} style={{ position: 'absolute', width, height }} contentFit="cover" transition={500} /> : null}
        <LinearGradient colors={['rgba(16,13,14,0.55)', 'rgba(16,13,14,0.15)', 'rgba(16,13,14,0.85)']} locations={[0, 0.4, 1]} style={{ position: 'absolute', width, height }} />
        <Animated.View key={`t-${s.key}`} entering={FadeIn.duration(700)} style={{ position: 'absolute', left: 28, right: 28, bottom: insets.bottom + 70, gap: 8 }}>
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontFamily: font.sansMedium, fontSize: 12, letterSpacing: 1.8 }}>{s.kicker.toUpperCase()}</Text>
          {s.big ? <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: s.big.length > 6 ? 54 : 88, lineHeight: s.big.length > 6 ? 60 : 92, letterSpacing: -2 }}>{s.big}</Text> : null}
          <Text style={{ color: '#fff', fontFamily: s.big ? font.serifItalic : font.serif, fontSize: s.big ? 24 : 34, lineHeight: s.big ? 30 : 40 }}>{s.title}</Text>
          {s.lines?.map((l) => (
            <Text key={l} style={{ color: 'rgba(255,255,255,0.85)', fontFamily: font.sans, fontSize: 15.5 }}>{l}</Text>
          ))}
        </Animated.View>
        <View style={{ position: 'absolute', bottom: insets.bottom + 24, left: 28, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="heart" size={12} color={colors.primary} />
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontFamily: font.sansMedium, fontSize: 11.5, letterSpacing: 1.2 }}>2512 · {year}</Text>
        </View>
      </View>

      {/* tap zones */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
        <Pressable style={{ flex: 1 }} onPress={() => setI(Math.max(0, i - 1))} onLongPress={() => setPaused(!paused)} />
        <Pressable style={{ flex: 2 }} onPress={() => setI(Math.min(slides.length - 1, i + 1))} onLongPress={() => setPaused(!paused)} />
      </View>

      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {slides.map((sl, n) => (
            <View key={sl.key} style={{ flex: 1, height: 2.5, borderRadius: 2, backgroundColor: n <= i ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.3)' }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={21} color="#fff" />
          </Pressable>
          <View style={{ flex: 1 }} />
          {s.memoryId ? (
            <Pressable onPress={() => router.push({ pathname: '/memory/[id]', params: { id: s.memoryId! } })} style={{ paddingHorizontal: 12, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', marginRight: 8 }}>
              <Text style={{ color: '#fff', fontFamily: font.sansMedium, fontSize: 13 }}>Ansehen</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => void share()} hitSlop={10} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="share-outline" size={19} color="#fff" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
