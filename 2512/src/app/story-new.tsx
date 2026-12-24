import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../components/DatePicker';
import { Button, Field, Txt } from '../components/ui';
import { dateKey } from '../lib/date';
import { cue } from '../lib/feedback';
import { KINDS } from '../lib/kinds';
import { deleteMedia, pickMedia, type PhotoSource } from '../lib/storage';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import { thumbUri } from '../lib/thumbs';
import type { GeoPoint, MemoryKind } from '../lib/types';
import { useUnsaved } from '../lib/unsaved';

const MAX = 12;

/** so öffnet sich die Story je nach Anlass (gezeichnet in lib/storyHtml) */
const LOOK: Record<MemoryKind, { sub: string; tint: string }> = {
  date: { sub: 'Ein Herz zeichnet sich und öffnet sich zum Foto', tint: '#8c2338' },
  treffen: { sub: 'Zwei Lichter finden sich in der Mitte', tint: '#2c3a6b' },
  besonders: { sub: 'Goldenes Feuerwerk, dann euer Moment', tint: '#4a2468' },
  ausflug: { sub: 'Der Weg läuft über die Karte bis zum Ziel', tint: '#557545' },
  urlaub: { sub: 'Das Flugzeug taucht durch die Wolken', tint: '#2f86b8' },
  essen: { sub: 'Die Haube geht hoch, darunter euer Foto', tint: '#b8462a' },
  alltag: { sub: 'Die Sonne geht auf', tint: '#b8791f' },
};

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

export default function NewStory() {
  const { addMemory } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<MemoryKind>('date');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(dateKey());
  const [photos, setPhotos] = useState<string[]>([]);
  const [geo, setGeo] = useState<GeoPoint | undefined>();
  const [busy, setBusy] = useState(false);
  const dateTouched = useRef(false);
  const added = useRef<string[]>([]);
  const saved = useRef(false);
  const allowLeave = useUnsaved('Story verwerfen?', [title, photos]);

  // abgebrochen: die schon kopierten Fotos wieder wegräumen
  useEffect(
    () => () => {
      if (!saved.current) added.current.forEach((n) => deleteMedia(n, 'photos'));
    },
    [],
  );

  const pick = async (source: PhotoSource) => {
    try {
      setBusy(true);
      const picked = await pickMedia(source, { videos: false });
      added.current.push(...picked.map((m) => m.name));
      if (photos.length + picked.length > MAX) notify('Fotos', `Eine Story zeigt höchstens ${MAX} Fotos. Die ersten ${MAX} sind dabei.`);
      setPhotos((p) => [...p, ...picked.map((m) => m.name)].slice(0, MAX));
      setGeo((g) => g ?? picked.find((m) => m.geo)?.geo);
      const day = picked.map((m) => m.date).filter((d): d is string => !!d).sort()[0];
      if (day && day <= dateKey() && !dateTouched.current) setDate(day);
    } catch (e) {
      notify('Fotos', e instanceof Error ? e.message : 'Die Fotos konnten nicht gespeichert werden.');
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (saved.current) return;
    if (!photos.length) return notify('Fotos fehlen', 'Nimm mindestens ein Foto für die Story.');
    if (date > dateKey()) return notify('Datum', 'Eine Story erzählt etwas, das schon war. Wähl heute oder einen früheren Tag.');
    const label = KINDS.find((k) => k.value === kind)?.label ?? 'Story';
    const id = addMemory({ title: title.trim() || label, date, kind, photos, cover: 0, favorite: false, geo, story: true });
    saved.current = true;
    added.current.filter((n) => !photos.includes(n)).forEach((n) => deleteMedia(n, 'photos'));
    cue('heart', 'success');
    allowLeave();
    router.replace({ pathname: '/story', params: { s: `id:${id}` } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 22, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 10 }}>
          <Txt variant="label">Fotos</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {photos.map((p, i) => (
              <View key={p} style={{ width: 96, height: 128, borderRadius: radius.md, overflow: 'hidden' }}>
                <Image source={{ uri: thumbUri(p) }} style={{ flex: 1, backgroundColor: colors.cardAlt }} contentFit="cover" />
                <Pressable onPress={() => setPhotos((x) => x.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel={`Foto ${i + 1} entfernen`} style={{ position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="close" size={16} color="#fff" />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX ? (
              <>
                <Add icon="images" label="Galerie" onPress={() => void pick('library')} disabled={busy} />
                <Add icon="camera" label="Kamera" onPress={() => void pick('camera')} disabled={busy} />
              </>
            ) : null}
            {busy ? <ActivityIndicator color={colors.primary} style={{ marginHorizontal: 12 }} /> : null}
          </ScrollView>
          <Txt variant="small">Das erste Foto öffnet die Story.</Txt>
        </View>

        <Field label="Titel" value={title} onChangeText={setTitle} placeholder="z. B. Unser Abend am See" icon="text" maxLength={60} />

        <View style={{ gap: 10 }}>
          <Txt variant="label">Was war das?</Txt>
          {KINDS.map((k) => {
            const on = kind === k.value;
            return (
              <Pressable
                key={k.value}
                onPress={() => { cue('tick', 'select'); setKind(k.value); }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 2, borderColor: on ? colors.primary : colors.card, padding: 11, opacity: pressed ? 0.8 : 1 })}
              >
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: LOOK[k.value].tint, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={k.icon} size={19} color="#fff" />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15.5 }}>{k.label}</Text>
                  <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>{LOOK[k.value].sub}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <DateField label="Datum" value={date} onChange={(v) => { if (v) { dateTouched.current = true; setDate(v); } }} />
        <View style={{ gap: 10 }}>
          <Button title="Story erstellen" icon="sparkles" onPress={save} loading={busy} />
          <Txt variant="small">Sie bekommt einen eigenen Kreis auf der Startseite und liegt auch bei euren Erinnerungen.</Txt>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Add({ icon, label, onPress, disabled }: { icon: 'images' | 'camera'; label: string; onPress: () => void; disabled: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => ({ width: 96, height: 128, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.faint, alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 })}>
      <Ionicons name={icon} size={24} color={colors.muted} />
      <Text style={{ color: colors.muted, fontFamily: font.sansMedium, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
