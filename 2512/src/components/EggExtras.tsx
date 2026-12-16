import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { dateKey } from '../lib/date';
import { extraKey, parseTaps, type EggDraft, type ExtraDraft, type ExtraKind, type MasterDraft } from '../lib/eggs';
import { choosePhotoSource } from '../lib/photoSource';
import { parseCoords } from '../lib/hunt';
import { addPhotos, photoUri, uid } from '../lib/storage';
import { font, radius, useTheme } from '../lib/theme';
import type { EggEffect } from '../lib/types';
import { DateField } from './DatePicker';
import { showEgg } from './EggOverlay';
import { Button, Txt } from './ui';
import { VoicePlayer, VoiceRecorder } from './Voice';

const EFFECTS: { v: EggEffect; label: string }[] = [
  { v: 'herzen', label: '💖 Herzen' },
  { v: 'sterne', label: '✨ Sterne' },
  { v: 'konfetti', label: '🎉 Konfetti' },
];
const KINDS: { v: ExtraKind; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; help: string }[] = [
  { v: 'klopfen', label: 'Klopfzeichen', icon: 'hand-left-outline', help: 'Ein Rhythmus, auf den Tage-Zähler getippt: Gruppen von Taps mit kurzen Pausen dazwischen.' },
  { v: 'ort', label: 'Geheimer Ort', icon: 'location-outline', help: 'Auf der Karte genau dort tippen oder lange drücken (auf ca. 100 m genau).' },
  { v: 'moment', label: 'Geheimer Moment', icon: 'hourglass-outline', help: 'Öffnet sich nur, wenn die App an diesem Tag (oder in dieser Stunde) geöffnet wird.' },
];

async function pickOne(): Promise<string | undefined> {
  const src = await choosePhotoSource('Foto');
  if (!src) return undefined;
  const [name] = await addPhotos(src, false);
  return name;
}

/** Inhalt einer Überraschung: Text, Effekt, Foto, Sprachnachricht */
function Surprise({ v, onChange, effect = true }: { v: { message: string; photo?: string; voice?: string; voiceSec?: number; effect?: EggEffect }; onChange: (p: Partial<ExtraDraft>) => void; effect?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <TextInput value={v.message} onChangeText={(message) => onChange({ message })} placeholder="Was dann erscheint …" placeholderTextColor="#b9aaa2" multiline style={{ minHeight: 80, backgroundColor: '#fbf6ee', borderRadius: radius.md, padding: 12, color: '#3b2a26', fontFamily: font.hand, fontSize: 21, textAlignVertical: 'top' }} />
      {effect ? (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {EFFECTS.map((e) => (
            <Pressable key={e.v} onPress={() => onChange({ effect: e.v })} style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: v.effect === e.v ? colors.text : colors.bg }}>
              <Text style={{ color: v.effect === e.v ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 12.5 }}>{e.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {v.photo ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image source={{ uri: photoUri(v.photo) }} style={{ width: 60, height: 60, borderRadius: 8 }} contentFit="cover" />
          <Pressable onPress={() => onChange({ photo: undefined })} hitSlop={8}>
            <Ionicons name="close-circle" size={22} color={colors.muted} />
          </Pressable>
        </View>
      ) : (
        <Button title="Foto (optional)" icon="image-outline" variant="secondary" onPress={() => void pickOne().then((photo) => photo && onChange({ photo }))} />
      )}
      {v.voice ? <VoicePlayer name={v.voice} sec={v.voiceSec} onDelete={() => onChange({ voice: undefined, voiceSec: undefined })} /> : <VoiceRecorder onDone={(voice, voiceSec) => onChange({ voice, voiceSec })} />}
    </View>
  );
}

/** Rhythmus-Vorschau: ●● ●●●●● ● ●● */
function TapPreview({ text }: { text: string }) {
  const { colors } = useTheme();
  const g = parseTaps(text);
  if (!g.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
      {g.map((n, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 3 }}>
          {Array.from({ length: n }, (_, k) => (
            <View key={k} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary }} />
          ))}
        </View>
      ))}
    </View>
  );
}

