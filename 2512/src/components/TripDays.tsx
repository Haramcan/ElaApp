import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { dateKey, daysBetween, parseKey } from '../lib/date';
import { uid } from '../lib/storage';
import { font, radius, useTheme } from '../lib/theme';
import type { Booking, DayStop, TripDay } from '../lib/types';
import { PlaceSearchModal } from './PlacePicker';
import { kindInfo, sortBookings } from './TripBookings';
import { IconButton, Txt } from './ui';

const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const dayTitle = (key: string) => {
  const d = parseKey(key);
  return `${WD[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`;
};
const cleanTime = (t: string) => {
  const m = t.trim().match(/^(\d{1,2})[:.]?(\d{2})?$/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : undefined;
};
const byTime = (a: DayStop, b: DayStop) => (a.time ?? '99:99') < (b.time ?? '99:99') ? -1 : (a.time ?? '99:99') > (b.time ?? '99:99') ? 1 : 0;

/** all dates of the trip (at most 45) */
export function tripDates(start?: string, end?: string): string[] {
  if (!start) return [];
  const n = end && end >= start ? Math.min(daysBetween(start, end), 44) : 0;
  const d0 = parseKey(start);
  return Array.from({ length: n + 1 }, (_, i) => dateKey(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i)));
}

/** a plan for every day of the trip: what you do, when and where */
export function TripDays({ start, end, days, bookings, onChange }: { start?: string; end?: string; days: TripDay[]; bookings: Booking[]; onChange: (days: TripDay[]) => void }) {
  const { colors } = useTheme();
  const dates = tripDates(start, end);
  const today = dateKey();
  const [open, setOpen] = useState<string | null>(() => (dates.includes(today) ? today : dates[0]) ?? null);
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const [placeFor, setPlaceFor] = useState<{ date: string; stop: DayStop } | null>(null);

  if (!dates.length) return <Txt variant="small">Trag oben Hin- und Rückreise ein, dann bekommt jeder Reisetag seine eigene Seite.</Txt>;

  const stopsOf = (date: string) => days.find((d) => d.date === date)?.stops ?? [];
  const setStops = (date: string, stops: DayStop[]) => {
    const rest = days.filter((d) => d.date !== date);
    onChange((stops.length ? [...rest, { date, stops }] : rest).sort((a, b) => (a.date < b.date ? -1 : 1)));
  };
  const add = (date: string) => {
    if (!text.trim()) return;
    setStops(date, [...stopsOf(date), { id: uid('s_'), text: text.trim(), time: cleanTime(time) }]);
    setText('');
    setTime('');
  };
  const update = (date: string, id: string, patch: Partial<DayStop>) => setStops(date, stopsOf(date).map((s) => (s.id === id ? { ...s, ...patch } : s)));

  return (
    <View style={{ gap: 8 }}>
      {dates.map((date, i) => {
        const stops = [...stopsOf(date)].sort(byTime);
        const dayBookings = sortBookings(bookings.filter((b) => b.date === date || b.endDate === date));
        const isOpen = open === date;
        return (
          <View key={date} style={{ borderRadius: radius.md, backgroundColor: colors.bg, overflow: 'hidden' }}>
            <Pressable onPress={() => setOpen(isOpen ? null : date)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: date === today ? colors.primary : colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: date === today ? '#fff' : colors.text, fontFamily: font.sansSemi, fontSize: 13 }}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15 }}>Tag {i + 1} · {dayTitle(date)}</Text>
                <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>
                  {stops.length || dayBookings.length ? [...dayBookings.map((b) => b.title || kindInfo(b.kind).label), ...stops.map((s) => s.text)].join(' · ') : 'Noch nichts geplant'}
                </Text>
              </View>
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
            </Pressable>
            {isOpen ? (
              <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 8 }}>
                {dayBookings.map((b) => (
                  <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Ionicons name={kindInfo(b.kind).icon} size={16} color={colors.primary} />
                    <Text style={{ width: 44, color: colors.muted, fontFamily: font.sansMedium, fontSize: 13 }}>{(b.date === date ? b.time : b.endTime) ?? ''}</Text>
                    <Text numberOfLines={1} style={{ flex: 1, color: colors.text, fontFamily: font.sans, fontSize: 14.5 }}>{b.title || kindInfo(b.kind).label}{b.endDate === date && b.date !== date ? ' (Ende)' : ''}</Text>
                  </View>
                ))}
                {stops.map((s) => (
                  <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Pressable hitSlop={8} onPress={() => update(date, s.id, { done: !s.done })}>
                      <Ionicons name={s.done ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={s.done ? colors.primary : colors.muted} />
                    </Pressable>
                    <Text style={{ width: 44, color: colors.muted, fontFamily: font.sansMedium, fontSize: 13 }}>{s.time ?? ''}</Text>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={2} style={{ color: s.done ? colors.muted : colors.text, fontFamily: font.sans, fontSize: 14.5, textDecorationLine: s.done ? 'line-through' : 'none' }}>{s.text}</Text>
                      {s.place ? <Text numberOfLines={1} style={{ color: colors.faint, fontFamily: font.sans, fontSize: 12 }}>{s.place}</Text> : null}
                    </View>
                    <Pressable onPress={() => setPlaceFor({ date, stop: s })} hitSlop={6} accessibilityLabel="Ort wählen">
                      <Ionicons name={s.geo ? 'location' : 'location-outline'} size={18} color={s.geo ? colors.primary : colors.muted} />
                    </Pressable>
                    <IconButton icon="close" size={15} color={colors.muted} onPress={() => setStops(date, stopsOf(date).filter((x) => x.id !== s.id))} style={{ width: 28, height: 28 }} label="Entfernen" />
                  </View>
                ))}
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <TextInput value={time} onChangeText={setTime} placeholder="Zeit" keyboardType="numbers-and-punctuation" placeholderTextColor={colors.muted} style={{ width: 62, fontFamily: font.sans, color: colors.text, backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 10, fontSize: 14.5 }} />
                  <TextInput value={text} onChangeText={setText} onSubmitEditing={() => add(date)} returnKeyType="done" placeholder="z. B. Fushimi Inari" placeholderTextColor={colors.muted} style={{ flex: 1, minWidth: 0, fontFamily: font.sans, color: colors.text, backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 10, fontSize: 14.5 }} />
                  <IconButton icon="add" size={24} color={colors.text} onPress={() => add(date)} label="Hinzufügen" />
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
      <Txt variant="small">Mit dem Orts-Symbol bekommt ein Punkt seinen Platz auf der Karte.</Txt>
      <PlaceSearchModal
        visible={!!placeFor}
        initial={placeFor?.stop.place ?? placeFor?.stop.text}
        onClose={() => setPlaceFor(null)}
        onPick={(p) => {
          if (placeFor) update(placeFor.date, placeFor.stop.id, { place: p.label, geo: p.geo });
          setPlaceFor(null);
        }}
        onClear={placeFor?.stop.geo ? () => { update(placeFor.date, placeFor.stop.id, { place: undefined, geo: undefined }); setPlaceFor(null); } : undefined}
      />
    </View>
  );
}
