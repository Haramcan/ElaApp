import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { daysBetween, formatShort } from '../lib/date';
import { font, radius, useTheme } from '../lib/theme';
import type { Idea } from '../lib/types';
import { kindInfo, sortBookings } from './TripBookings';

/** the next (or current) trip: an open travel goal with a start date that has not ended yet */
export function nextTrip(ideas: Idea[], today: string): Idea | undefined {
  return ideas
    .filter((i) => i.list === 'reisen' && !i.done && i.trip?.date && (i.trip.endDate ?? i.trip.date) >= today)
    .sort((a, b) => (a.trip!.date! < b.trip!.date! ? -1 : 1))[0];
}

/** "Noch 12 Tage bis Lissabon" on the home screen */
export function TripCountdown({ trip: idea, today }: { trip: Idea; today: string }) {
  const { colors } = useTheme();
  const t = idea.trip!;
  const start = t.date!;
  const away = start <= today;
  const days = daysBetween(today, start);
  const dayNo = daysBetween(start, today) + 1;
  const next = sortBookings(t.bookings ?? []).find((b) => (b.date ?? '') >= today);
  const packed = t.checklist.filter((c) => c.done).length;

  const big = away ? `Tag ${dayNo}` : days === 0 ? 'Heute' : days === 1 ? 'Morgen' : String(days);
  const line = away ? `in ${idea.text}` : days <= 1 ? `geht's nach ${idea.text}` : `Tage bis ${idea.text}`;

  return (
    <Pressable onPress={() => router.push({ pathname: '/idea/[id]', params: { id: idea.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      <View style={{ borderRadius: radius.xl, overflow: 'hidden' }}>
        <LinearGradient colors={[colors.primary, '#2E2A3A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 20, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="airplane" size={14} color="rgba(255,255,255,0.85)" />
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontFamily: font.sansMedium, fontSize: 11, letterSpacing: 1.6 }}>{away ? 'EURE REISE' : 'NÄCHSTE REISE'}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 46, lineHeight: 50 }}>{big}</Text>
            <Text numberOfLines={2} style={{ flex: 1, color: '#fff', fontFamily: font.serifItalic, fontSize: 20, marginBottom: 6 }}>{line}</Text>
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontFamily: font.sans, fontSize: 13.5 }}>
            {formatShort(start)}{t.endDate && t.endDate !== start ? ` – ${formatShort(t.endDate)}` : ''}
            {t.checklist.length ? `  ·  Gepackt ${packed}/${t.checklist.length}` : ''}
          </Text>
          {next ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 9 }}>
              <Ionicons name={kindInfo(next.kind).icon} size={16} color="#fff" />
              <Text numberOfLines={1} style={{ flex: 1, color: '#fff', fontFamily: font.sansMedium, fontSize: 13.5 }}>
                {next.title || kindInfo(next.kind).label}
                {next.date ? ` · ${formatShort(next.date)}` : ''}
                {next.time ? `, ${next.time}` : ''}
              </Text>
            </View>
          ) : null}
        </LinearGradient>
      </View>
    </Pressable>
  );
}
