import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { parseKey } from '../lib/date';
import { euro } from '../lib/ideas';
import { addPhotos, deletePhoto, photoUri, uid, type PhotoSource } from '../lib/storage';
import { font, radius, useTheme } from '../lib/theme';
import type { Booking, BookingKind, Person } from '../lib/types';
import { DateField } from './DatePicker';
import { Button, Field, IconButton, Txt, type IconName } from './ui';
import { ZoomImage } from './ZoomImage';

export const BOOKING_KINDS: { value: BookingKind; label: string; icon: IconName; title: string; from: string; to: string }[] = [
  { value: 'flug', label: 'Flug', icon: 'airplane-outline', title: 'z. B. LH 714', from: 'Abflug, z. B. Frankfurt', to: 'Ankunft, z. B. Tokio Haneda' },
  { value: 'hotel', label: 'Unterkunft', icon: 'bed-outline', title: 'z. B. Hotel Gracery', from: 'Adresse', to: '' },
  { value: 'zug', label: 'Zug/Bus', icon: 'train-outline', title: 'z. B. Shinkansen Hikari', from: 'Von', to: 'Nach' },
  { value: 'auto', label: 'Mietwagen', icon: 'car-outline', title: 'z. B. Sixt', from: 'Abholung', to: 'Rückgabe' },
  { value: 'aktivitaet', label: 'Aktivität', icon: 'ticket-outline', title: 'z. B. teamLab Planets', from: 'Ort', to: '' },
  { value: 'sonstiges', label: 'Sonstiges', icon: 'ellipsis-horizontal-circle-outline', title: 'Titel', from: 'Ort', to: '' },
];
export const kindInfo = (k: BookingKind) => BOOKING_KINDS.find((x) => x.value === k) ?? BOOKING_KINDS[BOOKING_KINDS.length - 1];

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const shortDay = (key: string) => {
  const d = parseKey(key);
  return `${WD[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;
};
const sortKey = (b: Booking) => `${b.date ?? '9999'} ${b.time ?? '99:99'}`;
export const sortBookings = (list: Booking[]) => [...list].sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));

/** "Fr 12.06. · 10:35 → Sa 13.06. · 06:20" */
function when(b: Booking): string {
  const start = [b.date ? shortDay(b.date) : '', b.time ?? ''].filter(Boolean).join(' · ');
  const endDay = b.endDate && b.endDate !== b.date ? shortDay(b.endDate) : '';
  const end = [endDay, b.endTime ?? ''].filter(Boolean).join(' · ');
  if (start && end) return `${start} → ${end}`;
  return start || end;
}

function parseAmount(t: string): number | undefined {
  const n = Number(t.replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) && t.trim() ? n : undefined;
}
const cleanTime = (t: string) => {
  const m = t.trim().match(/^(\d{1,2})[:.]?(\d{2})$/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : undefined;
};

/** the trip's flights, hotels, trains … in time order */
export function BookingList({ bookings, names, onChange }: { bookings: Booking[]; names: Record<Person, string>; onChange: (list: Booking[]) => void }) {
  const { colors } = useTheme();
  const [edit, setEdit] = useState<Booking | null>(null);
  const sorted = sortBookings(bookings);
  const save = (b: Booking) => {
    onChange(bookings.some((x) => x.id === b.id) ? bookings.map((x) => (x.id === b.id ? b : x)) : [...bookings, b]);
    setEdit(null);
  };
  return (
    <View style={{ gap: 10 }}>
      {sorted.map((b) => {
        const k = kindInfo(b.kind);
        const route = [b.from, b.to].filter(Boolean).join(' → ');
        return (
          <Pressable key={b.id} onPress={() => setEdit(b)} style={({ pressed }) => ({ flexDirection: 'row', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.bg, opacity: pressed ? 0.75 : 1 })}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={k.icon} size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Text numberOfLines={1} style={{ flex: 1, color: colors.text, fontFamily: font.sansSemi, fontSize: 15 }}>{b.title || k.label}</Text>
                {b.price != null ? <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 14 }}>{euro(b.price)}</Text> : null}
              </View>
              {when(b) ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>{when(b)}</Text> : null}
              {route ? <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>{route}</Text> : null}
              {b.code || b.paidBy || b.docs?.length ? (
                <Text numberOfLines={1} style={{ color: colors.faint, fontFamily: font.sans, fontSize: 12.5 }}>
                  {[b.code ? `Buchung: ${b.code}` : '', b.paidBy ? `bezahlt von ${names[b.paidBy]}` : '', b.docs?.length ? `${b.docs.length} ${b.docs.length === 1 ? 'Dokument' : 'Dokumente'}` : ''].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
            </View>
          </Pressable>
        );
      })}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {BOOKING_KINDS.slice(0, 5).map((k) => (
          <Pressable key={k.value} onPress={() => setEdit({ id: uid('b_'), kind: k.value, title: '' })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.7 : 1 })}>
            <Ionicons name="add" size={14} color={colors.text} />
            <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{k.label}</Text>
          </Pressable>
        ))}
      </View>
      {edit ? (
        <BookingEditor
          booking={edit}
          names={names}
          isNew={!bookings.some((x) => x.id === edit.id)}
          onClose={() => setEdit(null)}
          onSave={save}
          onDelete={() => {
            const old = bookings.find((x) => x.id === edit.id);
            old?.docs?.forEach(deletePhoto);
            onChange(bookings.filter((x) => x.id !== edit.id));
            setEdit(null);
          }}
        />
      ) : null}
    </View>
  );
}

function BookingEditor({ booking, names, isNew, onClose, onSave, onDelete }: { booking: Booking; names: Record<Person, string>; isNew: boolean; onClose: () => void; onSave: (b: Booking) => void; onDelete: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [b, setB] = useState<Booking>(booking);
  const [time, setTime] = useState(booking.time ?? '');
  const [endTime, setEndTime] = useState(booking.endTime ?? '');
  const [price, setPrice] = useState(booking.price != null ? String(booking.price).replace('.', ',') : '');
  const k = kindInfo(b.kind);
  const set = (patch: Partial<Booking>) => setB((x) => ({ ...x, ...patch }));
  const isHotel = b.kind === 'hotel';
  const timeOk = (!time.trim() || cleanTime(time)) && (!endTime.trim() || cleanTime(endTime));
  const [viewDoc, setViewDoc] = useState<string | null>(null);
  const docs = b.docs ?? [];
  const before = new Set(booking.docs ?? []);
  const addDoc = async (source: PhotoSource) => {
    try {
      const names = await addPhotos(source, source === 'library');
      if (names.length) set({ docs: [...docs, ...names] });
    } catch (e) {
      Alert.alert('Foto', e instanceof Error ? e.message : String(e));
    }
  };
  // files added here but not saved are removed again
  const cancel = () => {
    docs.filter((d) => !before.has(d)).forEach(deletePhoto);
    onClose();
  };

  const submit = () => {
    (booking.docs ?? []).filter((d) => !docs.includes(d)).forEach(deletePhoto);
    onSave({
      ...b,
      title: b.title.trim(),
      from: b.from?.trim() || undefined,
      to: b.to?.trim() || undefined,
      code: b.code?.trim() || undefined,
      notes: b.notes?.trim() || undefined,
      time: cleanTime(time),
      endTime: cleanTime(endTime),
      price: parseAmount(price),
      docs: docs.length ? docs : undefined,
    });
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={cancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 8 }}>
          <Txt variant="h2" style={{ flex: 1 }}>{isNew ? `${k.label} hinzufügen` : k.label}</Txt>
          <IconButton icon="close" onPress={cancel} label="Schließen" />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 14, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {BOOKING_KINDS.map((x) => (
              <Pressable key={x.value} onPress={() => set({ kind: x.value })} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: b.kind === x.value ? colors.text : colors.card }}>
                <Ionicons name={x.icon} size={14} color={b.kind === x.value ? colors.bg : colors.text} />
                <Text style={{ color: b.kind === x.value ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{x.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Field label={b.kind === 'flug' ? 'Flugnummer / Airline' : 'Name'} value={b.title} onChangeText={(title) => set({ title })} placeholder={k.title} />
          <DateField label={isHotel ? 'Check-in' : b.kind === 'auto' ? 'Abholung' : 'Datum'} value={b.date} onChange={(date) => set({ date })} allowClear />
          <Field label={isHotel ? 'Check-in ab (optional)' : 'Uhrzeit (optional)'} value={time} onChangeText={setTime} placeholder="z. B. 10:35" keyboardType="numbers-and-punctuation" icon="time-outline" />
          <DateField label={isHotel ? 'Check-out' : b.kind === 'auto' ? 'Rückgabe' : 'Ankunft / Ende (optional)'} value={b.endDate} onChange={(endDate) => set({ endDate })} allowClear />
          <Field label={isHotel ? 'Check-out bis (optional)' : 'Ankunftszeit (optional)'} value={endTime} onChangeText={setEndTime} placeholder="z. B. 06:20" keyboardType="numbers-and-punctuation" icon="time-outline" />
          {!timeOk ? <Txt variant="small" color={colors.danger}>Uhrzeit bitte als HH:MM eingeben, z. B. 09:45.</Txt> : null}
          <Field label={k.to ? 'Von' : 'Ort / Adresse'} value={b.from ?? ''} onChangeText={(from) => set({ from })} placeholder={k.from} icon="location-outline" />
          {k.to ? <Field label="Nach" value={b.to ?? ''} onChangeText={(to) => set({ to })} placeholder={k.to} icon="flag-outline" /> : null}
          <Field label="Buchungsnummer / Sitzplatz" value={b.code ?? ''} onChangeText={(code) => set({ code })} placeholder="z. B. X7K2PQ · Sitz 32A" autoCapitalize="characters" icon="barcode-outline" />
          <Field label="Preis (€)" value={price} onChangeText={setPrice} placeholder="z. B. 1.240" keyboardType="decimal-pad" icon="wallet-outline" />
          <View style={{ gap: 8 }}>
            <Txt variant="label">Bezahlt von</Txt>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {([undefined, 'a', 'b'] as (Person | undefined)[]).map((p) => (
                <Pressable key={p ?? 'none'} onPress={() => set({ paidBy: p })} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm, backgroundColor: b.paidBy === p ? colors.text : colors.card }}>
                  <Text style={{ color: b.paidBy === p ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 13.5 }}>{p ? names[p] : 'Offen'}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Field label="Notizen" value={b.notes ?? ''} onChangeText={(notes) => set({ notes })} multiline placeholder="Gepäck, Terminal, Frühstück …" icon="document-text-outline" />
          <View style={{ gap: 8 }}>
            <Txt variant="label">Tickets & Dokumente</Txt>
            {docs.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {docs.map((d) => (
                  <Pressable key={d} onPress={() => setViewDoc(d)}>
                    <Image source={{ uri: photoUri(d) }} style={{ width: 74, height: 98, borderRadius: 8, backgroundColor: colors.card }} contentFit="cover" />
                    <Pressable onPress={() => set({ docs: docs.filter((x) => x !== d) })} hitSlop={8} style={{ position: 'absolute', right: 3, top: 3, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 999, padding: 2 }} accessibilityLabel="Dokument entfernen">
                      <Ionicons name="close" size={13} color="#fff" />
                    </Pressable>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button title="Foto machen" icon="camera-outline" variant="secondary" onPress={() => void addDoc('camera')} style={{ flex: 1 }} />
              <Button title="Aus Galerie" icon="images-outline" variant="secondary" onPress={() => void addDoc('library')} style={{ flex: 1 }} />
            </View>
            <Txt variant="small">Z. B. Bordkarte, Hotelbestätigung, Screenshot vom Ticket.</Txt>
          </View>
          <Button title="Speichern" icon="checkmark" onPress={submit} disabled={!timeOk} />
          {!isNew ? <Button title="Löschen" icon="trash-outline" variant="danger" onPress={onDelete} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
      {viewDoc ? <DocViewer name={viewDoc} onClose={() => setViewDoc(null)} /> : null}
    </Modal>
  );
}

/** a ticket photo full screen, pinch to zoom */
function DocViewer({ name, onClose }: { name: string; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
        <ZoomImage uri={photoUri(name)} width={width} height={height} onZoomChange={() => {}} />
        <IconButton icon="close" color="#fff" onPress={onClose} label="Schließen" style={{ position: 'absolute', top: insets.top + 8, right: 12 }} />
      </GestureHandlerRootView>
    </Modal>
  );
}
