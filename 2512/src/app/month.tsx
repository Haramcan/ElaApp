import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, Txt } from '../components/ui';
import { dateKey, monthName, parseKey } from '../lib/date';
import { shareViewAsImage } from '../lib/shareImage';
import { previewUri } from '../lib/storage';
import { sortMemories, useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';

/** YYYY-MM of today */
export function monthKey(d: string = dateKey()) {
  return d.slice(0, 7);
}

function shiftMonth(key: string, delta: number) {
  const d = parseKey(`${key}-01`);
  d.setMonth(d.getMonth() + delta);
  return dateKey(d).slice(0, 7);
}

export default function MonthCollage() {
  const params = useLocalSearchParams<{ m?: string }>();
  const { data } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [key, setKey] = useState(params.m ?? monthKey());
  const [busy, setBusy] = useState(false);
  const [seed, setSeed] = useState(0);

  const list = useMemo(() => sortMemories(data.memories.filter((m) => m.date.startsWith(key) && m.date <= dateKey())).reverse(), [data.memories, key]);
  const photos = useMemo(() => {
    // one cover per memory first, then the rest – shuffled by seed for variety
    const covers = list.filter((m) => m.photos.length).map((m) => m.photos[m.cover] ?? m.photos[0]);
    const rest = list.flatMap((m) => m.photos.filter((p) => !covers.includes(p)));
    const rot = (arr: string[]) => (arr.length ? [...arr.slice(seed % arr.length), ...arr.slice(0, seed % arr.length)] : arr);
    return [...rot(covers), ...rot(rest)].slice(0, 9);
  }, [list, seed]);
  const d = parseKey(`${key}-01`);
  const title = `${monthName(d.getMonth())} ${d.getFullYear()}`;
  const W = Math.min(width - 32, 440);
  const G = 4;
  const n = photos.length;
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3;
  const cell = (W - 24 - G * (cols - 1)) / cols;
  const photoTotal = list.reduce((s, m) => s + m.photos.length, 0);

  const share = async () => {
    setBusy(true);
    try {
      await shareViewAsImage(ref, title);
    } catch (e) {
      Alert.alert('Teilen', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, alignItems: 'center', paddingBottom: insets.bottom + 30 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
        <IconButton icon="chevron-back" filled onPress={() => setKey(shiftMonth(key, -1))} label="Vorheriger Monat" />
        <Txt variant="h2" style={{ flex: 1, textAlign: 'center' }}>{title}</Txt>
        <IconButton icon="chevron-forward" filled onPress={() => setKey(shiftMonth(key, 1))} label="Nächster Monat" />
      </View>

      {list.length ? (
        <>
          <View ref={ref} collapsable={false} style={{ width: W, backgroundColor: '#FFFDF9', padding: 12, paddingTop: 18 }}>
            <Text style={{ color: colors.primary, fontSize: 13, fontFamily: font.sansSemi, letterSpacing: 1.5 }}>MONATSRÜCKBLICK</Text>
            <Text style={{ color: '#2A1C20', fontSize: 32, lineHeight: 38, letterSpacing: -0.5, fontFamily: font.serif, marginTop: 2, marginBottom: 12 }}>{title}</Text>
            {n ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: G }}>
                {photos.map((p, i) => {
                  const big = n === 3 && i === 0;
                  return <Image key={`${p}-${i}`} source={{ uri: previewUri(p) }} style={{ width: big ? W - 24 : cell, height: big ? (W - 24) * 0.6 : cell }} contentFit="cover" />;
                })}
              </View>
            ) : null}
            <View style={{ marginTop: 14, gap: 3 }}>
              {list.slice(0, 6).map((m) => (
                <Text key={m.id} style={{ fontFamily: font.sans, color: '#2A1C20', fontSize: 14 }} numberOfLines={1}>
                  <Text style={{ color: colors.primary, fontFamily: font.sansSemi }}>{parseKey(m.date).getDate()}.  </Text>
                  {m.title}
                </Text>
              ))}
              {list.length > 6 ? <Text style={{ fontFamily: font.sans, color: '#8B777C', fontSize: 13 }}>… und {list.length - 6} mehr</Text> : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
              <Ionicons name="heart" size={13} color={colors.primary} />
              <Text style={{ color: '#8B777C', fontSize: 12, fontFamily: font.sansSemi }}>2512 · {list.length} {list.length === 1 ? 'Erinnerung' : 'Erinnerungen'} · {photoTotal} Fotos</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
            {photos.length > 1 ? <Button title="Mischen" icon="shuffle" variant="secondary" onPress={() => setSeed(seed + 1)} style={{ flex: 1 }} /> : null}
            {photos.length > 1 ? <Button title="Diashow" icon="play" variant="secondary" onPress={() => router.push({ pathname: '/slideshow', params: { m: key } })} style={{ flex: 1 }} /> : null}
            <Button title="Teilen" icon="share-social" onPress={() => void share()} loading={busy} style={{ flex: 1 }} />
          </View>
          <View style={{ alignSelf: 'stretch', gap: 6 }}>
            {list.map((m) => (
              <Pressable key={m.id} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                <Ionicons name="chevron-forward-circle-outline" size={18} color={colors.primary} />
                <Text style={{ fontFamily: font.sans, color: colors.text, flex: 1 }} numberOfLines={1}>{m.title}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 40 }}>
          <Ionicons name="images-outline" size={40} color={colors.muted} />
          <Txt variant="small">In diesem Monat gibt es keine Erinnerungen.</Txt>
        </View>
      )}
    </ScrollView>
  );
}
