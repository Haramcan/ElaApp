import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { dateKey, formatLong, monthName, parseKey, WEEKDAYS_SHORT } from '../lib/date';
import { radius, useTheme } from '../lib/theme';
import { Button, IconButton, Txt } from './ui';

/** a button showing the date; opens a calendar to pick another one */
export function DateField({ label, value, onChange, allowClear }: { label: string; value?: string; onChange: (v: string | undefined) => void; allowClear?: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label">{label}</Txt>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 13, opacity: pressed ? 0.75 : 1 })}
      >
        <Ionicons name="calendar" size={18} color={colors.muted} />
        <Text style={{ flex: 1, color: value ? colors.text : colors.muted, fontSize: 16 }}>{value ? formatLong(value) : 'Datum wählen'}</Text>
        {allowClear && value ? <IconButton icon="close-circle" size={20} color={colors.muted} onPress={() => onChange(undefined)} style={{ width: 28, height: 28 }} /> : null}
      </Pressable>
      <CalendarModal visible={open} value={value ?? dateKey()} onClose={() => setOpen(false)} onPick={(v) => { onChange(v); setOpen(false); }} />
    </View>
  );
}

function CalendarModal({ visible, value, onClose, onPick }: { visible: boolean; value: string; onClose: () => void; onPick: (v: string) => void }) {
  const { colors } = useTheme();
  const initial = parseKey(value);
  const [year, setYear] = useState(initial.getFullYear());
  const [month, setMonth] = useState(initial.getMonth());
  const [selected, setSelected] = useState(value);
  const today = dateKey();

  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7; // monday first
    const days = new Date(year, month + 1, 0).getDate();
    const out: (string | null)[] = Array.from({ length: offset }, () => null);
    for (let d = 1; d <= days; d++) out.push(dateKey(new Date(year, month, d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [year, month]);

  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onShow={() => { const d = parseKey(value); setYear(d.getFullYear()); setMonth(d.getMonth()); setSelected(value); }}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: 20 }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: colors.card, borderRadius: radius.xl, padding: 18, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconButton icon="play-back" size={16} onPress={() => setYear(year - 1)} label="Ein Jahr zurück" />
            <IconButton icon="chevron-back" onPress={() => shift(-1)} label="Ein Monat zurück" />
            <Txt variant="h2" style={{ flex: 1, textAlign: 'center' }}>{`${monthName(month)} ${year}`}</Txt>
            <IconButton icon="chevron-forward" onPress={() => shift(1)} label="Ein Monat vor" />
            <IconButton icon="play-forward" size={16} onPress={() => setYear(year + 1)} label="Ein Jahr vor" />
          </View>
          <View style={{ flexDirection: 'row' }}>
            {WEEKDAYS_SHORT.map((w) => (
              <Text key={w} style={{ flex: 1, textAlign: 'center', color: colors.muted, fontWeight: '600', fontSize: 12.5 }}>{w}</Text>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((key, i) => {
              const isSel = key === selected;
              const isToday = key === today;
              return (
                <View key={key ?? `e${i}`} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>
                  {key ? (
                    <Pressable
                      onPress={() => setSelected(key)}
                      style={{ flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: isSel ? colors.primary : 'transparent', borderWidth: isToday && !isSel ? 1 : 0, borderColor: colors.primary }}
                    >
                      <Text style={{ color: isSel ? colors.onPrimary : colors.text, fontWeight: isSel || isToday ? '700' : '400', fontSize: 15 }}>{parseKey(key).getDate()}</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Heute" variant="secondary" onPress={() => { const d = new Date(); setYear(d.getFullYear()); setMonth(d.getMonth()); setSelected(today); }} style={{ flex: 1 }} />
            <Button title="Übernehmen" onPress={() => onPick(selected)} style={{ flex: 1 }} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
