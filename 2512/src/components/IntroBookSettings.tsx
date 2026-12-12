import Ionicons from '@expo/vector-icons/Ionicons';
import { choosePhotoSource } from '../lib/photoSource';
import { Image } from 'expo-image';
import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, Switch, Text, View, type DimensionValue } from 'react-native';

import { addPhotos, deletePhoto, introBookPhotos, photoUri } from '../lib/storage';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { IntroBook } from '../lib/types';
import { BookIntro } from './BookIntro';
import { Button, Field, Txt } from './ui';
import { resolveBookPhotos } from './intros/useBookPhotos';

/** change time for the sync (newest choice wins) */
const stamp = () => Date.now();

type Slot = 'gate' | 'polaroid' | number;

/** "Fotos im Buch": choose the photos the opening animation shows */
export function IntroBookSettings() {
  const { data, updateSettings } = useStore();
  const { colors } = useTheme();
  const s = data.settings;
  const book: IntroBook = useMemo(() => s.introBook ?? {}, [s.introBook]);
  const auto = useMemo(() => resolveBookPhotos(data, false), [data]);
  const [busy, setBusy] = useState<Slot | null>(null);
  const [caption, setCaption] = useState(book.caption ?? '');
  const [preview, setPreview] = useState(false);

  const current = (slot: Slot) => (slot === 'gate' ? book.gate : slot === 'polaroid' ? book.polaroid : book.pages?.[slot] ?? undefined);

  const save = (next: IntroBook, old?: string) => {
    updateSettings({ introBook: { ...next, updatedAt: stamp() } });
    // remove a replaced photo file unless something else still uses it
    if (!old) return;
    const stillUsed =
      introBookPhotos(next).includes(old) || s.introPhoto === old || Object.values(s.backgrounds ?? {}).some((b) => b?.photo === old);
    if (!stillUsed) deletePhoto(old);
  };

  const put = (slot: Slot, name: string | undefined) => {
    const old = current(slot);
    if (slot === 'gate') save({ ...book, gate: name }, old);
    else if (slot === 'polaroid') save({ ...book, polaroid: name }, old);
    else {
      const pages = [...(book.pages ?? [])];
      while (pages.length < 6) pages.push(null);
      pages[slot] = name ?? null;
      save({ ...book, pages }, old);
    }
  };

  const pick = async (slot: Slot) => {
    try {
      setBusy(slot);
      const source = await choosePhotoSource();
      if (!source) return;
      const [name] = await addPhotos(source, false);
      if (name) put(slot, name);
    } catch (e) {
      Alert.alert('Foto', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const thumb = (slot: Slot, photo: string | undefined, own: boolean, w: DimensionValue, h: number) => (
    <Thumb photo={photo} own={own} w={w} h={h} busy={busy === slot} disabled={busy !== null} onPick={() => void pick(slot)} onClear={() => put(slot, undefined)} />
  );

  const card = { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 12 } as const;
  const title = { color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 } as const;
  const sub = { color: colors.muted, fontFamily: font.sans, fontSize: 12.5 } as const;

  return (
    <View style={{ gap: 12 }}>
      <View style={[card, { flexDirection: 'row', alignItems: 'center' }]}>
        {thumb('gate', book.gate, !!book.gate, 54, 72)}
        <View style={{ flex: 1 }}>
          <Text style={title}>Hinter dem Tor</Text>
          <Text style={sub}>{book.gate ? 'Euer eigenes Foto' : 'Gemalte Abendlandschaft mit Podest'}</Text>
        </View>
      </View>

      <View style={card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {thumb('polaroid', book.polaroid ?? auto.polaroid.photo, !!book.polaroid, 72, 84)}
          <View style={{ flex: 1 }}>
            <Text style={title}>Polaroid</Text>
            <Text style={sub}>Das Foto, in das die Kamera am Ende hineinfliegt.{book.polaroid ? '' : ' Automatisch: eure erste Erinnerung.'}</Text>
          </View>
        </View>
        <Field
          label="Beschriftung"
          value={caption}
          placeholder={auto.polaroid.caption}
          maxLength={32}
          onChangeText={setCaption}
          onEndEditing={() => {
            if ((book.caption ?? '') !== caption.trim()) save({ ...book, caption: caption.trim() || undefined });
          }}
        />
      </View>

      <View style={card}>
        <Text style={title}>Albumseiten</Text>
        {[0, 1].map((page) => (
          <View key={page} style={{ gap: 6 }}>
            <Text style={sub}>{page === 0 ? 'Erste Seite' : 'Zweite Seite'}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[0, 1, 2].map((i) => {
                const slot = page * 3 + i;
                const own = book.pages?.[slot] ?? undefined;
                return (
                  <View key={slot} style={{ flex: 1 }}>
                    {thumb(slot, own ?? auto.pages[slot]?.photo, !!own, '100%', 78)}
                  </View>
                );
              })}
            </View>
          </View>
        ))}
        <Txt variant="small">Halb durchsichtige Bilder sucht die App selbst aus euren Lieblings-Erinnerungen aus. Tippe auf einen Platz, um ein eigenes Foto zu wählen.</Txt>
      </View>

      <View style={[card, { flexDirection: 'row', alignItems: 'center' }]}>
        <View style={{ flex: 1 }}>
          <Text style={title}>Jedes Mal andere Fotos</Text>
          <Text style={sub}>Freie Plätze werden bei jedem Öffnen neu gemischt.</Text>
        </View>
        <Switch value={!!book.shuffle} onValueChange={(v) => save({ ...book, shuffle: v })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
      </View>
      <Txt variant="small">Die Fotos im Buch werden beim Abgleich auch auf das andere Handy übertragen.</Txt>
      <Button title="Vorschau abspielen" icon="play-outline" variant="secondary" onPress={() => setPreview(true)} />
      <Modal visible={preview} animationType="none" transparent statusBarTranslucent onRequestClose={() => setPreview(false)}>
        {preview ? <BookIntro onDone={() => setPreview(false)} /> : null}
      </Modal>
    </View>
  );
}

function Thumb({ photo, own, w, h, busy, disabled, onPick, onClear }: { photo?: string; own: boolean; w: DimensionValue; h: number; busy: boolean; disabled: boolean; onPick: () => void; onClear: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPick} disabled={disabled} style={{ width: w, height: h, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Foto wählen">
      {photo ? <Image source={{ uri: photoUri(photo) }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, opacity: own ? 1 : 0.55 }} contentFit="cover" /> : null}
      {busy ? (
        <Text style={{ color: colors.muted }}>…</Text>
      ) : !own ? (
        <View style={{ backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 999, padding: 5 }}>
          <Ionicons name="add" size={16} color="#fff" />
        </View>
      ) : null}
      {own ? (
        <Pressable onPress={onClear} hitSlop={8} style={{ position: 'absolute', right: 4, top: 4, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 999, padding: 2 }} accessibilityLabel="Foto entfernen">
          <Ionicons name="close" size={13} color="#fff" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
