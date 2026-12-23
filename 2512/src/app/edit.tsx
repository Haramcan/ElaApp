import Ionicons from '@expo/vector-icons/Ionicons';
import { cue } from '../lib/feedback';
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
import { reverseGeocode } from '../lib/geo';
import { deleteMedia, pickMedia, type PhotoSource } from '../lib/storage';
import { thumbUri } from '../lib/thumbs';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import { isVideo, type GeoPoint, type MemoryKind, type Person, type Perspective, type Song } from '../lib/types';
import { useUnsaved } from '../lib/unsaved';

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

type Media = { folder: 'photos' | 'audio'; name: string };

export default function EditMemory() {
  const params = useLocalSearchParams<{ id?: string; title?: string; kind?: MemoryKind; place?: string; lat?: string; lng?: string; date?: string; note?: string }>();
  const id = params.id;
  const { data, addMemory, updateMemory } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const existing = id ? data.memories.find((m) => m.id === id) : undefined;
  const [opened] = useState(existing);
  const paramGeo = params.lat && params.lng ? { lat: Number(params.lat), lng: Number(params.lng) } : undefined;

  const [title, setTitle] = useState(existing?.title ?? params.title ?? '');
  const [date, setDate] = useState(existing?.date ?? params.date ?? dateKey());
  const [time, setTime] = useState(existing?.time);
  const [kind, setKind] = useState<MemoryKind>(existing?.kind ?? (KINDS.some((k) => k.value === params.kind) ? params.kind! : 'date'));
  const [place, setPlace] = useState(existing?.place ?? params.place ?? '');
  const [geo, setGeo] = useState<GeoPoint | undefined>(existing?.geo ?? paramGeo);
  const [note, setNote] = useState(existing?.note ?? params.note ?? '');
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
  const allowLeave = useUnsaved(existing ? 'Änderungen verwerfen?' : 'Erinnerung verwerfen?', [title, date, time, kind, place, note, photos, cover, favorite, rating, song, persp]);
  const dateTouched = useRef(false);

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
      const picked = await pickMedia(source);
      const names = picked.map((m) => m.name);
      names.forEach((name) => added.current.push({ folder: 'photos', name }));
      if (names.length) setPhotos((p) => [...p, ...names]);
      // place and date from the photo itself, if nothing was entered yet
      const withGeo = picked.find((m) => m.geo);
      if (withGeo?.geo && !place.trim() && !geo) {
        setGeo(withGeo.geo);
        const label = await reverseGeocode(withGeo.geo);
        setPlace((cur) => cur || label || 'Ort aus dem Foto');
      }
      const dates = picked.map((m) => m.date).filter((d): d is string => !!d).sort();
      if (dates.length && !existing && !params.date && !dateTouched.current) setDate(dates[0]);
    } catch (e) {
      notify('Fotos', e instanceof Error ? e.message : 'Die Fotos konnten nicht gespeichert werden.');
    } finally {
      setBusy(false);
    }
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= photos.length) return;
    setPhotos((p) => {
      const n = [...p];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
    setCover((c) => (c === i ? j : c === j ? i : c));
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
      notify('Titel fehlt', 'Gib der Erinnerung einen kurzen Titel, z. B. „Erstes Date“.');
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
      draft: undefined,
      perspectives: Object.keys(cleanPersp).length ? cleanPersp : undefined,
    };
    const keepVoices = new Set(Object.values(cleanPersp).map((p) => p?.voice).filter(Boolean));
    if (existing) {
      // media removed while editing is deleted for good
      (opened?.photos ?? []).filter((p) => !photos.includes(p)).forEach((p) => deleteMedia(p, 'photos'));
      Object.values(opened?.perspectives ?? {}).forEach((p) => { if (p?.voice && !keepVoices.has(p.voice)) deleteMedia(p.voice, 'audio'); });
      // nur wirklich Geändertes schreiben – falls währenddessen etwas vom anderen Handy ankam, bleibt es
      const was = opened as Record<string, unknown> | undefined;
      const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null) || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
      // Fotos, die während des Bearbeitens dazukamen, bleiben dabei
      if (opened) input.photos = [...photos, ...existing.photos.filter((p) => !opened.photos.includes(p) && !photos.includes(p))];
      const changed = Object.fromEntries(Object.entries(input).filter(([k, v]) => !was || !same(was[k], v))) as Partial<typeof input>;
      if (Object.keys(changed).length) updateMemory(existing.id, changed);
    }
    const newId = existing ? existing.id : addMemory(input);
    saved.current = true;
    added.current.forEach((m) => { if (!(m.folder === 'photos' ? photos.includes(m.name) : keepVoices.has(m.name))) deleteMedia(m.name, m.folder); });
    cue('heart', 'success');
    allowLeave();
    if (existing) router.back();
    else router.replace({ pathname: '/memory/[id]', params: { id: newId } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 10 }}>
          <Txt variant="label">Fotos</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {photos.map((p, i) => (
              <Pressable key={`${p}-${i}`} onPress={() => setCover(i)} style={{ width: 110, height: 140, borderRadius: radius.md, overflow: 'hidden', borderWidth: cover === i ? 3 : 0, borderColor: colors.primary }}>
                <Image source={{ uri: thumbUri(p) }} style={{ flex: 1, backgroundColor: colors.cardAlt }} contentFit="cover" />
                {isVideo(p) ? (
                  <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="play-circle" size={34} color="rgba(255,255,255,0.9)" />
                  </View>
                ) : null}
                {photos.length > 1 ? (
                  <View style={{ position: 'absolute', right: 6, bottom: 6, flexDirection: 'row', gap: 4 }}>
                    {i > 0 ? (
                      <Pressable onPress={() => move(i, -1)} hitSlop={4} style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="chevron-back" size={14} color="#fff" />
                      </Pressable>
                    ) : null}
                    {i < photos.length - 1 ? (
                      <Pressable onPress={() => move(i, 1)} hitSlop={4} style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="chevron-forward" size={14} color="#fff" />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                {cover === i ? (
                  <View style={{ position: 'absolute', left: 6, bottom: 6, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                    <Text style={{ color: colors.onPrimary, fontSize: 11, fontFamily: font.sansSemi }}>Titelbild</Text>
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
          {photos.length > 1 ? <Txt variant="small">Antippen = Titelbild · Pfeile = Reihenfolge. Fotos und kurze Videos.</Txt> : <Txt variant="small">Fotos und kurze Videos. Ort und Datum werden – wenn vorhanden – aus dem Foto übernommen.</Txt>}
        </View>

        <Field label="Titel" value={title} onChangeText={setTitle} placeholder="z. B. Erstes Date am Hafen" icon="text" maxLength={80} />
        <DateField label="Datum" value={date} onChange={(v) => { if (v) { dateTouched.current = true; setDate(v); } }} />
        {isFuture ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 2 }}>
              <Ionicons name="hourglass-outline" size={16} color={colors.muted} />
              <Text style={{ flex: 1, color: colors.muted, fontFamily: font.sans, fontSize: 13.5 }}>Datum in der Zukunft → wird als geplantes Date mit Countdown angezeigt.</Text>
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 10 }}>
              {song.thumb ? <Image source={{ uri: song.thumb }} style={{ width: 44, height: 44, borderRadius: 6 }} /> : <Ionicons name="musical-notes" size={26} color={colors.primary} />}
              <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontFamily: font.sansSemi }} numberOfLines={2}>{song.title || song.url}</Text>
              <Pressable onPress={() => setSong(undefined)} hitSlop={8}>
                <Ionicons name="close-circle" size={22} color={colors.muted} />
              </Pressable>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingLeft: 14, paddingRight: 6 }}>
              <Ionicons name="musical-notes-outline" size={18} color={colors.muted} />
              <TextInput value={songInput} onChangeText={setSongInput} onSubmitEditing={() => void applySong()} returnKeyType="done" placeholder="Spotify-Link einfügen oder Songname" placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, fontSize: 16, paddingVertical: 13 }} />
              {songBusy ? <ActivityIndicator color={colors.primary} /> : songInput.trim() ? (
                <Pressable onPress={() => void applySong()} style={{ backgroundColor: colors.text, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}>
                  <Text style={{ color: colors.bg, fontFamily: font.sansSemi }}>OK</Text>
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
              <View key={who} style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: who === 'a' ? colors.primary : colors.text, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: who === 'a' ? colors.onPrimary : colors.bg, fontFamily: font.sansSemi }}>{people[who].slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15.5 }}>{people[who]}</Text>
                </View>
                <TextInput value={p.text ?? ''} onChangeText={(text) => setP(who, { text })} multiline placeholder={`Was ${people[who]} an dem Tag dachte …`} placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, color: colors.text, fontSize: 15.5, minHeight: 70, textAlignVertical: 'top', backgroundColor: colors.bg, borderRadius: radius.sm, padding: 10 }} />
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
                  <Ionicons name={n <= rating ? 'heart' : 'heart-outline'} size={30} color={n <= rating ? colors.primary : colors.faint} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <Pressable onPress={() => setFavorite(!favorite)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14 }}>
          <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={20} color={favorite ? colors.primary : colors.muted} />
          <Text style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, fontSize: 16 }}>Als Favorit markieren</Text>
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
      style={({ pressed }) => ({ width: 110, height: 140, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.faint, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 })}
    >
      <Ionicons name={icon} size={24} color={colors.muted} />
      <Text style={{ color: colors.muted, fontFamily: font.sansMedium, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
