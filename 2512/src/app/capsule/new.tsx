import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../../components/DatePicker';
import { Button, Chip, Field, Txt } from '../../components/ui';
import { dateKey, nextAnniversary } from '../../lib/date';
import { addPhotos, deletePhoto, photoUri } from '../../lib/storage';
import { usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { Person } from '../../lib/types';

function addDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export default function NewCapsule() {
  const { data, addCapsule } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [openAt, setOpenAt] = useState(addDays(365));
  const [from, setFrom] = useState<Person | undefined>();
  const [photos, setPhotos] = useState<string[]>([]);
  const saved = useRef(false);
  const photosRef = useRef<string[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => { if (!saved.current) photosRef.current.forEach(deletePhoto); }, []);

  const presets: { label: string; date: string }[] = [
    { label: 'In 1 Monat', date: addDays(30) },
    { label: 'In 6 Monaten', date: addDays(182) },
    { label: 'In 1 Jahr', date: addDays(365) },
    ...(data.settings.togetherSince ? [{ label: 'Nächster Jahrestag', date: nextAnniversary(data.settings.togetherSince).date }] : []),
  ];

  const pick = async () => {
    try {
      const names = await addPhotos('library');
      setPhotos((p) => [...p, ...names]);
    } catch (e) {
      Alert.alert('Fotos', e instanceof Error ? e.message : String(e));
    }
  };

  const save = () => {
    if (!title.trim() || (!message.trim() && !photos.length)) {
      const msg = 'Bitte einen Titel und eine Nachricht oder ein Foto hinzufügen.';
      if (Platform.OS === 'web') (globalThis as any).alert?.(msg);
      else Alert.alert('Zeitkapsel', msg);
      return;
    }
    addCapsule({ title: title.trim(), message: message.trim() || undefined, photos, openAt, from });
    saved.current = true;
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Field label="Titel" value={title} onChangeText={setTitle} placeholder="z. B. Für unseren 2. Jahrestag" icon="gift-outline" />
      <Field label="Nachricht" value={message} onChangeText={setMessage} multiline placeholder="Was möchtest du eurem Zukunfts-Ich sagen?" icon="mail-outline" />
      <View style={{ gap: 8 }}>
        <Txt variant="label">Fotos (optional)</Txt>
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          {photos.map((p) => (
            <Pressable key={p} onPress={() => { deletePhoto(p); setPhotos((x) => x.filter((y) => y !== p)); }}>
              <Image source={{ uri: photoUri(p) }} style={{ width: 80, height: 100, borderRadius: radius.sm }} />
              <View style={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 10 }}>
                <Ionicons name="close" size={16} color="#fff" />
              </View>
            </Pressable>
          ))}
          <Pressable onPress={() => void pick()} style={{ width: 80, height: 100, borderRadius: radius.sm, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft }}>
            <Ionicons name="images" size={24} color={colors.primary} />
          </Pressable>
        </ScrollView>
      </View>
      <View style={{ gap: 8 }}>
        <Txt variant="label">Öffnet sich am</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {presets.map((p) => (
            <Chip key={p.label} label={p.label} active={openAt === p.date} onPress={() => setOpenAt(p.date)} />
          ))}
        </View>
        <DateField label="" value={openAt} onChange={(v) => v && setOpenAt(v > dateKey() ? v : addDays(1))} />
      </View>
      <View style={{ gap: 8 }}>
        <Txt variant="label">Von</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['a', 'b'] as Person[]).map((p) => (
            <Chip key={p} label={people[p]} active={from === p} onPress={() => setFrom(from === p ? undefined : p)} />
          ))}
          <Chip label="Von uns beiden" active={!from} onPress={() => setFrom(undefined)} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Ionicons name="lock-closed" size={16} color={colors.muted} />
        <Text style={{ fontFamily: font.sans, flex: 1, color: colors.muted, fontSize: 13 }}>Nach dem Verschließen ist der Inhalt bis zum Datum nicht mehr sichtbar.</Text>
      </View>
      <Button title="Zeitkapsel verschließen" icon="lock-closed" onPress={save} />
    </ScrollView>
  );
}
