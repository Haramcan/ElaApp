import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageBackground } from '../components/Background';
import { Button, Chip, Field, IconButton, Txt } from '../components/ui';
import { dayLabel } from '../lib/days';
import { dateKey, monthName, nextYearly, parseKey } from '../lib/date';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { Person, SpecialDay, SpecialKind } from '../lib/types';

const KINDS: { v: SpecialKind; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { v: 'geburtstag', label: 'Geburtstag', icon: 'gift-outline' },
  { v: 'jahrestag', label: 'Jahrestag', icon: 'heart-outline' },
  { v: 'sonstiges', label: 'Anderer Tag', icon: 'star-outline' },
];

type Draft = { id?: string; title: string; day: number; month: number; year: string; kind: SpecialKind; person?: Person };

const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const daysIn = (month: number) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

const short = (key: string) => {
  const d = parseKey(key.replace(/^0000/, '2000'));
  return `${d.getDate()}. ${monthName(d.getMonth())}`;
};

export default function Days() {
  const { data, saveDay, deleteDay } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Draft | null>(null);
  const today = dateKey();

  const list = useMemo(() => {
    const all: (SpecialDay & { virtual?: boolean })[] = [...data.days];
    if (data.settings.togetherSince) all.push({ id: 'together', title: 'Euer Jahrestag', date: data.settings.togetherSince, kind: 'jahrestag', createdAt: 0, virtual: true });
    return all.map((d) => ({ d, n: nextYearly(d.date, today) })).sort((a, b) => a.n.inDays - b.n.inDays);
  }, [data.days, data.settings.togetherSince, today]);

  const open = (d?: SpecialDay) => {
    if (!d) {
      setDraft({ title: '', day: Number(today.slice(8)), month: Number(today.slice(5, 7)), year: '', kind: 'geburtstag' });
      return;
    }
    const [y, m, dd] = d.date.split('-');
    setDraft({ id: d.id, title: d.title, day: Number(dd), month: Number(m), year: y === '0000' ? '' : y, kind: d.kind, person: d.person });
  };

  const save = () => {
    if (!draft) return;
    const title = draft.title.trim() || (draft.kind === 'geburtstag' && draft.person ? `${people[draft.person]}s Geburtstag` : '');
    if (!title) {
      const msg = 'Bitte einen Namen für den Tag eingeben.';
      if (Platform.OS === 'web') (globalThis as any).alert?.(msg);
      else Alert.alert('Wichtige Tage', msg);
      return;
    }
    const y = /^\d{4}$/.test(draft.year.trim()) && Number(draft.year) <= Number(today.slice(0, 4)) ? draft.year.trim() : '0000';
    const day = Math.min(draft.day, daysIn(draft.month));
    saveDay({ id: draft.id, title, date: `${y}-${String(draft.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, kind: draft.kind, person: draft.kind === 'geburtstag' ? draft.person : undefined });
    setDraft(null);
  };
  const remove = (id: string) => {
    const go = () => {
      deleteDay(id);
      setDraft(null);
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Tag löschen?', undefined, [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: go }]);
  };

  return (
    <View style={{ flex: 1 }}>
      <PageBackground page="plans" />
      <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: insets.bottom + 40 }}>
        <Txt variant="small">Geburtstage, der erste Kuss, euer Kennenlerntag … mit Countdown und – wenn Benachrichtigungen an sind – einer Erinnerung drei Tage vorher und am Tag selbst.</Txt>
        <Button title="Tag hinzufügen" icon="add" onPress={() => open()} />
        {list.length ? (
          <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 16 }}>
            {list.map(({ d, n }, i) => {
              const kind = KINDS.find((k) => k.v === d.kind)!;
              const label = dayLabel(d, n.count);
              return (
                <Pressable key={d.id} disabled={d.virtual} onPress={() => open(d)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.hairline, opacity: pressed ? 0.6 : 1 })}>
                  <View style={{ width: 54, alignItems: 'center' }}>
                    <Text style={{ color: n.inDays === 0 ? colors.primary : colors.text, fontFamily: font.serif, fontSize: 26, lineHeight: 30 }}>{n.inDays === 0 ? '♥' : n.inDays}</Text>
                    <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 11 }}>{n.inDays === 0 ? 'heute' : n.inDays === 1 ? 'Tag' : 'Tage'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }} numberOfLines={1}>{d.title}</Text>
                    <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }} numberOfLines={1}>{[label, short(d.date)].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <Ionicons name={kind.icon} size={18} color={n.inDays <= 7 ? colors.primary : colors.faint} />
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 30 }}>
            <Ionicons name="calendar-outline" size={34} color={colors.faint} />
            <Txt variant="small">Noch keine Tage eingetragen.</Txt>
          </View>
        )}
      </ScrollView>

      <Modal visible={!!draft} animationType="slide" transparent onRequestClose={() => setDraft(null)}>
        <Pressable onPress={() => setDraft(null)} style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '92%' }}>
            <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 20, gap: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Txt variant="h2" style={{ flex: 1 }}>{draft?.id ? 'Tag bearbeiten' : 'Neuer Tag'}</Txt>
              <IconButton icon="close" onPress={() => setDraft(null)} label="Schließen" />
            </View>
            {draft ? (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {KINDS.map((k) => <Chip key={k.v} label={k.label} icon={k.icon} active={draft.kind === k.v} onPress={() => setDraft({ ...draft, kind: k.v })} />)}
                </View>
                {draft.kind === 'geburtstag' ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {(['a', 'b'] as Person[]).map((p) => <Chip key={p} label={people[p]} active={draft.person === p} onPress={() => setDraft({ ...draft, person: draft.person === p ? undefined : p })} />)}
                    <Chip label="Jemand anderes" active={!draft.person} onPress={() => setDraft({ ...draft, person: undefined })} />
                  </View>
                ) : null}
                <Field label="Name" value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} placeholder={draft.kind === 'geburtstag' ? (draft.person ? `${people[draft.person]}s Geburtstag` : 'z. B. Mamas Geburtstag') : 'z. B. Erster Kuss'} />
                <View style={{ gap: 8 }}>
                  <Txt variant="label">Monat</Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {MONTHS_SHORT.map((m, i) => (
                      <Pressable key={m} onPress={() => setDraft({ ...draft, month: i + 1, day: Math.min(draft.day, daysIn(i + 1)) })} style={{ width: '15%', flexGrow: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10, backgroundColor: draft.month === i + 1 ? colors.text : colors.card }}>
                        <Text style={{ color: draft.month === i + 1 ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{m}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Txt variant="label">Tag</Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                    {Array.from({ length: daysIn(draft.month) }, (_, i) => i + 1).map((d) => (
                      <Pressable key={d} onPress={() => setDraft({ ...draft, day: d })} style={{ width: '12.4%', alignItems: 'center', paddingVertical: 7, borderRadius: 9, backgroundColor: draft.day === d ? colors.text : colors.card }}>
                        <Text style={{ color: draft.day === d ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{d}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <Field label={draft.kind === 'geburtstag' ? 'Geburtsjahr (optional – für das Alter)' : 'Seit welchem Jahr? (optional – zum Mitzählen)'} value={draft.year} onChangeText={(year) => setDraft({ ...draft, year: year.replace(/\D/g, '').slice(0, 4) })} keyboardType="number-pad" placeholder="z. B. 2001" />
                <Txt variant="small">Wiederholt sich jedes Jahr automatisch – einmal eintragen reicht.</Txt>
                <Button title="Speichern" icon="checkmark" onPress={save} />
                {draft.id ? <Button title="Löschen" variant="danger" onPress={() => remove(draft.id!)} /> : null}
              </>
            ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
