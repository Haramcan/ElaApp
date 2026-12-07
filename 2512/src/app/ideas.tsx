import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, Txt } from '../components/ui';
import { countdown, dateKey } from '../lib/date';
import { useGeocodeIdeas } from '../lib/geo';
import { euro, LISTS, listInfo, SUGGESTIONS } from '../lib/ideas';
import { kindInfo } from '../lib/kinds';
import { PageBackground } from '../components/Background';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { BucketList, Idea } from '../lib/types';

function ask(title: string, msg: string, yes: string, onYes: () => void, onNo?: () => void) {
  if (Platform.OS === 'web') {
    if ((globalThis as any).confirm?.(`${title}\n${msg}`)) onYes();
    else onNo?.();
    return;
  }
  Alert.alert(title, msg, [
    { text: 'Nein', style: 'cancel', onPress: onNo },
    { text: yes, onPress: onYes },
  ]);
}

export default function Ideas() {
  const { data, addIdeas, setIdeaDone, deleteIdea } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ list?: BucketList }>();
  const [list, setList] = useState<BucketList>(params.list && LISTS.some((l) => l.value === params.list) ? params.list : 'dates');
  const info = listInfo(list);
  useGeocodeIdeas();
  const [text, setText] = useState('');
  const [pick, setPick] = useState<Idea | null>(null);
  const mine = useMemo(() => data.ideas.filter((i) => (i.list ?? 'dates') === list), [data.ideas, list]);
  const open = useMemo(() => mine.filter((i) => !i.done).sort((a, b) => b.createdAt - a.createdAt), [mine]);
  const done = useMemo(() => mine.filter((i) => i.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)), [mine]);
  const openCount = (l: BucketList) => data.ideas.filter((i) => (i.list ?? 'dates') === l && !i.done).length;

  const switchList = (l: BucketList) => {
    setList(l);
    setPick(null);
    setText('');
  };

  const add = () => {
    if (!text.trim()) return;
    addIdeas([{ text, list, kind: info.kind }]);
    setText('');
  };

  const random = () => {
    if (!open.length) return;
    const others = open.length > 1 ? open.filter((i) => i.id !== pick?.id) : open;
    setPick(others[Math.floor(Math.random() * others.length)]);
    void Haptics.selectionAsync().catch(() => {});
  };

  const complete = (idea: Idea) => {
    setIdeaDone(idea.id, true);
    if (pick?.id === idea.id) setPick(null);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const l = listInfo(idea.list);
    ask('Erledigt', 'Wollt ihr gleich eine Erinnerung mit Fotos dazu anlegen?', 'Ja, anlegen', () =>
      router.push({ pathname: '/edit', params: { title: idea.text, kind: idea.kind ?? l.kind, place: idea.list === 'dates' ? '' : idea.text } }),
    );
  };

  const remove = (idea: Idea) => ask('Idee löschen?', `„${idea.text}“`, 'Löschen', () => deleteIdea(idea.id));

  return (
    <View style={{ flex: 1 }}>
    <PageBackground page="ideas" />
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: radius.md, padding: 4 }}>
        {LISTS.map((l) => {
          const n = openCount(l.value);
          const active = list === l.value;
          return (
            <Pressable key={l.value} onPress={() => switchList(l.value)} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 8, borderRadius: radius.sm + 2, backgroundColor: active ? colors.card : 'transparent' }}>
              <Ionicons name={l.icon} size={17} color={active ? colors.text : colors.faint} />
              <Text style={{ color: active ? colors.text : colors.muted, fontFamily: font.sansSemi, fontSize: 13 }} numberOfLines={1}>{l.label}{n ? ` · ${n}` : ''}</Text>
            </Pressable>
          );
        })}
      </View>
      <Txt variant="small">{info.hint} Abgehakt wird daraus eine Erinnerung.</Txt>

      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, paddingLeft: 14, paddingRight: 6 }}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={add} returnKeyType="done" placeholder={info.placeholder} placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, fontSize: 16, paddingVertical: 13 }} />
        <IconButton icon="add" color={colors.text} size={24} onPress={add} label="Hinzufügen" />
      </View>

      {open.length ? (
        <Pressable onPress={random} style={({ pressed }) => ({ backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 8, opacity: pressed ? 0.85 : 1 })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="dice-outline" size={20} color={colors.primary} />
            <Text style={{ color: colors.muted, fontFamily: font.sansMedium, fontSize: 12, letterSpacing: 1.3 }}>{info.random.toUpperCase()}</Text>
          </View>
          {pick ? (
            <View style={{ gap: 10 }}>
              <Text style={{ color: colors.text, fontSize: 24, lineHeight: 30, fontFamily: font.serif }}>{pick.text}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <MiniBtn label="Nochmal" icon="shuffle" onPress={random} />
                <MiniBtn label="Gemacht!" icon="checkmark" onPress={() => complete(pick)} />
              </View>
            </View>
          ) : (
            <Text style={{ fontFamily: font.sans, fontSize: 14, color: colors.muted }}>Antippen – der Zufall wählt aus euren {open.length} Einträgen.</Text>
          )}
        </Pressable>
      ) : null}

      {open.length ? (
        <View style={{ gap: 8 }}>
          <Txt variant="label">Offen · {open.length}</Txt>
          {open.map((i) => (
            <IdeaRow key={i.id} idea={i} onCheck={() => complete(i)} onDelete={() => remove(i)} onOpen={() => router.push({ pathname: '/idea/[id]', params: { id: i.id } })} />
          ))}
        </View>
      ) : (
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 20 }}>
          <Ionicons name={info.icon} size={40} color={colors.primary} />
          <Txt variant="h2">{info.empty}</Txt>
          <Txt variant="small" style={{ textAlign: 'center' }}>Schreibt eigene auf oder holt euch Vorschläge.</Txt>
        </View>
      )}

      <Button title="Vorschläge hinzufügen" icon="sparkles" variant="secondary" onPress={() => addIdeas(SUGGESTIONS[list].map((x) => ({ ...x, list })))} />

      {done.length ? (
        <View style={{ gap: 8 }}>
          <Txt variant="label">Schon gemacht · {done.length}</Txt>
          {done.map((i) => (
            <IdeaRow key={i.id} idea={i} onCheck={() => setIdeaDone(i.id, false)} onDelete={() => remove(i)} onOpen={() => router.push({ pathname: '/idea/[id]', params: { id: i.id } })} />
          ))}
        </View>
      ) : null}
    </ScrollView>
    </View>
  );
}

