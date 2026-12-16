import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../../components/DatePicker';
import { PlaceSearchModal } from '../../components/PlacePicker';
import { BookingList, kindInfo, sortBookings } from '../../components/TripBookings';
import { TripCurrency, useRates } from '../../components/TripCurrency';
import { TripDays } from '../../components/TripDays';
import { Button, Card, Field, IconButton, Txt } from '../../components/ui';
import { countdown, dateKey, daysBetween } from '../../lib/date';
import { currencyInfo, money, toEuro } from '../../lib/currency';
import { euro, listInfo, PACKING_DEFAULTS } from '../../lib/ideas';
import { uid } from '../../lib/storage';
import { useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { Person, TripPlan } from '../../lib/types';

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
  const [expPaid, setExpPaid] = useState<Person | undefined>();
  const [expForeign, setExpForeign] = useState(false);
  const rates = useRates();
  const names: Record<Person, string> = { a: data.settings.person1?.trim() || 'Person 1', b: data.settings.person2?.trim() || 'Person 2' };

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
  const bookings = trip.bookings ?? [];
  const costs = [...trip.expenses.map((e) => ({ amount: e.amount, paidBy: e.paidBy })), ...bookings.filter((b) => b.price != null).map((b) => ({ amount: b.price!, paidBy: b.paidBy }))];
  const spent = costs.reduce((s, e) => s + e.amount, 0);
  const paidA = costs.filter((c) => c.paidBy === 'a').reduce((s, c) => s + c.amount, 0);
  const paidB = costs.filter((c) => c.paidBy === 'b').reduce((s, c) => s + c.amount, 0);
  // shared trip: whoever paid more gets half the difference back
  const owe = Math.round(((paidA - paidB) / 2) * 100) / 100;
  const packed = trip.checklist.filter((c) => c.done).length;
  const today = dateKey();
  const isTravel = idea.list === 'reisen';

  const addItem = (text: string) => {
    if (!text.trim()) return;
    setTrip({ checklist: [...trip.checklist, { id: uid('k_'), text: text.trim(), done: false }] });
  };

  const foreign = expForeign && trip.currency && rates?.rates[trip.currency] ? trip.currency : undefined;
  const addExpense = () => {
    const typed = parseAmount(expAmount);
    if (!expLabel.trim() || typed == null) return;
    const amount = foreign ? toEuro(typed, foreign, rates!) : typed;
    if (amount == null) return;
    setTrip({ expenses: [...trip.expenses, { id: uid('e_'), label: expLabel.trim(), amount, paidBy: expPaid, original: foreign ? { amount: typed, currency: foreign } : undefined }] });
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

  /** a written summary of the trip for its memory: route, bookings, day plan, costs */
  const tripStory = () => {
    const lines: string[] = [];
    if (trip.date) {
      const n = trip.endDate && trip.endDate >= trip.date ? daysBetween(trip.date, trip.endDate) + 1 : 1;
      lines.push(`${idea.text} · ${trip.date.split('-').reverse().join('.')}${trip.endDate && trip.endDate !== trip.date ? `–${trip.endDate.split('-').reverse().join('.')}` : ''}${n > 1 ? ` (${n} Tage)` : ''}`);
    }
    const bs = sortBookings(bookings);
    if (bs.length) lines.push('', 'Unterwegs:', ...bs.map((b) => `• ${b.title || kindInfo(b.kind).label}${b.from || b.to ? ` (${[b.from, b.to].filter(Boolean).join(' → ')})` : ''}`));
    const ds = (trip.days ?? []).filter((d) => d.stops.length);
    if (ds.length && trip.date) lines.push('', 'Was wir gemacht haben:', ...ds.map((d) => `Tag ${daysBetween(trip.date!, d.date) + 1}: ${d.stops.map((x) => x.text).join(', ')}`));
    if (spent) lines.push('', `Ausgaben: ${euro(spent)}${paidA || paidB ? ` (${names.a} ${euro(paidA)}, ${names.b} ${euro(paidB)})` : ''}`);
    if (trip.notes) lines.push('', trip.notes);
    return lines.join('\n').trim();
  };
  const saveAsMemory = () =>
    router.push({ pathname: '/edit', params: { title: idea.text, kind: 'urlaub', date: trip.date ?? today, place: idea.text, note: tripStory(), ...(idea.geo ? { lat: String(idea.geo.lat), lng: String(idea.geo.lng) } : {}) } });

  const markDone = () => {
    setIdeaDone(idea.id, !idea.done);
    if (!idea.done) {
      if (isTravel) confirm('Willkommen zurück! ✈️', 'Gleich ein Reise-Tagebuch anlegen? Ablauf, Tagesplan und Ausgaben stehen schon drin – ihr müsst nur noch Fotos hinzufügen.', 'Ja, anlegen', saveAsMemory);
      else confirm('Erledigt', 'Gleich eine Erinnerung mit Fotos dazu anlegen?', 'Ja, anlegen', planAsDate);
    }
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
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

      {isTravel ? (
        <Card style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Txt variant="h2">Reiseablauf</Txt>
            <Txt variant="small">Flüge, Unterkunft, Züge und Aktivitäten mit Zeiten und Preisen – Preise zählen automatisch zum Budget.</Txt>
          </View>
          <BookingList bookings={bookings} names={names} onChange={(list) => setTrip({ bookings: list })} />
        </Card>
      ) : null}

      {isTravel ? (
        <Card style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Txt variant="h2">Tagesplan</Txt>
            <Txt variant="small">Was ihr an welchem Tag macht – mit Uhrzeit und Ort.</Txt>
          </View>
          <TripDays start={trip.date} end={trip.endDate} days={trip.days ?? []} bookings={bookings} onChange={(days) => setTrip({ days })} />
        </Card>
      ) : null}

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt variant="h2" style={{ flex: 1 }}>Budget</Txt>
          {trip.budget ? <Text style={{ color: spent > trip.budget ? colors.danger : colors.muted, fontFamily: font.sansSemi }}>{euro(spent)} / {euro(trip.budget)}</Text> : spent ? <Text style={{ color: colors.muted, fontFamily: font.sansSemi }}>{euro(spent)}</Text> : null}
        </View>
        {isTravel ? <TripCurrency currency={trip.currency} rates={rates} onChange={(currency) => { setTrip({ currency }); if (!currency) setExpForeign(false); }} /> : null}
        <Field label="Geplantes Budget (€)" value={budgetText} onChangeText={(t) => { setBudgetText(t); setTrip({ budget: parseAmount(t) }); }} keyboardType="decimal-pad" placeholder="z. B. 800" icon="wallet-outline" />
        {trip.budget ? (
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(100, (spent / trip.budget) * 100)}%`, height: '100%', backgroundColor: spent > trip.budget ? colors.danger : colors.primary }} />
          </View>
        ) : null}
        {trip.expenses.map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: font.sans, color: colors.text, fontSize: 15 }}>{e.label}</Text>
              {e.original ? <Text style={{ fontFamily: font.sans, color: colors.muted, fontSize: 12 }}>{money(e.original.amount, e.original.currency)}</Text> : null}
            </View>
            <PersonChip who={e.paidBy} names={names} empty="geteilt" onPress={() => setTrip({ expenses: trip.expenses.map((x) => (x.id === e.id ? { ...x, paidBy: nextPerson(x.paidBy) } : x)) })} />
            <Text style={{ color: colors.text, fontFamily: font.sansSemi }}>{euro(e.amount)}</Text>
            <IconButton icon="close" size={16} color={colors.muted} onPress={() => setTrip({ expenses: trip.expenses.filter((x) => x.id !== e.id) })} style={{ width: 30, height: 30 }} label="Entfernen" />
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput value={expLabel} onChangeText={setExpLabel} placeholder="z. B. Essen" placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, backgroundColor: colors.bg, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 10, fontSize: 15 }} />
          {trip.currency ? (
            <Pressable onPress={() => setExpForeign((v) => !v)} hitSlop={6} style={{ paddingHorizontal: 8, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.cardAlt }}>
              <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 13 }}>{foreign ? currencyInfo(foreign)?.symbol : '€'}</Text>
            </Pressable>
          ) : null}
          <TextInput value={expAmount} onChangeText={setExpAmount} placeholder={foreign ? currencyInfo(foreign)?.symbol : '€'} keyboardType="decimal-pad" placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, width: 70, color: colors.text, backgroundColor: colors.bg, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 10, fontSize: 15 }} />
          <PersonChip who={expPaid} names={names} empty="geteilt" onPress={() => setExpPaid(nextPerson(expPaid))} />
          <IconButton icon="add" size={24} color={colors.text} onPress={addExpense} label="Ausgabe hinzufügen" />
        </View>
        {trip.budget && spent <= trip.budget && spent > 0 ? <Txt variant="small">Noch {euro(trip.budget - spent)} übrig.</Txt> : null}
        {paidA || paidB ? (
          <View style={{ borderTopWidth: 1, borderColor: colors.hairline, paddingTop: 10, gap: 2 }}>
            <Text style={{ fontFamily: font.sans, color: colors.muted, fontSize: 13.5 }}>{names.a} hat {euro(paidA)} bezahlt, {names.b} {euro(paidB)}.</Text>
            <Text style={{ fontFamily: font.sansSemi, color: colors.text, fontSize: 14.5 }}>
              {owe === 0 ? 'Ihr seid quitt.' : owe > 0 ? `${names.b} gibt ${names.a} ${euro(owe)} zurück.` : `${names.a} gibt ${names.b} ${euro(-owe)} zurück.`}
            </Text>
          </View>
        ) : null}
        <Txt variant="small">Tippe auf „geteilt“, um festzulegen, wer bezahlt hat.{trip.currency ? ` Mit „€“ gibst du Beträge in ${currencyInfo(trip.currency)?.label ?? trip.currency} ein – sie werden automatisch umgerechnet.` : ''}</Txt>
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
            {isTravel ? <PersonChip who={c.who} names={names} empty="beide" onPress={() => setTrip({ checklist: trip.checklist.map((x) => (x.id === c.id ? { ...x, who: nextPerson(x.who) } : x)) })} /> : null}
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

      {isTravel && trip.date && trip.date <= today ? <Button title="Reise-Tagebuch anlegen" icon="book-outline" variant="secondary" onPress={saveAsMemory} /> : null}
      <Button title="Als Date/Termin planen" icon="calendar" variant="secondary" onPress={planAsDate} />
      <Button title={idea.done ? 'Wieder als offen markieren' : 'Erledigt!'} icon={idea.done ? 'arrow-undo' : 'checkmark-circle'} onPress={markDone} />
      <Button title="Löschen" icon="trash-outline" variant="danger" onPress={() => confirm('Eintrag löschen?', `„${idea.text}“`, 'Löschen', () => { deleteIdea(idea.id); router.back(); })} />
    </ScrollView>
  );
}

const nextPerson = (p: Person | undefined): Person | undefined => (p === undefined ? 'a' : p === 'a' ? 'b' : undefined);

/** small tappable name chip: undefined → name 1 → name 2 → undefined */
function PersonChip({ who, names, empty, onPress }: { who?: Person; names: Record<Person, string>; empty: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={6} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: who ? colors.primary : colors.border, backgroundColor: who ? colors.cardAlt : 'transparent', maxWidth: 90 }}>
      <Text numberOfLines={1} style={{ color: who ? colors.text : colors.muted, fontFamily: font.sansMedium, fontSize: 12 }}>{who ? names[who] : empty}</Text>
    </Pressable>
  );
}
