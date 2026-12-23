import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { VoicePlayer, VoiceRecorder } from '../components/Voice';
import { previewWelcome } from '../components/WelcomeHost';
import { Button, Txt } from '../components/ui';
import { cue } from '../lib/feedback';
import { choosePhotoSource } from '../lib/photoSource';
import { addPhotos, deleteMedia, photoUri } from '../lib/storage';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { Person } from '../lib/types';
import { useUnsaved } from '../lib/unsaved';

const IDEAS = [
  'Willkommen in unserer kleinen Welt 💞 Hier sammeln wir ab heute alles, was wir zusammen erleben …',
  'Alles Liebe zu unserem Jahrestag! Ich habe diese App nur für uns gebaut, damit kein Moment verloren geht …',
  'Weißt du noch, unser erstes Date? Ab heute schreiben wir hier unsere Geschichte weiter …',
];

export default function WelcomeEdit() {
  const { data, setWelcome } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const w = data.welcome?.text ? data.welcome : undefined;
  const meDefault: Person = data.settings.me ?? 'a';
  const [from, setFrom] = useState<Person>(w?.from ?? meDefault);
  const to: Person = from === 'a' ? 'b' : 'a';
  const [text, setText] = useState(w?.text ?? '');
  const [photo, setPhoto] = useState<string | undefined>(w?.photo);
  const [voice, setVoice] = useState<{ name: string; sec: number } | undefined>(w?.voice ? { name: w.voice, sec: w.voiceSec ?? 0 } : undefined);

  const allowLeave = useUnsaved('Änderungen am Brief verwerfen?', [from, text, photo, voice?.name]);

  const draft = () => ({ from, to, text: text.trim(), photo, voice: voice?.name, voiceSec: voice?.sec });

  const pickPhoto = async () => {
    const src = await choosePhotoSource('Foto für den Brief');
    if (!src) return;
    const [name] = await addPhotos(src, false);
    if (!name) return;
    if (photo && photo !== w?.photo) deleteMedia(photo, 'photos');
    setPhoto(name);
  };
  const save = () => {
    setWelcome(draft());
    cue('chime', 'success');
    allowLeave();
    router.back();
  };
  const remove = () => {
    const go = () => {
      setWelcome(null);
      allowLeave();
      router.back();
    };
    if (Platform.OS === 'web') go();
    else Alert.alert('Brief löschen?', undefined, [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: go }]);
  };

  const seen = w?.seenAt;
  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Txt variant="small">
        Ein Brief, der sich als kleine Zeremonie öffnet – einmal, beim nächsten Öffnen der App auf dem anderen Handy (nach dem Abgleich). Perfekt fürs erste Mal 🎁
      </Txt>
      {seen ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: radius.md, padding: 12 }}>
          <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
          <Txt variant="small" style={{ flex: 1 }}>
            {people[to]} hat ihn am {new Date(seen).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} geöffnet. Änderst du ihn, öffnet er sich nochmal.
          </Txt>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Txt variant="label">Von</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['a', 'b'] as const).map((p) => (
            <Pressable key={p} onPress={() => setFrom(p)} style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: from === p ? colors.text : colors.card }}>
              <Text style={{ color: from === p ? colors.bg : colors.text, fontFamily: font.sansMedium }}>{people[p]}</Text>
            </Pressable>
          ))}
        </View>
        <Txt variant="small">Für {people[to]} – nur auf dem Handy von {people[to]} öffnet er sich.</Txt>
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label">Dein Brief</Txt>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder={`Was möchtest du ${people[to]} sagen?`}
          placeholderTextColor={colors.faint}
          style={{ minHeight: 170, backgroundColor: '#fbf6ee', borderRadius: radius.md, padding: 16, color: '#3b2a26', fontFamily: font.hand, fontSize: 23, lineHeight: 29, textAlignVertical: 'top' }}
        />
        {!text ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {IDEAS.map((idea) => (
              <Pressable key={idea} onPress={() => setText(idea)} style={{ width: 220, backgroundColor: colors.card, borderRadius: radius.md, padding: 12 }}>
                <Text numberOfLines={3} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>
                  {idea}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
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

      <View style={{ gap: 10, marginTop: 6 }}>
        <Button title="Vorschau ansehen" icon="eye-outline" variant="secondary" disabled={!text.trim()} onPress={() => previewWelcome({ ...draft(), updatedAt: Date.now() })} />
        <Button title={w ? 'Brief speichern' : 'Brief verschließen 💌'} disabled={!text.trim()} onPress={save} />
        {w ? <Button title="Brief löschen" variant="danger" onPress={remove} /> : null}
      </View>
    </ScrollView>
  );
}
