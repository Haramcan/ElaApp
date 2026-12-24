import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { cue } from '../lib/feedback';
import { storyBubbles, type StoryBubble } from '../lib/stories';
import { useStore } from '../lib/store';
import { thumbUri } from '../lib/thumbs';
import { font, useTheme } from '../lib/theme';

/** Story-Kreise auf der Startseite: neue Story anlegen, dann alle Storys – ungesehene mit farbigem Ring */
export function StoryRow() {
  const { data, updateSettings, updateMemory } = useStore();
  const bubbles = useMemo(() => storyBubbles(data), [data]);
  if (data.settings.stories === false) return null;
  const seen = data.settings.storiesSeen ?? {};
  const open = (b: StoryBubble) => {
    cue('pop', 'light');
    updateSettings({ storiesSeen: { ...seen, [b.key]: b.sig } });
    router.push({ pathname: '/story', params: b.params });
  };
  // lange drücken: den Kreis wegnehmen, die Erinnerung bleibt
  const remove = (b: StoryBubble) => {
    const id = b.own;
    if (!id) return;
    const go = () => updateMemory(id, { story: undefined });
    const msg = `„${b.label}“ verschwindet aus den Story-Kreisen. Die Erinnerung mit allen Fotos bleibt.`;
    if (Platform.OS === 'web') {
      if ((globalThis as any).confirm?.(msg)) go();
    } else Alert.alert('Story-Kreis entfernen?', msg, [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Entfernen', style: 'destructive', onPress: go }]);
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }}>
      <NewBubble />
      {bubbles.map((b) => (
        <Bubble key={b.key} b={b} unseen={seen[b.key] !== b.sig} onPress={() => open(b)} onLongPress={b.own ? () => remove(b) : undefined} />
      ))}
    </ScrollView>
  );
}

const S = 72;

function NewBubble() {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => { cue('plus', 'light'); router.push('/story-new'); }}
      accessibilityRole="button"
      accessibilityLabel="Neue Story erstellen"
      style={({ pressed }) => ({ alignItems: 'center', gap: 6, width: S + 8, transform: [{ scale: pressed ? 0.94 : 1 }] })}
    >
      <View style={{ width: S + 6, height: S + 6, borderRadius: S, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="add" size={36} color={colors.onPrimary} />
      </View>
      <Text numberOfLines={1} style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 11.5 }}>
        Neue Story
      </Text>
    </Pressable>
  );
}

function Bubble({ b, unseen, onPress, onLongPress }: { b: StoryBubble; unseen: boolean; onPress: () => void; onLongPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={`Story ${b.label}`} style={({ pressed }) => ({ alignItems: 'center', gap: 6, width: S + 8, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: S + 6, height: S + 6, alignItems: 'center', justifyContent: 'center' }}>
        {unseen ? (
          <LinearGradient colors={[colors.primary, '#e8a87c', colors.primary]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', width: S + 6, height: S + 6, borderRadius: S }} />
        ) : (
          <View style={{ position: 'absolute', width: S + 6, height: S + 6, borderRadius: S, borderWidth: 1.5, borderColor: colors.border }} />
        )}
        <View style={{ width: S, height: S, borderRadius: S, borderWidth: 2.5, borderColor: colors.bg, overflow: 'hidden', backgroundColor: colors.cardAlt }}>
          {b.cover ? <Image source={{ uri: thumbUri(b.cover) }} style={{ flex: 1 }} contentFit="cover" transition={200} /> : null}
        </View>
      </View>
      <Text numberOfLines={1} style={{ color: unseen ? colors.text : colors.muted, fontFamily: unseen ? font.sansMedium : font.sans, fontSize: 11.5 }}>
        {b.label}
      </Text>
    </Pressable>
  );
}