function IdeaRow({ idea, onCheck, onDelete, onOpen }: { idea: Idea; onCheck: () => void; onDelete: () => void; onOpen: () => void }) {
  const { colors } = useTheme();
  const kind = idea.kind && (idea.list ?? 'dates') === 'dates' ? kindInfo(idea.kind) : null;
  const t = idea.trip;
  const meta = [
    kind?.label,
    t?.date && t.date >= dateKey() ? countdown(t.date) : undefined,
    t?.checklist.length ? `${t.checklist.filter((c) => c.done).length}/${t.checklist.length} gepackt` : undefined,
    t?.budget ? euro(t.budget) : undefined,
    undefined,
  ].filter(Boolean).join('  ·  ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, paddingLeft: 12, paddingRight: 4, paddingVertical: 4 }}>
      <Pressable onPress={onCheck} hitSlop={8}>
        <Ionicons name={idea.done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={idea.done ? colors.primary : colors.muted} />
      </Pressable>
      <Pressable onPress={onOpen} style={{ flex: 1, paddingVertical: 8 }}>
        <Text style={{ fontFamily: font.sans, color: idea.done ? colors.muted : colors.text, fontSize: 15.5, textDecorationLine: idea.done ? 'line-through' : 'none' }}>{idea.text}</Text>
        {meta ? <Text style={{ fontFamily: font.sans, color: colors.muted, fontSize: 12.5 }}>{meta}</Text> : null}
      </Pressable>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      <IconButton icon="trash-outline" size={18} color={colors.muted} onPress={onDelete} label="Löschen" />
    </View>
  );
}

function MiniBtn({ label, icon, onPress }: { label: string; icon: 'shuffle' | 'checkmark'; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name={icon} size={15} color={colors.text} />
      <Text style={{ color: colors.text, fontFamily: font.sansMedium }}>{label}</Text>
    </Pressable>
  );
}
