import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { VoicePlayer, VoiceRecorder } from '../../components/Voice';
import { Button, Txt } from '../../components/ui';
import { cue } from '../../lib/feedback';
import { MOODS } from '../../lib/letters';
import { choosePhotoSource } from '../../lib/photoSource';
import { addPhotos, deleteMedia, photoUri } from '../../lib/storage';
import { usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { LetterMood, Person } from '../../lib/types';
import { useUnsaved } from '../../lib/unsaved';

/** Brief schreiben oder ändern */
export default function LetterNew() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, saveLetter } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const old = id ? data.letters?.find((l) => l.id === id) : undefined;
  const [from, setFrom] = useState<Person>(old?.from ?? data.settings.me ?? 'a');
  const to: Person = from === 'a' ? 'b' : 'a';
  const [mood, setMood] = useState<LetterMood>(old?.mood ?? 'vermisst');
  const [when, setWhen] = useState(old?.when ?? '');
  const [text, setText] = useState(old?.text ?? '');
  const [photo, setPhoto] = useState<string | undefined>(old?.photo);
  const [voice, setVoice] = useState<{ name: string; sec: number } | undefined>(old?.voice ? { name: old.voice, sec: old.voiceSec ?? 0 } : undefined);
  const ok = !!text.trim() && (mood !== 'eigen' || !!when.trim());

  const allowLeave = useUnsaved('Brief verwerfen?', [text, when, photo, voice?.name]);

  const pickPhoto = async () => {
    const src = await choosePhotoSource('Foto für den Brief');
    if (!src) return;
    const [name] = await addPhotos(src, false);
    if (!name) return;
    if (photo && photo !== old?.photo) deleteMedia(photo, 'photos');
    setPhoto(name);
  };
  const save = () => {
    saveLetter({ id: old?.id, from, to, mood, when: mood === 'eigen' ? when.trim() : undefined, text: text.trim(), photo, voice: voice?.name, voiceSec: voice?.sec });
    cue('page', 'success');
    allowLeave();
    router.back();
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 8 }}>
        <Txt variant="label">Von</Txt>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {(['a', 'b'] as const).map((p) => (
            <Pressable key={p} onPress={() => setFrom(p)} style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: from === p ? colors.text : colors.card }}>
              <Text style={{ color: from === p ? colors.bg : colors.text, fontFamily: font.sansMedium }}>{people[p]}</Text>
            </Pressable>
          ))}
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13, marginLeft: 6 }}>→ für {people[to]}</Text>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="label">Öffne mich, wenn …</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {MOODS.map((m) => {
            const on = mood === m.v;
            return (
              <Pressable key={m.v} onPress={() => setMood(m.v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, backgroundColor: on ? m.seal : m.paper }}>
                <Text style={{ fontSize: 15 }}>{m.emoji}</Text>
                <Text style={{ color: on ? '#fff' : '#3b2a26', fontFamily: font.sansMedium, fontSize: 13.5 }}>{m.v === 'eigen' ? 'eigener Anlass' : m.when}</Text>
              </Pressable>
            );
          })}
        </View>
        {mood === 'eigen' ? (
          <TextInput
            value={when}
            onChangeText={setWhen}
            placeholder="z. B. du Prüfungsstress hast"
            placeholderTextColor={colors.faint}
            style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, color: colors.text, fontFamily: font.sans, fontSize: 15 }}
          />
        ) : null}
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label">Dein Brief</Txt>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder={`Was soll ${people[to]} in dem Moment lesen?`}
          placeholderTextColor="#b9aaa2"
          style={{ minHeight: 190, backgroundColor: '#fbf6ee', borderRadius: radius.md, padding: 16, color: '#3b2a26', fontFamily: font.hand, fontSize: 23, lineHeight: 29, textAlignVertical: 'top' }}
        />
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label">Foto (optional)</Txt>
        {photo ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Image source={{ uri: photoUri(photo) }} style={{ width: 84, height: 84, borderRadius: 10 }} contentFit="cover" />
            <Button title="Anderes Foto" variant="secondary" onPress={() => void pickPhoto()} />
            <Pressable onPress={() => setPhoto(undefined)} hitSlop={8}>
              <Ionicons name="close-circle" size={24} color={colors.muted} />
            </Pressable>
          </View>
        ) : (
          <Button title="Foto hinzufügen" icon="image-outline" variant="secondary" onPress={() => void pickPhoto()} />
        )}
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label">Sprachnachricht (optional)</Txt>
        {voice ? <VoicePlayer name={voice.name} sec={voice.sec} onDelete={() => setVoice(undefined)} /> : <VoiceRecorder onDone={(name, sec) => setVoice({ name, sec })} />}
      </View>

      <Button title={old ? 'Speichern' : 'Brief verschließen 💌'} disabled={!ok} onPress={save} />
    </ScrollView>
  );
}