function ExtraCard({ x, onChange, onRemove }: { x: ExtraDraft; onChange: (p: Partial<ExtraDraft>) => void; onRemove: () => void }) {
  const { colors } = useTheme();
  const [paste, setPaste] = useState('');
  const kind = KINDS.find((k) => k.v === x.kind)!;
  const ready = !!extraKey(x);
  const here = async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error('Kein Zugriff auf den Standort.');
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      onChange({ lat: l.coords.latitude, lng: l.coords.longitude });
    } catch (e) {
      Alert.alert('Standort', e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 10, borderWidth: ready ? 0 : 1, borderColor: colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name={kind.icon} size={20} color={colors.primary} />
        <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansSemi, fontSize: 15 }}>{kind.label}</Text>
        <Pressable onPress={onRemove} hitSlop={8}>
          <Ionicons name="trash-outline" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <Txt variant="small">{kind.help}</Txt>

      {x.kind === 'klopfen' ? (
        <>
          <TextInput value={x.taps ?? ''} onChangeText={(taps) => onChange({ taps })} placeholder="z. B. 2-5-1-2 (euer Datum!)" placeholderTextColor={colors.faint} keyboardType="numbers-and-punctuation" style={{ backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontFamily: font.sansSemi, fontSize: 16, letterSpacing: 2 }} />
          <TapPreview text={x.taps ?? ''} />
          {x.taps && parseTaps(x.taps).length < 2 ? <Txt variant="small" color={colors.danger}>Mindestens zwei Gruppen.</Txt> : null}
        </>
      ) : null}

      {x.kind === 'ort' ? (
        x.lat != null && x.lng != null ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.bg, borderRadius: radius.md, padding: 10 }}>
            <Ionicons name="location" size={18} color={colors.primary} />
            <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium }}>
              {x.lat.toFixed(4)}, {x.lng.toFixed(4)}
            </Text>
            <Pressable onPress={() => onChange({ lat: undefined, lng: undefined })} hitSlop={6}>
              <Ionicons name="close-circle" size={20} color={colors.muted} />
            </Pressable>
          </View>
        ) : (
          <>
            <Button title="Hier bin ich – Standort übernehmen" icon="navigate-outline" variant="secondary" onPress={() => void here()} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput value={paste} onChangeText={setPaste} placeholder="oder Koordinaten / Maps-Link" placeholderTextColor={colors.faint} autoCapitalize="none" style={{ flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontFamily: font.sans, fontSize: 13.5 }} />
              <Button
                title="OK"
                variant="secondary"
                disabled={!parseCoords(paste)}
                onPress={() => {
                  const c = parseCoords(paste);
                  if (c) onChange({ lat: c.lat, lng: c.lng });
                  setPaste('');
                }}
              />
            </View>
          </>
        )
      ) : null}

      {x.kind === 'moment' ? (
        <>
          <DateField label="Tag" value={x.date} onChange={(date) => onChange({ date })} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {[undefined, ...Array.from({ length: 24 }, (_, h) => h)].map((h) => (
              <Pressable key={String(h)} onPress={() => onChange({ hour: h })} style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.sm, backgroundColor: x.hour === h ? colors.text : colors.bg }}>
                <Text style={{ color: x.hour === h ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{h == null ? 'ganzer Tag' : `${String(h).padStart(2, '0')} Uhr`}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {x.date && x.date < dateKey() ? <Txt variant="small" color={colors.danger}>Der Tag liegt in der Vergangenheit.</Txt> : null}
        </>
      ) : null}

      <TextInput value={x.clue} onChangeText={(clue) => onChange({ clue })} placeholder="Rätsel-Tipp fürs Album (optional)" placeholderTextColor={colors.faint} style={{ backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontFamily: font.sans, fontSize: 14 }} />
      <Surprise v={x} onChange={onChange} />
      <Pressable onPress={() => showEgg({ title: kind.label, message: x.message, photo: x.photo, voice: x.voice, voiceSec: x.voiceSec, effect: x.effect })} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
        <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13 }}>Vorschau</Text>
      </Pressable>
    </View>
  );
}

/** schwere Geheimnisse + Meisterwort im Editor */
export function EggExtrasEditor({ d, set, to }: { d: EggDraft; set: (p: Partial<EggDraft>) => void; to: string }) {
  const { colors } = useTheme();
  const extras = d.extras ?? [];
  const setX = (i: number, p: Partial<ExtraDraft>) => set({ extras: extras.map((x, n) => (n === i ? { ...x, ...p } : x)) });
  const m: MasterDraft = d.master ?? { word: '', clue: '', message: '' };
  const setM = (p: Partial<MasterDraft>) => set({ master: { ...m, ...p } });
  const eggs = d.secrets.length + extras.length;
  const letters = m.word.replace(/[^A-Za-zÄÖÜäöü0-9]/g, '').length;

  return (
    <>
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22 }}>🧩 Schwere Geheimnisse</Text>
        <Txt variant="small">Für Profis: ohne Insider-Wissen kaum zu finden. Schreib einen Rätsel-Tipp dazu – der steht dann im Album.</Txt>
        {extras.map((x, i) => (
          <ExtraCard key={x.id} x={x} onChange={(p) => setX(i, p)} onRemove={() => set({ extras: extras.filter((_, n) => n !== i) })} />
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KINDS.map((k) => (
            <Pressable key={k.v} onPress={() => set({ extras: [...extras, { id: uid('x_'), kind: k.v, clue: '', message: '', effect: 'sterne' }] })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, opacity: pressed ? 0.6 : 1 })}>
              <Ionicons name={k.icon} size={15} color={colors.text} />
              <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{k.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22 }}>👑 Das Meisterwort</Text>
        <Txt variant="small">Jedes deiner eigenen Geheimnisse verrät {to} einen Buchstaben. Sind alle gesammelt und das Wort steht in der Suche, öffnet sich das große Finale.</Txt>
        <TextInput value={m.word} onChangeText={(word) => setM({ word })} placeholder="z. B. MEERBLICK" placeholderTextColor={colors.faint} autoCapitalize="characters" style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, color: colors.text, fontFamily: font.sansSemi, fontSize: 17, letterSpacing: 3 }} />
        {letters ? (
          <Txt variant="small" color={eggs ? colors.muted : colors.danger}>
            {eggs ? `${letters} Buchstaben auf ${eggs} Geheimnisse verteilt${letters > eggs ? ` – manche verraten mehrere` : ''}${eggs > letters ? ` – ${eggs - letters} verraten keinen` : ''}.` : 'Leg erst Geheimwörter oder schwere Geheimnisse an – sie tragen die Buchstaben.'}
          </Txt>
        ) : null}
        <TextInput value={m.clue} onChangeText={(clue) => setM({ clue })} placeholder="Rätsel-Tipp fürs Album (optional)" placeholderTextColor={colors.faint} style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 11, color: colors.text, fontFamily: font.sans, fontSize: 14 }} />
        <Surprise v={m} onChange={(p) => setM(p as Partial<MasterDraft>)} effect={false} />
      </View>
    </>
  );
}
