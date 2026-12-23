import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageBackground } from '../components/Background';
import { Button, Field, IconButton, Txt } from '../components/ui';
import { euro } from '../lib/ideas';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { GiftIdea, Person } from '../lib/types';

type Draft = { id?: string; text: string; link: string; price: string; note: string };

export default function Gifts() {
  const { data, saveGift, deleteGift } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [who, setWho] = useState<Person>(data.settings.me === 'b' ? 'a' : 'b');
  const [draft, setDraft] = useState<Draft | null>(null);
  const list = data.gifts.filter((g) => g.for === who).sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt - a.createdAt);

  const open = (g?: GiftIdea) => setDraft(g ? { id: g.id, text: g.text, link: g.link ?? '', price: g.price != null ? String(g.price) : '', note: g.note ?? '' } : { text: '', link: '', price: '', note: '' });
  const save = () => {
    if (!draft || !draft.text.trim()) return;
    const price = Number(draft.price.replace(',', '.'));
    const existing = draft.id ? data.gifts.find((g) => g.id === draft.id) : undefined;
    saveGift({ id: draft.id, for: who, text: draft.text.trim(), link: draft.link.trim() || undefined, price: draft.price.trim() && Number.isFinite(price) ? price : undefined, note: draft.note.trim() || undefined, done: existing?.done ?? false });
    setDraft(null);
  };

  return (
    <View style={{ flex: 1 }}>
      <PageBackground page="plans" />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 999, padding: 3 }}>
          {(['a', 'b'] as Person[]).map((p) => (
            <Pressable key={p} onPress={() => setWho(p)} style={{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 999, backgroundColor: who === p ? colors.card : 'transparent' }}>
              <Text style={{ color: who === p ? colors.text : colors.muted, fontFamily: who === p ? font.sansSemi : font.sansMedium }}>Für {people[p]}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <Ionicons name="lock-closed-outline" size={15} color={colors.muted} style={{ marginTop: 2 }} />
          <Txt variant="small" style={{ flex: 1 }}>Geschenkideen bleiben nur auf diesem Handy – sie werden nie an den Partner gesendet.</Txt>
        </View>
        <Button title="Idee hinzufügen" icon="add" onPress={() => open()} />
        {list.length ? (
          <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 14 }}>
            {list.map((g, i) => (
              <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.hairline }}>
                <Pressable hitSlop={8} onPress={() => saveGift({ ...g, done: !g.done })}>
                  <Ionicons name={g.done ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={g.done ? colors.primary : colors.faint} />
                </Pressable>
                <Pressable onPress={() => open(g)} style={{ flex: 1 }}>
                  <Text style={{ color: g.done ? colors.muted : colors.text, fontFamily: font.sansMedium, fontSize: 15.5, textDecorationLine: g.done ? 'line-through' : 'none' }}>{g.text}</Text>
                  {g.price != null || g.note ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>{[g.price != null ? euro(g.price) : null, g.note].filter(Boolean).join(' · ')}</Text> : null}
                </Pressable>
                {g.link ? <IconButton icon="open-outline" size={18} color={colors.muted} onPress={() => void Linking.openURL(/^https?:/.test(g.link!) ? g.link! : `https://${g.link}`).catch(() => {})} label="Link öffnen" /> : null}
              </View>
            ))}
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 30 }}>
            <Ionicons name="gift-outline" size={34} color={colors.faint} />
            <Txt variant="small" style={{ textAlign: 'center' }}>Sammle hier heimlich Ideen für {people[who]} – dann bist du beim nächsten Geburtstag vorbereitet.</Txt>
          </View>
        )}
      </ScrollView>

      <Modal visible={!!draft} animationType="slide" transparent onRequestClose={() => setDraft(null)}>
        <Pressable onPress={() => setDraft(null)} style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '92%' }}>
            <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Txt variant="h2" style={{ flex: 1 }}>Idee für {people[who]}</Txt>
              <IconButton icon="close" onPress={() => setDraft(null)} label="Schließen" />
            </View>
            {draft ? (
              <>
                <Field label="Was?" value={draft.text} onChangeText={(text) => setDraft({ ...draft, text })} placeholder="z. B. Die Kette aus dem Schaufenster" autoFocus />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Field label="Preis (€)" value={draft.price} onChangeText={(price) => setDraft({ ...draft, price })} keyboardType="decimal-pad" placeholder="optional" />
                  </View>
                  <View style={{ flex: 1.4 }}>
                    <Field label="Anlass" value={draft.note} onChangeText={(note) => setDraft({ ...draft, note })} placeholder="z. B. Geburtstag" />
                  </View>
                </View>
                <Field label="Link" value={draft.link} onChangeText={(link) => setDraft({ ...draft, link })} placeholder="optional" autoCapitalize="none" keyboardType="url" />
                <Button title="Speichern" icon="checkmark" onPress={save} disabled={!draft.text.trim()} />
                {draft.id ? <Button title="Löschen" variant="danger" onPress={() => { deleteGift(draft.id!); setDraft(null); }} /> : null}
              </>
            ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
