import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, FlatList, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, Txt } from '../../components/ui';
import { formatLong, relative } from '../../lib/date';
import { kindInfo } from '../../lib/kinds';
import { photoUri } from '../../lib/storage';
import { useStore } from '../../lib/store';
import { radius, useTheme } from '../../lib/theme';

export default function MemoryDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, toggleFavorite, deleteMemory } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const memory = data.memories.find((m) => m.id === id);

  if (!memory) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.bg }}>
        <Txt>Diese Erinnerung gibt es nicht mehr.</Txt>
        <Button title="Zurück" onPress={() => router.back()} variant="secondary" />
      </View>
    );
  }

  const kind = kindInfo(memory.kind);
  const hasPhotos = memory.photos.length > 0;
  const heroH = Math.round(width * 1.1);

  const remove = () => {
    const doIt = () => {
      deleteMemory(memory.id);
      router.back();
    };
    if (Platform.OS === 'web') {
      if ((globalThis as any).confirm?.('Erinnerung wirklich löschen?')) doIt();
      return;
    }
    Alert.alert('Erinnerung löschen?', `„${memory.title}“ und ${memory.photos.length} Foto(s) werden von diesem Handy gelöscht.`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: doIt },
    ]);
  };

  const fav = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toggleFavorite(memory.id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        {hasPhotos ? (
          <View>
            <FlatList
              data={memory.photos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(p, i) => `${p}-${i}`}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
              renderItem={({ item, index }) => (
                <Pressable onPress={() => router.push({ pathname: '/viewer', params: { id: memory.id, index: String(index) } })}>
                  <Image source={{ uri: photoUri(item) }} style={{ width, height: heroH }} contentFit="cover" transition={150} />
                </Pressable>
              )}
            />
            {memory.photos.length > 1 ? (
              <View style={{ position: 'absolute', bottom: 14, alignSelf: 'center', flexDirection: 'row', gap: 6, backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }}>
                {memory.photos.slice(0, 12).map((_, i) => (
                  <View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.45)' }} />
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          <View style={{ height: insets.top + 70 }} />
        )}

        <View style={{ padding: 20, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
            <Ionicons name={kind.icon} size={14} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{kind.label}</Text>
          </View>
          <Txt variant="title">{memory.title || 'Ohne Titel'}</Txt>
          {memory.rating ? (
            <View style={{ flexDirection: 'row', gap: 3 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Ionicons key={n} name={n <= memory.rating! ? 'heart' : 'heart-outline'} size={20} color={colors.primary} />
              ))}
            </View>
          ) : null}
          <View style={{ gap: 8 }}>
            <Info icon="calendar" text={formatLong(memory.date)} sub={relative(memory.date)} />
            {memory.place ? <Info icon="location" text={memory.place} /> : null}
          </View>
          {memory.note ? (
            <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border }}>
              <Txt>{memory.note}</Txt>
            </View>
          ) : null}

          {memory.photos.length > 1 ? (
            <View style={{ gap: 10 }}>
              <Txt variant="label">{memory.photos.length} Fotos</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                {memory.photos.map((p, i) => (
                  <Pressable key={`${p}-${i}`} onPress={() => router.push({ pathname: '/viewer', params: { id: memory.id, index: String(i) } })}>
                    <Image source={{ uri: photoUri(p) }} style={{ width: (width - 40 - 8) / 3, aspectRatio: 1, borderRadius: 8 }} contentFit="cover" />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
            <Button title="Bearbeiten" icon="create-outline" variant="secondary" onPress={() => router.push({ pathname: '/edit', params: { id: memory.id } })} style={{ flex: 1 }} />
            <Button title="Löschen" icon="trash-outline" variant="danger" onPress={remove} style={{ flex: 1 }} />
          </View>
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton icon="chevron-back" filled onPress={() => router.back()} label="Zurück" />
        <IconButton icon={memory.favorite ? 'heart' : 'heart-outline'} color={colors.primary} filled onPress={fav} label="Favorit" />
      </View>
    </View>
  );
}

function Info({ icon, text, sub }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string; sub?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={17} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontSize: 15.5, fontWeight: '600' }}>{text}</Text>
        {sub ? <Text style={{ color: colors.muted, fontSize: 13 }}>{sub}</Text> : null}
      </View>
    </View>
  );
}
