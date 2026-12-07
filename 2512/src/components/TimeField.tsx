import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { font, radius, useTheme } from '../lib/theme';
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
        <Pressable onPress={() => onChange(undefined)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: !value ? colors.text : colors.card }}>
          <Ionicons name="close" size={16} color={!value ? colors.bg : colors.muted} />
        </Pressable>
        {SLOTS.map((t) => (
          <Pressable key={t} onPress={() => onChange(t)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: value === t ? colors.text : colors.card }}>
            <Text style={{ color: value === t ? colors.bg : colors.text, fontFamily: font.sansSemi }}>{t}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
