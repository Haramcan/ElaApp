import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageBackground } from '../components/Background';
import { DateField } from '../components/DatePicker';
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

type Draft = { id?: string; title: string; date: string; unknownYear: boolean; kind: SpecialKind; person?: Person };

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

  const open = (d?: SpecialDay) =>
    setDraft(d ? { id: d.id, title: d.title, date: d.date.startsWith('0000') ? `2000${d.date.slice(4)}` : d.date, unknownYear: d.date.startsWith('0000'), kind: d.kind, person: d.person } : { title: '', date: today, unknownYear: false, kind: 'geburtstag' });

  const save = () => {
    if (!draft) return;
    const title = draft.title.trim() || (draft.kind === 'geburtstag' && draft.person ? `${people[draft.person]}s Geburtstag` : '');
    if (!title) {
      const msg = 'Bitte einen Namen für den Tag eingeben.';
      if (Platform.OS === 'web') (globalThis as any).alert?.(msg);
      else Alert.alert('Wichtige Tage', msg);
      return;
    }
    saveDay({ id: draft.id, title, date: draft.unknownYear ? `0000${draft.date.slice(4)}` : draft.date, kind: draft.kind, person: draft.kind === 'geburtstag' ? draft.person : undefined });
    setDraft(null);
  };

  return (
    <View style={{ flex: 1 }}>
      <PageBackground page="plans" />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: insets.bottom + 40 }}>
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
          <Pressable onPress={() => {}} style={{ backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: insets.bottom + 20, gap: 16 }}>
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
                <DateField label="Datum" value={draft.date} onChange={(v) => v && setDraft({ ...draft, date: v })} />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ flex: 1, color: colors.text, fontFamily: font.sans, fontSize: 15 }}>Jahr unbekannt</Text>
                  <Switch value={draft.unknownYear} onValueChange={(unknownYear) => setDraft({ ...draft, unknownYear })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
                </View>
                <Button title="Speichern" icon="checkmark" onPress={save} />
                {draft.id ? <Button title="Löschen" variant="danger" onPress={() => { deleteDay(draft.id!); setDraft(null); }} /> : null}
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
