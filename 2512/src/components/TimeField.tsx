import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { radius, useTheme } from '../lib/theme';
import { Txt } from './ui';

const SLOTS = Array.from({ length: 34 }, (_, i) => {
  const min = 7 * 60 + i * 30; // 07:00 … 23:30
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
});

/** optional time as a horizontal list of half-hour chips */
export function TimeField({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label">Uhrzeit (optional)</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Pressable onPress={() => onChange(undefined)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: !value ? colors.primary : colors.card, borderWidth: 1, borderColor: !value ? colors.primary : colors.border }}>
          <Ionicons name="close" size={16} color={!value ? '#fff' : colors.muted} />
        </Pressable>
        {SLOTS.map((t) => (
          <Pressable key={t} onPress={() => onChange(t)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: value === t ? colors.primary : colors.card, borderWidth: 1, borderColor: value === t ? colors.primary : colors.border }}>
            <Text style={{ color: value === t ? '#fff' : colors.text, fontWeight: '600' }}>{t}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
