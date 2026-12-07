import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../../components/DatePicker';
import { PlaceSearchModal } from '../../components/PlacePicker';
import { Button, Card, Field, IconButton, Txt } from '../../components/ui';
import { countdown, dateKey, daysBetween } from '../../lib/date';
import { euro, listInfo, PACKING_DEFAULTS } from '../../lib/ideas';
import { uid } from '../../lib/storage';
import { useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { TripPlan } from '../../lib/types';

const EMPTY_TRIP: TripPlan = { expenses: [], checklist: [] };

function parseAmount(t: string): number | undefined {
  const n = Number(t.replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) && t.trim() ? n : undefined;
}

export default function IdeaDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, updateIdea, setIdeaDone, deleteIdea } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const idea = data.ideas.find((i) => i.id === id);
  const info = listInfo(idea?.list);
  const [newItem, setNewItem] = useState('');
  const [pickPlace, setPickPlace] = useState(false);
  const [expLabel, setExpLabel] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [budgetText, setBudgetText] = useState(idea?.trip?.budget != null ? String(idea.trip.budget) : '');

  useEffect(() => {
    navigation.setOptions({ title: info.label });
  }, [navigation, info.label]);

  if (!idea) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Txt>Diesen Eintrag gibt es nicht mehr.</Txt>
      </View>
    );
  }

  const trip = idea.trip ?? EMPTY_TRIP;
  const setTrip = (patch: Partial<TripPlan>) => updateIdea(idea.id, { trip: { ...trip, ...patch } });
  const spent = trip.expenses.reduce((s, e) => s + e.amount, 0);
  const packed = trip.checklist.filter((c) => c.done).length;
  const today = dateKey();
  const isTravel = idea.list === 'reisen';

  const addItem = (text: string) => {
    if (!text.trim()) return;
    setTrip({ checklist: [...trip.checklist, { id: uid('k_'), text: text.trim(), done: false }] });
  };

  const addExpense = () => {
    const amount = parseAmount(expAmount);
    if (!expLabel.trim() || amount == null) return;
    setTrip({ expenses: [...trip.expenses, { id: uid('e_'), label: expLabel.trim(), amount }] });
    setExpLabel('');
    setExpAmount('');
  };

  const confirm = (title: string, msg: string, ok: string, fn: () => void) => {
    if (Platform.OS === 'web') {
      if ((globalThis as any).confirm?.(`${title}\n${msg}`)) fn();
      return;
    }
    Alert.alert(title, msg, [{ text: 'Abbrechen', style: 'cancel' }, { text: ok, onPress: fn }]);
  };

  const planAsDate = () =>
    router.push({ pathname: '/edit', params: { title: idea.text, kind: idea.kind ?? info.kind, date: trip.date ?? today, place: idea.list === 'dates' ? '' : idea.text, ...(idea.geo ? { lat: String(idea.geo.lat), lng: String(idea.geo.lng) } : {}) } });

  const markDone = () => {
    setIdeaDone(idea.id, !idea.done);
    if (!idea.done) confirm('Erledigt', 'Gleich eine Erinnerung mit Fotos dazu anlegen?', 'Ja, anlegen', planAsDate);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name={info.icon} size={16} color={colors.muted} />
        <Txt variant="label">{info.label}{idea.done ? ' · erledigt ✓' : ''}</Txt>
      </View>
      <Field label="Titel" value={idea.text} onChangeText={(text) => updateIdea(idea.id, { text })} icon="text" />
      {idea.list !== 'dates' ? (
        <Pressable onPress={() => setPickPlace(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14, opacity: pressed ? 0.75 : 1 })}>
          <Ionicons name={idea.geo ? 'location' : 'location-outline'} size={20} color={colors.primary} />
          <Text style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, fontSize: 15 }}>{idea.geo ? 'Auf der Karte markiert' : 'Noch nicht auf der Karte'}</Text>
          <Text style={{ color: colors.primary, fontFamily: font.sansSemi }}>{idea.geo ? 'Ändern' : 'Ort wählen'}</Text>
        </Pressable>
      ) : null}
      <PlaceSearchModal visible={pickPlace} initial={idea.text} onClose={() => setPickPlace(false)} onPick={(p) => { updateIdea(idea.id, { geo: p.geo }); setPickPlace(false); }} />

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">{isTravel ? 'Reisezeitraum' : 'Wann?'}</Txt>
        <DateField label={isTravel ? 'Hinreise' : 'Datum'} value={trip.date} onChange={(v) => setTrip({ date: v })} allowClear />
        {isTravel ? <DateField label="Rückreise" value={trip.endDate} onChange={(v) => setTrip({ endDate: v })} allowClear /> : null}
        {trip.date && trip.date >= today ? (
          <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.hairline, paddingVertical: 14, alignItems: 'center', gap: 2 }}>
            <Text style={{ color: colors.text, fontSize: 26, fontFamily: font.serifItalic }}>{countdown(trip.date)}</Text>
            {trip.endDate && trip.endDate >= trip.date ? <Text style={{ fontFamily: font.sans, color: colors.muted }}>{daysBetween(trip.date, trip.endDate) + 1} Tage unterwegs</Text> : null}
          </View>
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt variant="h2" style={{ flex: 1 }}>Budget</Txt>
          {trip.budget ? <Text style={{ color: spent > trip.budget ? colors.danger : colors.muted, fontFamily: font.sansSemi }}>{euro(spent)} / {euro(trip.budget)}</Text> : spent ? <Text style={{ color: colors.muted, fontFamily: font.sansSemi }}>{euro(spent)}</Text> : null}
        </View>
        <Field label="Geplantes Budget (€)" value={budgetText} onChangeText={(t) => { setBudgetText(t); setTrip({ budget: parseAmount(t) }); }} keyboardType="decimal-pad" placeholder="z. B. 800" icon="wallet-outline" />
        {trip.budget ? (
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(100, (spent / trip.budget) * 100)}%`, height: '100%', backgroundColor: spent > trip.budget ? colors.danger : colors.primary }} />
          </View>
        ) : null}
        {trip.expenses.map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, fontSize: 15 }}>{e.label}</Text>
            <Text style={{ color: colors.text, fontFamily: font.sansSemi }}>{euro(e.amount)}</Text>
            <IconButton icon="close" size={16} color={colors.muted} onPress={() => setTrip({ expenses: trip.expenses.filter((x) => x.id !== e.id) })} style={{ width: 30, height: 30 }} label="Entfernen" />
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput value={expLabel} onChangeText={setExpLabel} placeholder="Ausgabe, z. B. Flug" placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, backgroundColor: colors.bg, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 10, fontSize: 15 }} />
          <TextInput value={expAmount} onChangeText={setExpAmount} placeholder="€" keyboardType="decimal-pad" placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, width: 80, color: colors.text, backgroundColor: colors.bg, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 10, fontSize: 15 }} />
          <IconButton icon="add" size={24} color={colors.text} onPress={addExpense} label="Ausgabe hinzufügen" />
        </View>
        {trip.budget && spent <= trip.budget && spent > 0 ? <Txt variant="small">Noch {euro(trip.budget - spent)} übrig.</Txt> : null}
      </Card>

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt variant="h2" style={{ flex: 1 }}>{isTravel ? 'Packliste' : 'Checkliste'}</Txt>
          {trip.checklist.length ? <Text style={{ color: colors.muted, fontFamily: font.sansSemi }}>{packed}/{trip.checklist.length}</Text> : null}
        </View>
        {trip.checklist.map((c) => (
          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable hitSlop={8} onPress={() => setTrip({ checklist: trip.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) })}>
              <Ionicons name={c.done ? 'checkbox' : 'square-outline'} size={24} color={c.done ? colors.primary : colors.muted} />
            </Pressable>
            <Text style={{ fontFamily: font.sans, flex: 1, color: c.done ? colors.muted : colors.text, fontSize: 15, textDecorationLine: c.done ? 'line-through' : 'none' }}>{c.text}</Text>
            <IconButton icon="close" size={16} color={colors.muted} onPress={() => setTrip({ checklist: trip.checklist.filter((x) => x.id !== c.id) })} style={{ width: 30, height: 30 }} label="Entfernen" />
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput value={newItem} onChangeText={setNewItem} onSubmitEditing={() => { addItem(newItem); setNewItem(''); }} returnKeyType="done" placeholder={isTravel ? 'Was muss mit?' : 'Was ist noch zu tun?'} placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, backgroundColor: colors.bg, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 10, fontSize: 15 }} />
          <IconButton icon="add" size={24} color={colors.text} onPress={() => { addItem(newItem); setNewItem(''); }} label="Hinzufügen" />
        </View>
        {isTravel ? (
          <Button
            title="Standard-Packliste einfügen"
            icon="bag-handle-outline"
            variant="ghost"
            onPress={() => {
              const have = new Set(trip.checklist.map((c) => c.text.toLowerCase()));
              setTrip({ checklist: [...trip.checklist, ...PACKING_DEFAULTS.filter((t) => !have.has(t.toLowerCase())).map((text) => ({ id: uid('k_'), text, done: false }))] });
            }}
          />
        ) : null}
      </Card>

      <Field label="Notizen" value={trip.notes ?? ''} onChangeText={(t) => setTrip({ notes: t || undefined })} multiline placeholder={isTravel ? 'Hotel, Sehenswürdigkeiten, Restaurants …' : 'Ideen, Links, Details …'} icon="document-text-outline" />

      <Button title="Als Date/Termin planen" icon="calendar" variant="secondary" onPress={planAsDate} />
      <Button title={idea.done ? 'Wieder als offen markieren' : 'Erledigt!'} icon={idea.done ? 'arrow-undo' : 'checkmark-circle'} onPress={markDone} />
      <Button title="Löschen" icon="trash-outline" variant="danger" onPress={() => confirm('Eintrag löschen?', `„${idea.text}“`, 'Löschen', () => { deleteIdea(idea.id); router.back(); })} />
    </ScrollView>
  );
}
