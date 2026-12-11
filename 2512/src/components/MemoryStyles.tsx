import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { parseKey } from '../lib/date';
import { font, useTheme } from '../lib/theme';
import type { Memory } from '../lib/types';
import { coverOf } from './MemoryCard';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const day = (key: string) => {
  const d = parseKey(key);
  return `${d.getDate()}. ${MONTHS[d.getMonth()]}`;
};

/** "Album": the memory glued in as a slightly tilted polaroid with tape and a handwritten line */
export function AlbumCard({ memory, index, onPress }: { memory: Memory; index: number; onPress: () => void }) {
  const { colors, isDark } = useTheme();
  const cover = coverOf(memory);
  const tilt = [-2.5, 2, -1.2, 3, -3][index % 5];
  const shift = [0, 28, 8, 34, 14][index % 5];
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ alignSelf: 'flex-start', marginLeft: shift, width: '86%', transform: [{ rotate: `${tilt}deg` }, { scale: pressed ? 0.98 : 1 }] })}>
      <View style={{ backgroundColor: isDark ? '#EDE4D8' : '#FFFDF9', padding: 12, paddingBottom: 14, shadowColor: '#3C281E', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 5 }}>
        {cover ? (
          <Image source={{ uri: cover }} style={{ width: '100%', aspectRatio: 1, backgroundColor: colors.cardAlt }} contentFit="cover" transition={250} recyclingKey={memory.id} />
        ) : (
          <View style={{ width: '100%', aspectRatio: 1.6, backgroundColor: '#F1E8DB', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="heart-outline" size={30} color="#C9B8A6" />
          </View>
        )}
        <Text numberOfLines={1} style={{ fontFamily: font.hand, fontSize: 25, color: '#3E3431', marginTop: 8, textAlign: 'center' }}>{memory.title}</Text>
        <Text style={{ fontFamily: font.hand, fontSize: 17, color: '#9A8A80', textAlign: 'center', marginTop: -2 }}>{day(memory.date)}{memory.place ? ` · ${memory.place}` : ''}</Text>
        {memory.favorite ? <Ionicons name="heart" size={16} color={colors.primary} style={{ position: 'absolute', right: 16, bottom: 16 }} /> : null}
      </View>
      <View style={{ position: 'absolute', top: -10, left: '38%', width: 74, height: 22, backgroundColor: 'rgba(226,212,192,0.88)', transform: [{ rotate: `${-tilt * 1.6}deg` }] }} />
    </Pressable>
  );
}

/** "Roter Faden": memories hang left and right of a red thread with little heart knots */
export function ThreadCard({ memory, index, first, last, onPress }: { memory: Memory; index: number; first: boolean; last: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const cover = coverOf(memory);
  const left = index % 2 === 0;
  const card = (
    <Pressable onPress={onPress} style={({ pressed }) => ({ width: '44%', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      {cover ? <Image source={{ uri: cover }} style={{ width: '100%', aspectRatio: 1.1, borderRadius: 16, backgroundColor: colors.cardAlt }} contentFit="cover" transition={250} recyclingKey={memory.id} /> : null}
      <Text numberOfLines={2} style={{ fontFamily: font.serif, fontSize: 16, color: colors.text, marginTop: 7, lineHeight: 20 }}>{memory.title}</Text>
      <Text style={{ fontFamily: font.hand, fontSize: 18, color: colors.primary }}>{day(memory.date)}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', justifyContent: left ? 'flex-start' : 'flex-end', minHeight: 120 }}>
      {/* the thread through the middle, with a slight swing */}
      <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: first ? 40 : -30, bottom: last ? '50%' : -30, width: 2, marginLeft: -1, backgroundColor: colors.primary, opacity: 0.75, transform: [{ rotate: `${left ? 1.2 : -1.2}deg` }] }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: 44, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="heart" size={16} color={colors.primary} />
      </View>
      {card}
    </View>
  );
}
