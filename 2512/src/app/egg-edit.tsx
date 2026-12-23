import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EggExtrasEditor } from '../components/EggExtras';
import { showEgg } from '../components/EggOverlay';
import { Button, Txt } from '../components/ui';
import { VoicePlayer, VoiceRecorder } from '../components/Voice';
import { loadEggDraft, normWord, saveEggDraft, sealEggs, type EggDraft } from '../lib/eggs';
import { cue } from '../lib/feedback';
import { choosePhotoSource } from '../lib/photoSource';
import { addPhotos, photoUri, uid } from '../lib/storage';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { EggEffect } from '../lib/types';

const EFFECTS: { v: EggEffect; label: string }[] = [
  { v: 'herzen', label: '💖 Herzen' },
  { v: 'sterne', label: '✨ Sterne' },
  { v: 'konfetti', label: '🎉 Konfetti' },
];
const MILESTONES = [100, 200, 365, 500, 730, 1000, 1500, 2000];

async function pickOne(): Promise<string | undefined> {
  const src = await choosePhotoSource('Foto');
  if (!src) return undefined;
  const [name] = await addPhotos(src, false);
  return name;
}

/** Geheimnisse für den anderen verstecken – Entwurf bleibt auf diesem Handy, veröffentlicht wird verschlüsselt */
export default function EggEdit() {
  const { data, publishEggs } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const me = data.settings.me ?? 'a';
  const [d, setD] = useState<EggDraft>(() => loadEggDraft(me));
  const to = people[d.to];
  const live = data.eggs?.find((e) => e.id === d.id);

  const latest = useRef(d);
  const stored = useRef(d);
  const flush = useCallback(() => {
    if (stored.current === latest.current) return;
    stored.current = latest.current;
    saveEggDraft(latest.current);
  }, []);
  useEffect(() => {
    latest.current = d;
    const t = setTimeout(flush, 400);
    return () => clearTimeout(t);
  }, [d, flush]);
  // beim Verlassen sofort sichern – sonst fehlte die letzte Änderung
  useEffect(() => flush, [flush]);

  const set = (patch: Partial<EggDraft>) => setD((x) => ({ ...x, ...patch, updatedAt: Date.now() }));
  const setSecret = (i: number, patch: Partial<EggDraft['secrets'][number]>) => set({ secrets: d.secrets.map((s, n) => (n === i ? { ...s, ...patch } : s)) });
  const dup = (w: string) => d.secrets.filter((s) => normWord(s.word) === normWord(w)).length > 1;

  const publish = () => {
    publishEggs(sealEggs(d));
    cue('chime', 'success');
    if (Platform.OS !== 'web') Alert.alert('Versteckt 🤫', `Nach dem nächsten Abgleich kann ${to} sie finden.`);
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: insets.bottom + 60 }} keyboardShouldPersistTaps="handled">
      <Txt variant="small">Alles hier ist für {to}. Die festen Geheimnisse (z. B. 7× auf „2512“ tippen) gibt es schon – hier kommen deine eigenen dazu.</Txt>
      {live ? <Txt variant="small">Zuletzt versteckt: {new Date(live.updatedAt).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{d.updatedAt > live.updatedAt + 1500 ? ' · Änderungen noch nicht versteckt' : ''}</Txt> : null}

      {/* Geheimwörter */}
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22 }}>🔑 Geheimwörter</Text>
        <Txt variant="small">Gibt {to} eines dieser Wörter in die Suche auf der Startseite ein, passiert die Überraschung. Am besten Insider – Spitznamen, ein Satz, den nur ihr kennt …</Txt>
        {d.secrets.map((s, i) => (
          <View key={s.id} style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput value={s.word} onChangeText={(word) => setSecret(i, { word })} placeholder="Geheimwort" placeholderTextColor={colors.faint} autoCapitalize="none" style={{ flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontFamily: font.sansSemi, fontSize: 15 }} />
              <Pressable onPress={() => set({ secrets: d.secrets.filter((_, n) => n !== i) })} hitSlop={8}>
                <Ionicons name="trash-outline" size={20} color={colors.muted} />
              </Pressable>
            </View>
            {s.word && normWord(s.word).length < 3 ? <Txt variant="small" color={colors.danger}>Mindestens 3 Buchstaben.</Txt> : null}
            {dup(s.word) ? <Txt variant="small" color={colors.danger}>Dieses Wort gibt es schon.</Txt> : null}
            <TextInput value={s.clue ?? ''} onChangeText={(clue) => setSecret(i, { clue })} placeholder="Rätsel-Tipp fürs Album (optional), z. B. „Der Kellner, rückwärts“" placeholderTextColor={colors.faint} style={{ backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontFamily: font.sans, fontSize: 14 }} />
            <TextInput value={s.message} onChangeText={(message) => setSecret(i, { message })} placeholder="Was dann erscheint …" placeholderTextColor="#b9aaa2" multiline style={{ minHeight: 80, backgroundColor: '#fbf6ee', borderRadius: radius.md, padding: 12, color: '#3b2a26', fontFamily: font.hand, fontSize: 21, textAlignVertical: 'top' }} />
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {EFFECTS.map((e) => (
                <Pressable key={e.v} onPress={() => setSecret(i, { effect: e.v })} style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: s.effect === e.v ? colors.text : colors.bg }}>
                  <Text style={{ color: s.effect === e.v ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 12.5 }}>{e.label}</Text>
                </Pressable>
              ))}
            </View>
            {s.photo ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Image source={{ uri: photoUri(s.photo) }} style={{ width: 60, height: 60, borderRadius: 8 }} contentFit="cover" />
                <Pressable onPress={() => setSecret(i, { photo: undefined })} hitSlop={8}>
                  <Ionicons name="close-circle" size={22} color={colors.muted} />
                </Pressable>
              </View>
            ) : (
              <Button title="Foto (optional)" icon="image-outline" variant="secondary" onPress={() => void pickOne().then((photo) => photo && setSecret(i, { photo }))} />
            )}
            {s.voice ? <VoicePlayer name={s.voice} sec={s.voiceSec} onDelete={() => setSecret(i, { voice: undefined, voiceSec: undefined })} /> : <VoiceRecorder onDone={(voice, voiceSec) => setSecret(i, { voice, voiceSec })} />}
            <Pressable onPress={() => showEgg({ title: s.word || 'Geheimwort', message: s.message, photo: s.photo, voice: s.voice, voiceSec: s.voiceSec, effect: s.effect })} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
              <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13 }}>Vorschau</Text>
            </Pressable>
          </View>
        ))}
        <Button title="Geheimwort hinzufügen" icon="add" variant="secondary" onPress={() => set({ secrets: [...d.secrets, { id: uid('w_'), word: '', message: '', effect: 'herzen' }] })} />
      </View>

      <EggExtrasEditor d={d} set={set} to={to} />

      {/* Was ich an dir liebe */}
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22 }}>💞 Was ich an dir liebe</Text>
        <Txt variant="small">Erscheint, wenn {to} 7× schnell auf „2512“ oben auf der Startseite tippt – Karte für Karte.</Txt>
        {[...d.loves, ''].map((l, i) => (
          <TextInput
            key={i}
            value={l}
            onChangeText={(t) => {
              const next = [...d.loves, ''];
              next[i] = t;
              while (next.length && !next[next.length - 1].trim()) next.pop();
              set({ loves: next });
            }}
            placeholder={i === 0 ? 'z. B. wie du morgens verschlafen guckst' : 'noch etwas …'}
            placeholderTextColor={colors.faint}
            style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 11, color: colors.text, fontFamily: font.sans, fontSize: 15 }}
          />
        ))}
      </View>

      {/* Meilensteine */}
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22 }}>🏆 Meilenstein-Briefe</Text>
        <Txt variant="small">Öffnen sich von allein, wenn ihr so viele Tage zusammen seid – mit Konfetti. {data.settings.togetherSince ? '' : '(Dafür in den Einstellungen „Zusammen seit“ eintragen.)'}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {MILESTONES.filter((n) => !d.milestones.some((m) => m.days === n)).map((n) => (
            <Pressable key={n} onPress={() => set({ milestones: [...d.milestones, { days: n, text: '' }].sort((a, b) => a.days - b.days) })} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border }}>
              <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>+ {n} Tage</Text>
            </Pressable>
          ))}
        </View>
        {d.milestones.map((m, i) => (
          <View key={m.days} style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansSemi, fontSize: 15 }}>{m.days} Tage</Text>
              <Pressable onPress={() => set({ milestones: d.milestones.filter((_, n) => n !== i) })} hitSlop={8}>
                <Ionicons name="trash-outline" size={20} color={colors.muted} />
              </Pressable>
            </View>
            <TextInput value={m.text} onChangeText={(text) => set({ milestones: d.milestones.map((x, n) => (n === i ? { ...x, text } : x)) })} placeholder="Dein Brief für diesen Tag …" placeholderTextColor="#b9aaa2" multiline style={{ minHeight: 90, backgroundColor: '#fbf6ee', borderRadius: radius.md, padding: 12, color: '#3b2a26', fontFamily: font.hand, fontSize: 21, textAlignVertical: 'top' }} />
            {m.photo ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Image source={{ uri: photoUri(m.photo) }} style={{ width: 60, height: 60, borderRadius: 8 }} contentFit="cover" />
                <Pressable onPress={() => set({ milestones: d.milestones.map((x, n) => (n === i ? { ...x, photo: undefined } : x)) })} hitSlop={8}>
                  <Ionicons name="close-circle" size={22} color={colors.muted} />
                </Pressable>
              </View>
            ) : (
              <Button title="Foto (optional)" icon="image-outline" variant="secondary" onPress={() => void pickOne().then((photo) => photo && set({ milestones: d.milestones.map((x, n) => (n === i ? { ...x, photo } : x)) }))} />
            )}
          </View>
        ))}
      </View>

      <Button title={live ? 'Änderungen verstecken 🤫' : 'Verstecken 🤫'} onPress={publish} />
    </ScrollView>
  );
}
