import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, Txt } from '../components/ui';
import { formatLong } from '../lib/date';
import { kindInfo } from '../lib/kinds';
import { shareViewAsImage } from '../lib/shareImage';
import { previewUri } from '../lib/storage';
import { useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';

type Layout = 'polaroid' | 'story' | 'grid';

export default function ShareCard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [layout, setLayout] = useState<Layout>('polaroid');
  const [photo, setPhoto] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const m = data.memories.find((x) => x.id === id);
  if (!m) return null;
  const idx = photo ?? m.cover ?? 0;
  const main = m.photos[idx] ?? m.photos[0];
  const kind = kindInfo(m.kind);
  const W = Math.min(width - 32, 420);

  const share = async () => {
    setBusy(true);
    try {
      await shareViewAsImage(ref, m.title);
    } catch (e) {
      Alert.alert('Teilen', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const footer = (dark: boolean) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
      <Ionicons name="heart" size={13} color={colors.primary} />
      <Text style={{ color: dark ? 'rgba(255,255,255,0.85)' : '#8B777C', fontSize: 12, fontFamily: font.sansSemi, letterSpacing: 1 }}>2512</Text>
      {data.settings.person1 && data.settings.person2 ? <Text style={{ fontFamily: font.sans, color: dark ? 'rgba(255,255,255,0.7)' : '#A89A9E', fontSize: 12 }}>· {data.settings.person1} & {data.settings.person2}</Text> : null}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, alignItems: 'center', paddingBottom: insets.bottom + 30 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Polaroid" active={layout === 'polaroid'} onPress={() => setLayout('polaroid')} />
        <Chip label="Story" active={layout === 'story'} onPress={() => setLayout('story')} />
        {m.photos.length >= 3 ? <Chip label="Collage" active={layout === 'grid'} onPress={() => setLayout('grid')} /> : null}
      </View>

      <View ref={ref} collapsable={false} style={{ backgroundColor: colors.bg }}>
        {layout === 'polaroid' ? (
          <View style={{ width: W, backgroundColor: '#FFFDF9', padding: 16, paddingBottom: 18 }}>
            <Image source={{ uri: previewUri(main) }} style={{ width: W - 32, height: W - 32 }} contentFit="cover" />
            <Text style={{ marginTop: 14, color: '#2A1C20', fontSize: 33, lineHeight: 38, fontFamily: font.handBold }}>{m.title}</Text>
            <Text style={{ fontFamily: font.sans, color: '#8B777C', fontSize: 14, marginTop: 2 }}>{formatLong(m.date)}{m.place ? ` · ${m.place}` : ''}</Text>
            {footer(false)}
          </View>
        ) : layout === 'story' ? (
          <View style={{ width: W, height: W * 16 / 9, backgroundColor: '#000' }}>
            <Image source={{ uri: previewUri(main) }} style={{ position: 'absolute', width: '100%', height: '100%' }} contentFit="cover" />
            <LinearGradient colors={['rgba(16,13,14,0)', 'rgba(16,13,14,0.55)', 'rgba(16,13,14,0.85)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 22, paddingTop: 130 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 10 }}>
                <Ionicons name={kind.icon} size={12} color="#fff" />
                <Text style={{ color: '#fff', fontFamily: font.sansSemi, fontSize: 12 }}>{kind.label}</Text>
              </View>
              <Text style={{ color: '#fff', fontSize: 34, lineHeight: 40, letterSpacing: -0.5, fontFamily: font.serif }}>{m.title}</Text>
              <Text style={{ fontFamily: font.sans, color: 'rgba(255,255,255,0.9)', fontSize: 15, marginTop: 4 }}>{formatLong(m.date)}</Text>
              {m.place ? <Text style={{ fontFamily: font.sans, color: 'rgba(255,255,255,0.9)', fontSize: 15 }}>{m.place}</Text> : null}
              {footer(true)}
            </LinearGradient>
          </View>
        ) : (
          <View style={{ width: W, backgroundColor: '#FFFDF9', padding: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {m.photos.slice(0, 4).map((p, i) => (
                <Image key={p} source={{ uri: previewUri(p) }} style={{ width: i === 0 && m.photos.length === 3 ? W - 24 : (W - 30) / 2, height: (W - 30) / 2 }} contentFit="cover" />
              ))}
            </View>
            <Text style={{ marginTop: 12, color: '#2A1C20', fontSize: 25, lineHeight: 30, letterSpacing: -0.3, fontFamily: font.serif }}>{m.title}</Text>
            <Text style={{ fontFamily: font.sans, color: '#8B777C', fontSize: 13.5 }}>{formatLong(m.date)}{m.place ? ` · ${m.place}` : ''}</Text>
            {footer(false)}
          </View>
        )}
      </View>

      {layout !== 'grid' && m.photos.length > 1 ? (
        <View style={{ gap: 6, alignSelf: 'stretch' }}>
          <Txt variant="label">Foto wählen</Txt>
          <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
            {m.photos.map((p, i) => (
              <Pressable key={p} onPress={() => setPhoto(i)} style={{ borderWidth: 3, borderColor: i === idx ? colors.primary : 'transparent', borderRadius: 10 }}>
                <Image source={{ uri: previewUri(p) }} style={{ width: 60, height: 60, borderRadius: 7 }} />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <Button title="Teilen (WhatsApp, Instagram …)" icon="share-social" onPress={() => void share()} loading={busy} style={{ alignSelf: 'stretch' }} />
    </ScrollView>
  );
}
