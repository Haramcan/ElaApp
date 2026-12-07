import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../components/DatePicker';
import { PlaceField } from '../components/PlacePicker';
import { TimeField } from '../components/TimeField';
import { Button, Chip, Field, Txt } from '../components/ui';
import { VoicePlayer, VoiceRecorder } from '../components/Voice';
import { dateKey } from '../lib/date';
import { KINDS } from '../lib/kinds';
import { resolveSong } from '../lib/song';
import { addPhotos, deleteMedia, photoUri, type PhotoSource } from '../lib/storage';
import { usePeople, useStore } from '../lib/store';
import { radius, useTheme } from '../lib/theme';
import type { GeoPoint, MemoryKind, Person, Perspective, Song } from '../lib/types';

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

type Media = { folder: 'photos' | 'audio'; name: string };

export default function EditMemory() {
  const params = useLocalSearchParams<{ id?: string; title?: string; kind?: MemoryKind; place?: string; lat?: string; lng?: string; date?: string }>();
  const id = params.id;
  const { data, addMemory, updateMemory } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const existing = id ? data.memories.find((m) => m.id === id) : undefined;
  const paramGeo = params.lat && params.lng ? { lat: Number(params.lat), lng: Number(params.lng) } : undefined;

  const [title, setTitle] = useState(existing?.title ?? params.title ?? '');
  const [date, setDate] = useState(existing?.date ?? params.date ?? dateKey());
  const [time, setTime] = useState(existing?.time);
  const [kind, setKind] = useState<MemoryKind>(existing?.kind ?? (KINDS.some((k) => k.value === params.kind) ? params.kind! : 'date'));
  const [place, setPlace] = useState(existing?.place ?? params.place ?? '');
  const [geo, setGeo] = useState<GeoPoint | undefined>(existing?.geo ?? paramGeo);
  const [note, setNote] = useState(existing?.note ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.photos ?? []);
  const [cover, setCover] = useState(existing?.cover ?? 0);
  const [favorite, setFavorite] = useState(existing?.favorite ?? false);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [song, setSong] = useState<Song | undefined>(existing?.song);
  const [songInput, setSongInput] = useState('');
  const [songBusy, setSongBusy] = useState(false);
  const [persp, setPersp] = useState<Partial<Record<Person, Perspective>>>(existing?.perspectives ?? {});
  const [busy, setBusy] = useState(false);
  const isFuture = date > dateKey();

  // media created during this edit; removed again if the edit is cancelled
  const added = useRef<Media[]>([]);
  const saved = useRef(false);

  useEffect(() => {
    navigation.setOptions({ title: existing ? 'Bearbeiten' : 'Neue Erinnerung' });
  }, [navigation, existing]);

  useEffect(
    () => () => {
      if (!saved.current) added.current.forEach((m) => deleteMedia(m.name, m.folder));
    },
    [],
  );

  const pick = async (source: PhotoSource) => {
    try {
      setBusy(true);
      const names = await addPhotos(source);
      names.forEach((name) => added.current.push({ folder: 'photos', name }));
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

  const applySong = async () => {
    if (!songInput.trim()) return;
    setSongBusy(true);
    try {
      setSong(await resolveSong(songInput));
      setSongInput('');
    } finally {
      setSongBusy(false);
    }
  };

  const setP = (who: Person, patch: Partial<Perspective>) => setPersp((p) => ({ ...p, [who]: { ...p[who], ...patch } }));

  const save = () => {
    const t = title.trim();
    if (!t) {
      notify('Titel fehlt', 'Gib der Erinnerung einen kurzen Titel, z. B. „Weihnachtsmarkt“.');
      return;
    }
    const cleanPersp: Partial<Record<Person, Perspective>> = {};
    for (const who of ['a', 'b'] as Person[]) {
      const p = persp[who];
      if (p && (p.text?.trim() || p.voice)) cleanPersp[who] = { text: p.text?.trim() || undefined, voice: p.voice, voiceSec: p.voice ? p.voiceSec : undefined };
    }
    const input = {
      title: t,
      date,
      time: isFuture ? time : undefined,
      kind,
      place: place.trim() || undefined,
      geo: place.trim() ? geo : undefined,
      note: note.trim() || undefined,
      photos,
      cover: Math.min(cover, Math.max(0, photos.length - 1)),
      favorite,
      rating: rating || undefined,
      song,
      perspectives: Object.keys(cleanPersp).length ? cleanPersp : undefined,
    };
    const keepVoices = new Set(Object.values(cleanPersp).map((p) => p?.voice).filter(Boolean));
    if (existing) {
      // media removed while editing is deleted for good
      existing.photos.filter((p) => !photos.includes(p)).forEach((p) => deleteMedia(p, 'photos'));
      Object.values(existing.perspectives ?? {}).forEach((p) => { if (p?.voice && !keepVoices.has(p.voice)) deleteMedia(p.voice, 'audio'); });
      updateMemory(existing.id, input);
    }
    const newId = existing ? existing.id : addMemory(input);
    saved.current = true;
    added.current.forEach((m) => { if (!(m.folder === 'photos' ? photos.includes(m.name) : keepVoices.has(m.name))) deleteMedia(m.name, m.folder); });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (existing) router.back();
    else router.replace({ pathname: '/memory/[id]', params: { id: newId } });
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
        {isFuture ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 12 }}>
              <Ionicons name="hourglass-outline" size={18} color={colors.primary} />
              <Text style={{ flex: 1, color: colors.primary, fontWeight: '600' }}>Datum in der Zukunft → wird als geplantes Date mit Countdown angezeigt.</Text>
            </View>
            <TimeField value={time} onChange={setTime} />
          </>
        ) : null}

        <View style={{ gap: 8 }}>
          <Txt variant="label">Art</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {KINDS.map((k) => (
              <Chip key={k.value} label={k.label} icon={k.icon} active={kind === k.value} onPress={() => setKind(k.value)} />
            ))}
          </View>
        </View>

        <PlaceField value={place} geo={geo} onChange={(t, g) => { setPlace(t); setGeo(g); }} />

        <View style={{ gap: 6 }}>
          <Txt variant="label">Lied des Tages</Txt>
          {song ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 10 }}>
              {song.thumb ? <Image source={{ uri: song.thumb }} style={{ width: 44, height: 44, borderRadius: 6 }} /> : <Ionicons name="musical-notes" size={26} color={colors.primary} />}
              <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontWeight: '600' }} numberOfLines={2}>{song.title || song.url}</Text>
              <Pressable onPress={() => setSong(undefined)} hitSlop={8}>
                <Ionicons name="close-circle" size={22} color={colors.muted} />
              </Pressable>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingLeft: 14, paddingRight: 6 }}>
              <Ionicons name="musical-notes-outline" size={18} color={colors.muted} />
              <TextInput value={songInput} onChangeText={setSongInput} onSubmitEditing={() => void applySong()} returnKeyType="done" placeholder="Spotify-Link einfügen oder Songname" placeholderTextColor={colors.muted} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 16, paddingVertical: 13 }} />
              {songBusy ? <ActivityIndicator color={colors.primary} /> : songInput.trim() ? (
                <Pressable onPress={() => void applySong()} style={{ backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>OK</Text>
                </Pressable>
              ) : null}
            </View>
          )}
          {!song ? <Txt variant="small">In Spotify beim Song: ⋯ → Teilen → Link kopieren.</Txt> : null}
        </View>

        <Field label="Gemeinsame Notiz" value={note} onChangeText={setNote} placeholder="Was war besonders? Was habt ihr gemacht, gegessen, gelacht …" multiline icon="create-outline" />

        <View style={{ gap: 10 }}>
          <Txt variant="label">Eure Sichtweisen</Txt>
          <Txt variant="small">Jeder schreibt oder spricht, wie er den Tag erlebt hat.</Txt>
          {(['a', 'b'] as Person[]).map((who) => {
            const p = persp[who] ?? {};
            return (
              <View key={who} style={{ backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: who === 'a' ? colors.primary : colors.text, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: who === 'a' ? '#fff' : colors.bg, fontWeight: '800' }}>{people[who].slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5 }}>{people[who]}</Text>
                </View>
                <TextInput value={p.text ?? ''} onChangeText={(text) => setP(who, { text })} multiline placeholder={`Was ${people[who]} an dem Tag dachte …`} placeholderTextColor={colors.muted} style={{ color: colors.text, fontSize: 15.5, minHeight: 70, textAlignVertical: 'top', backgroundColor: colors.bg, borderRadius: radius.sm, padding: 10 }} />
                {p.voice ? (
                  <VoicePlayer name={p.voice} sec={p.voiceSec} onDelete={() => setP(who, { voice: undefined, voiceSec: undefined })} />
                ) : Platform.OS !== 'web' ? (
                  <VoiceRecorder onDone={(name, sec) => { added.current.push({ folder: 'audio', name }); setP(who, { voice: name, voiceSec: sec }); }} />
                ) : null}
              </View>
            );
          })}
        </View>

        {!isFuture ? (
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
        ) : null}

        <Pressable onPress={() => setFavorite(!favorite)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14 }}>
          <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={22} color={colors.primary} />
          <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 16 }}>Als Favorit markieren</Text>
          <Ionicons name={favorite ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={favorite ? colors.primary : colors.muted} />
        </Pressable>

        <Button title={existing ? 'Speichern' : isFuture ? 'Date planen' : 'Erinnerung speichern'} icon="checkmark" onPress={save} loading={busy} />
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
