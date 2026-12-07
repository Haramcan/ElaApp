import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { formatShort, relative } from '../lib/date';
import { kindInfo } from '../lib/kinds';
import { photoUri } from '../lib/storage';
import { radius, useTheme } from '../lib/theme';
import type { Memory } from '../lib/types';

export function coverOf(m: Memory): string | undefined {
  const name = m.photos[m.cover] ?? m.photos[0];
  return name ? photoUri(name) : undefined;
}

export function MemoryCard({ memory, onPress }: { memory: Memory; onPress: () => void }) {
  const { colors } = useTheme();
  const kind = kindInfo(memory.kind);
  const cover = coverOf(memory);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      {cover ? (
        <View>
          <Image source={{ uri: cover }} style={{ width: '100%', aspectRatio: 4 / 3 }} contentFit="cover" transition={150} recyclingKey={memory.id} />
          <View style={{ position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
            <Badge icon={kind.icon} text={kind.label} />
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {memory.photos.length > 1 ? <Badge icon="images" text={String(memory.photos.length)} /> : null}
              {memory.favorite ? <Badge icon="heart" /> : null}
            </View>
          </View>
        </View>
      ) : null}
      <View style={{ padding: 14, gap: 4 }}>
        {!cover ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={kind.icon} size={14} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>{kind.label}</Text>
            {memory.favorite ? <Ionicons name="heart" size={14} color={colors.primary} style={{ marginLeft: 'auto' }} /> : null}
          </View>
        ) : null}
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }} numberOfLines={2}>{memory.title || 'Ohne Titel'}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }}>
          <Meta icon="calendar-outline" text={`${formatShort(memory.date)} · ${relative(memory.date)}`} />
          {memory.place ? <Meta icon="location-outline" text={memory.place} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

function Meta({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
      <Ionicons name={icon} size={14} color={colors.muted} />
      <Text style={{ color: colors.muted, fontSize: 13.5 }} numberOfLines={1}>{text}</Text>
    </View>
  );
}

function Badge({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
      <Ionicons name={icon} size={13} color="#fff" />
      {text ? <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12.5 }}>{text}</Text> : null}
    </View>
  );
}
