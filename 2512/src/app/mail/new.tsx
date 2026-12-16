import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STAMPS, Stamp } from '../../components/Mailbox';
import { VoicePlayer, VoiceRecorder } from '../../components/Voice';
import { Button, Txt } from '../../components/ui';
import { cue } from '../../lib/feedback';
import { choosePhotoSource } from '../../lib/photoSource';
import { addPhotos, deleteMedia, photoUri } from '../../lib/storage';
import { usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { Person } from '../../lib/types';

const MAX_PHOTOS = 6;

/** einen Brief für den Briefkasten schreiben (oder ändern) */
export default function MailNew() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, sendMail, updateSettings } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const old = id ? data.mails?.find((m) => m.id === id) : undefined;
  const [from, setFrom] = useState<Person>(old?.from ?? data.settings.me ?? 'a');
  const to: Person = from === 'a' ? 'b' : 'a';
  const [stamp, setStamp] = useState(old?.stamp ?? STAMPS[0]);
  const [text, setText] = useState(old?.text ?? '');
  const [photos, setPhotos] = useState<string[]>(old?.photos ?? []);
  const [voice, setVoice] = useState<{ name: string; sec: number } | undefined>(old?.voice ? { name: old.voice, sec: old.voiceSec ?? 0 } : undefined);
  const [added] = useState(() => new Set<string>());
  const ok = !!text.trim() || photos.length > 0;

  const addPhoto = async () => {
    const src = await choosePhotoSource('Fotos für den Brief');
    if (!src) return;
    const names = await addPhotos(src, src === 'library');
    names.forEach((n) => added.add(n));
    setPhotos((p) => [...p, ...names].slice(0, MAX_PHOTOS));
  };
  const removePhoto = (p: string) => {
    if (added.has(p)) deleteMedia(p, 'photos');
    setPhotos((list) => list.filter((x) => x !== p));
  };
  const send = () => {
    if (!data.settings.me) updateSettings({ me: from });
    sendMail({ id: old?.id, from, to, stamp, text: text.trim(), photos, voice: voice?.name, voiceSec: voice?.sec });
    cue('chime', 'success');
    router.back();
  };
  const cancel = () => {
    // frisch hinzugefügte, nicht verschickte Fotos wieder wegräumen
    const leave = () => {
      added.forEach((p) => deleteMedia(p, 'photos'));
      router.back();
    };
    if (!ok || old || Platform.OS === 'web') return leave();
    Alert.alert('Brief verwerfen?', undefined, [{ text: 'Weiterschreiben', style: 'cancel' }, { text: 'Verwerfen', style: 'destructive', onPress: leave }]);
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {(['a', 'b'] as const).map((p) => (
          <Pressable key={p} onPress={() => setFrom(p)} style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: from === p ? colors.text : colors.card }}>
            <Text style={{ color: from === p ? colors.bg : colors.text, fontFamily: font.sansMedium }}>{people[p]}</Text>
          </Pressable>
        ))}
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13, marginLeft: 4 }}>→ an {people[to]}</Text>
      </View>

      {/* der Brief selbst: Papier mit Briefmarke oben rechts */}
      <View style={{ backgroundColor: '#fbf6ee', borderRadius: radius.md, padding: 16, paddingTop: 18, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <Text style={{ flex: 1, color: '#c25b6a', fontFamily: font.handBold, fontSize: 26 }}>Für {people[to]}</Text>
          <Stamp emoji={stamp} size={44} />
        </View>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder="Schreib, was du gerade denkst …"
          placeholderTextColor="#b9aaa2"
          style={{ minHeight: 180, color: '#3b2a26', fontFamily: font.hand, fontSize: 23, lineHeight: 29, textAlignVertical: 'top', padding: 0 }}
        />
        <Text style={{ color: '#8a7a72', fontFamily: font.hand, fontSize: 20, textAlign: 'right' }}>— {people[from]} ♥</Text>
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label">Briefmarke</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
          {STAMPS.map((e) => (
            <Pressable key={e} onPress={() => { setStamp(e); cue('tick', 'light'); }} style={{ padding: 4, borderRadius: 8, backgroundColor: stamp === e ? colors.cardAlt : 'transparent' }}>
              <Stamp emoji={e} size={36} tilt={0} />
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label">Fotos {photos.length ? `· ${photos.length}/${MAX_PHOTOS}` : '(optional)'}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((p) => (
            <View key={p}>
              <Image source={{ uri: photoUri(p) }} style={{ width: 86, height: 86, borderRadius: 10 }} contentFit="cover" />
              <Pressable onPress={() => removePhoto(p)} hitSlop={6} style={{ position: 'absolute', top: -6, right: -6 }}>
                <Ionicons name="close-circle" size={22} color={colors.text} />
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <Pressable onPress={() => void addPhoto()} style={{ width: 86, height: 86, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="add" size={26} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label">Sprachnachricht (optional)</Txt>
        {voice ? <VoicePlayer name={voice.name} sec={voice.sec} onDelete={() => setVoice(undefined)} /> : <VoiceRecorder onDone={(name, sec) => setVoice({ name, sec })} />}
      </View>

      <Button title={old ? 'Speichern' : 'Abschicken 📮'} disabled={!ok} onPress={send} />
      <Button title="Abbrechen" variant="ghost" onPress={cancel} />
    </ScrollView>
  );
}
