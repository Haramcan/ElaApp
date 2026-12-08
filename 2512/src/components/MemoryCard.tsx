import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { parseKey } from '../lib/date';
import { kindInfo } from '../lib/kinds';
import { previewUri } from '../lib/storage';
import { font, radius, useTheme } from '../lib/theme';
import type { Memory } from '../lib/types';

const MONTHS_SHORT = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];

export function coverOf(m: Memory): string | undefined {
  const name = m.photos[m.cover] ?? m.photos[0];
  return name ? previewUri(name) : undefined;
}

/** editorial timeline entry: photo first, quiet meta line, serif title */
export function MemoryCard({ memory, onPress }: { memory: Memory; onPress: () => void }) {
  const { colors } = useTheme();
  const kind = kindInfo(memory.kind);
  const cover = coverOf(memory);
  const d = parseKey(memory.date);
  const meta = [`${String(d.getDate()).padStart(2, '0')} ${MONTHS_SHORT[d.getMonth()]}`, kind.label.toUpperCase(), memory.place?.toUpperCase()].filter(Boolean).join('  ·  ');
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ gap: 12, opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      {cover ? (
        <View>
          <Image source={{ uri: cover }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.cardAlt }} contentFit="cover" transition={250} recyclingKey={memory.id} />
          {memory.photos.length > 1 ? (
            <View style={{ position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(20,16,17,0.45)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }}>
              <Ionicons name="images-outline" size={12} color="#fff" />
              <Text style={{ color: '#fff', fontFamily: font.sansMedium, fontSize: 11.5 }}>{memory.photos.length}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={{ gap: 5, paddingHorizontal: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ flex: 1, color: colors.muted, fontFamily: font.sansMedium, fontSize: 11, letterSpacing: 1.2 }} numberOfLines={1}>{meta}</Text>
          {memory.favorite ? <Ionicons name="heart" size={13} color={colors.primary} /> : null}
        </View>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 23, lineHeight: 29, letterSpacing: -0.3 }} numberOfLines={2}>{memory.title || 'Ohne Titel'}</Text>
        {!cover && memory.note ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 14.5, lineHeight: 21 }} numberOfLines={2}>{memory.note}</Text> : null}
      </View>
    </Pressable>
  );
}
