import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../components/DatePicker';
import { Button, Chip, Field, Txt } from '../components/ui';
import { dateKey } from '../lib/date';
import { KINDS } from '../lib/kinds';
import { addPhotos, deletePhoto, photoUri, type PhotoSource } from '../lib/storage';
import { useStore } from '../lib/store';
import { radius, useTheme } from '../lib/theme';
import type { MemoryKind } from '../lib/types';

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

export default function EditMemory() {
  const params = useLocalSearchParams<{ id?: string; title?: string; kind?: MemoryKind; place?: string }>();
  const id = params.id;
  const { data, addMemory, updateMemory } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const existing = id ? data.memories.find((m) => m.id === id) : undefined;

  const [title, setTitle] = useState(existing?.title ?? params.title ?? '');
  const [date, setDate] = useState(existing?.date ?? dateKey());
  const [kind, setKind] = useState<MemoryKind>(existing?.kind ?? (KINDS.some((k) => k.value === params.kind) ? params.kind! : 'date'));
  const [place, setPlace] = useState(existing?.place ?? params.place ?? '');
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [note, setNote] = useState(existing?.note ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.photos ?? []);
  const [cover, setCover] = useState(existing?.cover ?? 0);
  const [favorite, setFavorite] = useState(existing?.favorite ?? false);
  const [busy, setBusy] = useState(false);

  // photos copied during this edit; removed again if the edit is cancelled
  const added = useRef(new Set<string>());
  const saved = useRef(false);

  useEffect(() => {
    navigation.setOptions({ title: existing ? 'Bearbeiten' : 'Neue Erinnerung' });
  }, [navigation, existing]);

  useEffect(
    () => () => {
      if (!saved.current) added.current.forEach(deletePhoto);
    },
    [],
  );

  const pick = async (source: PhotoSource) => {
    try {
      setBusy(true);
      const names = await addPhotos(source);
      names.forEach((n) => added.current.add(n));
      if (names.length) setPhotos((p) => [...p, ...names]);
    } catch (e) {
      notify('Fotos', e instanceof Error ? e.message : 'Die Fotos konnten nicht gespeichert werden.');
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = (i: number) => {
    setPhotos((p) => p.filter((_, j) => j !== i));
    setCover((c) => (i === c ? 0 : i < c ? c - 1 : c));
  };

  const save = () => {
    const t = title.trim();
    if (!t) {
      notify('Titel fehlt', 'Gib der Erinnerung einen kurzen Titel, z. B. „Weihnachtsmarkt“.');
      return;
    }
    const input = { title: t, date, kind, place: place.trim() || undefined, note: note.trim() || undefined, photos, cover: Math.min(cover, Math.max(0, photos.length - 1)), favorite, rating: rating || undefined };
    let targetId = id;
    if (existing) {
      // photos removed while editing are deleted for good
      existing.photos.filter((p) => !photos.includes(p)).forEach(deletePhoto);
      updateMemory(existing.id, input);
    } else {
      targetId = addMemory(input);
    }
    saved.current = true;
    added.current.forEach((n) => { if (!photos.includes(n)) deletePhoto(n); });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (existing) router.back();
    else router.replace({ pathname: '/memory/[id]', params: { id: targetId! } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 10 }}>
          <Txt variant="label">Fotos</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {photos.map((p, i) => (
              <Pressable key={`${p}-${i}`} onPress={() => setCover(i)} style={{ width: 110, height: 140, borderRadius: radius.md, overflow: 'hidden', borderWidth: cover === i ? 3 : 0, borderColor: colors.primary }}>
                <Image source={{ uri: photoUri(p) }} style={{ flex: 1 }} contentFit="cover" />
                {cover === i ? (
                  <View style={{ position: 'absolute', left: 6, bottom: 6, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Titelbild</Text>
                  </View>
                ) : null}
                <Pressable onPress={() => removePhoto(i)} hitSlop={6} style={{ position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="close" size={16} color="#fff" />
                </Pressable>
              </Pressable>
            ))}
            <AddTile icon="images" label="Galerie" onPress={() => void pick('library')} disabled={busy} />
            <AddTile icon="camera" label="Kamera" onPress={() => void pick('camera')} disabled={busy} />
          </ScrollView>
          {photos.length > 1 ? <Txt variant="small">Tipp: Foto antippen, um es als Titelbild zu nehmen.</Txt> : null}
        </View>

        <Field label="Titel" value={title} onChangeText={setTitle} placeholder="z. B. Erstes Date am Hafen" icon="text" maxLength={80} />
        <DateField label="Datum" value={date} onChange={(v) => v && setDate(v)} />

        <View style={{ gap: 8 }}>
          <Txt variant="label">Art</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {KINDS.map((k) => (
              <Chip key={k.value} label={k.label} icon={k.icon} active={kind === k.value} onPress={() => setKind(k.value)} />
            ))}
          </View>
        </View>

        <Field label="Ort" value={place} onChangeText={setPlace} placeholder="z. B. Café am See, Hamburg" icon="location-outline" />
        <Field label="Notiz" value={note} onChangeText={setNote} placeholder="Was war besonders? Was habt ihr gemacht, gegessen, gelacht …" multiline icon="create-outline" />

        <View style={{ gap: 8 }}>
          <Txt variant="label">Wie schön war’s?</Txt>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} hitSlop={4} onPress={() => setRating(rating === n ? 0 : n)} accessibilityLabel={`${n} Herzen`}>
                <Ionicons name={n <= rating ? 'heart' : 'heart-outline'} size={34} color={colors.primary} />
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable onPress={() => setFavorite(!favorite)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14 }}>
          <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={22} color={colors.primary} />
          <Text style={{ flex: 1, color: colors.text, fontSize: 16 }}>Als Favorit markieren</Text>
          <Ionicons name={favorite ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={favorite ? colors.primary : colors.muted} />
        </Pressable>

        <Button title={existing ? 'Speichern' : 'Erinnerung speichern'} icon="checkmark" onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function AddTile({ icon, label, onPress, disabled }: { icon: 'images' | 'camera'; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({ width: 110, height: 140, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 })}
    >
      <Ionicons name={icon} size={28} color={colors.primary} />
      <Text style={{ color: colors.primary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
