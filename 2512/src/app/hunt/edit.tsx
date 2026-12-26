import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import * as Print from 'expo-print';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Image } from 'expo-image';
import makeQr from 'qrcode-generator';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LinearGradient } from 'expo-linear-gradient';
import { MapIcon } from '../../components/TreasureArt';
import { DateField } from '../../components/DatePicker';
import { openInMaps } from '../../components/HuntNavigator';
import { QrCode } from '../../components/QrCode';
import { TimeField } from '../../components/TimeField';
import { Button, Txt } from '../../components/ui';
import { VoicePlayer, VoiceRecorder } from '../../components/Voice';
import { dateKey } from '../../lib/date';
import { cue } from '../../lib/feedback';
import { draftProblems, parseTemplate, type DraftStation, loadDraft, keepOldDraft, newDraft, newSecret, newStation, parseCoords, progressOf, qrPayload, saveDraft, sealDraft, type HuntDraft } from '../../lib/hunt';
import { choosePhotoSource } from '../../lib/photoSource';
import { addPhotos, photoUri } from '../../lib/storage';
import { usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { HuntAnswer, HuntNav, HuntStation } from '../../lib/types';
import { ensurePermission } from '../../lib/permissions';
import { useRun } from '../../lib/track';

const nowMs = () => Date.now();

const TYPES: { v: HuntAnswer; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { v: 'text', label: 'Antwort', icon: 'chatbubble-ellipses-outline' },
  { v: 'number', label: 'Zahl / Code', icon: 'keypad-outline' },
  { v: 'date', label: 'Datum', icon: 'calendar-outline' },
  { v: 'qr', label: 'QR-Code', icon: 'qr-code-outline' },
  { v: 'none', label: 'Nur „Gefunden“', icon: 'checkmark-circle-outline' },
];

const timeOf = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const withDay = (ms: number, day: string) => {
  const d = new Date(ms);
  const [y, m, dd] = day.split('-').map(Number);
  d.setFullYear(y, m - 1, dd);
  return d.getTime();
};
const withTime = (ms: number, time: string) => {
  const d = new Date(ms);
  const [h, mi] = time.split(':').map(Number);
  d.setHours(h, mi, 0, 0);
  return d.getTime();
};

/** die Schatzsuche bauen – Entwurf bleibt nur auf diesem Handy */
export default function HuntEdit() {
  const { data, publishHunt, deleteHunt } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const me = data.settings.me ?? 'a';
  const [d, setD] = useState<HuntDraft>(() => loadDraft() ?? newDraft(me, me === 'a' ? 'b' : 'a'));
  const [open, setOpen] = useState<number | 'final' | null>(0);
  const [importing, setImporting] = useState<string | null>(null);

  // Entwurf laufend sichern
  const latest = useRef(d);
  const stored = useRef(d);
  const flush = useCallback(() => {
    if (stored.current === latest.current) return;
    stored.current = latest.current;
    saveDraft(latest.current);
  }, []);
  useEffect(() => {
    latest.current = d;
    const t = setTimeout(flush, 400);
    return () => clearTimeout(t);
  }, [d, flush]);
  // beim Verlassen sofort sichern – sonst fehlte die letzte Änderung
  useEffect(() => flush, [flush]);

  const running = !!useRun().run;
  const live = data.hunts?.find((h) => h.id === d.id);
  const p = live ? progressOf(live) : null;
  const problems = draftProblems(d);
  const set = (patch: Partial<HuntDraft>) => setD((x) => ({ ...x, ...patch }));
  const setStation = (i: number, patch: Partial<HuntStation>) => setD((x) => ({ ...x, stations: x.stations.map((s, n) => (n === i ? { ...s, ...patch } : s)) }));
  const move = (i: number, by: number) =>
    setD((x) => {
      const list = [...x.stations];
      const j = i + by;
      if (j < 0 || j >= list.length) return x;
      [list[i], list[j]] = [list[j], list[i]];
      setOpen(j);
      return { ...x, stations: list };
    });
  const remove = (i: number) => setD((x) => ({ ...x, stations: x.stations.filter((_, n) => n !== i) }));

  const publish = () => {
    const go = () => {
      const version = Date.now();
      publishHunt(sealDraft(d, version));
      setD((x) => ({ ...x, published: version }));
      cue('chime', 'success');
      if (Platform.OS !== 'web') Alert.alert('Veröffentlicht 🗺️', `Die Schatzsuche erscheint bei ${people[d.to]} am ${new Date(d.startsAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} um ${timeOf(d.startsAt)} Uhr – nach dem Abgleich.`);
    };
    if (p && p.step > 0 && Platform.OS !== 'web') {
      Alert.alert('Neu veröffentlichen?', `${people[d.to]} ist schon bei Station ${p.step + 1}. Eine neue Version startet von vorne.`, [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Neu starten', style: 'destructive', onPress: go }]);
    } else go();
  };
  const removeAll = () => {
    const go = () => {
      if (live) deleteHunt(live.id);
      stored.current = latest.current;
      saveDraft(null);
      router.back();
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Schatzsuche löschen?', 'Entwurf und veröffentlichte Version verschwinden.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: go }]);
  };
  const qrStations = d.stations.map((s, i) => ({ s, i })).filter((x) => x.s.answer === 'qr');

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 60 }} keyboardShouldPersistTaps="handled">
      {live ? (
        <View style={{ backgroundColor: colors.cardAlt, borderRadius: radius.lg, padding: 16, gap: 4 }}>
          <Text style={{ color: colors.primary, fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2 }}>LIVE BEI {people[d.to].toUpperCase()}</Text>
          <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 19 }}>
            {p?.finishedAt ? 'Geschafft! 🎉' : live.startsAt > nowMs() ? `Startet ${new Date(live.startsAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}, ${timeOf(live.startsAt)} Uhr` : !p?.startedAt ? 'Noch nicht gestartet' : p.pausedAt ? `Pausiert bei Station ${p.step + 1} von ${live.count}` : `Bei Station ${p.step + 1} von ${live.count}`}
          </Text>
          {p && (p.step > 0 || p.hints) ? <Txt variant="small">{p.solvedAt.length} gelöst · {p.hints} Hinweise genommen{p.solvedAt.length ? ` · zuletzt ${timeOf(p.solvedAt[p.solvedAt.length - 1])} Uhr` : ''}</Txt> : null}
          {d.published !== live.version || d.updatedAt > live.version + 2000 ? <Txt variant="small" color={colors.danger}>Es gibt Änderungen, die noch nicht veröffentlicht sind.</Txt> : null}
        </View>
      ) : null}

      <Pressable onPress={() => { flush(); router.push('/hunt/run'); }} style={({ pressed }) => ({ borderRadius: radius.lg, overflow: 'hidden', opacity: pressed ? 0.85 : 1 })}>
        <LinearGradient colors={['#f8ecd6', '#ead2a6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
          <MapIcon size={50} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: '#3b2a26', fontFamily: font.serif, fontSize: 18 }}>{running ? 'Aufzeichnung läuft' : 'Unterwegs mitschneiden'}</Text>
            <Text style={{ color: '#6d5644', fontFamily: font.sans, fontSize: 13, lineHeight: 18 }}>{running ? 'Weiter zu Stationen, Weg und Zeiten' : `Draußen mit Zetteln gespielt: Weg, Zeiten und Funde aufzeichnen. Dafür nicht veröffentlichen – ${people[d.to]} sieht nichts.`}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#a5733c" />
        </LinearGradient>
      </Pressable>

      <Pressable onPress={() => setImporting('')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, opacity: pressed ? 0.7 : 1 })}>
        <Ionicons name="clipboard-outline" size={20} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 14.5 }}>Vorlage einfügen</Text>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Eine fertige Schatzsuche als Text – Stationen, Rätsel & Hinweise sind dann angelegt</Text>
        </View>
      </Pressable>
      <Modal visible={importing !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setImporting(null)}>
        <View style={{ flex: 1, backgroundColor: colors.bg, padding: 20, paddingTop: 28, gap: 12 }}>
          <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 24 }}>Vorlage einfügen</Text>
          <Txt variant="small">Den ganzen Vorlage-Text hier einfügen. Die Stationen im Entwurf werden ersetzt; Fotos und Standorte gleichnamiger Stationen bleiben.</Txt>
          {/* Knöpfe über dem Feld: unten lägen sie hinter der Tastatur */}
          <Button
            title="Übernehmen"
            disabled={!importing?.trim()}
            onPress={() => {
              const next = parseTemplate(importing ?? '', d);
              if (!next) {
                Alert.alert('Vorlage', 'Das ist keine gültige 2512-Vorlage. Bitte den ganzen Text einfügen – von { bis }.');
                return;
              }
              Keyboard.dismiss();
              flush();
              keepOldDraft();
              setD(next);
              setImporting(null);
              setOpen(0);
              cue('chime', 'success');
            }}
          />
          <Button title="Abbrechen" variant="ghost" onPress={() => setImporting(null)} />
          <TextInput value={importing ?? ''} onChangeText={setImporting} multiline placeholder='{ "vorlage": "2512", … }' placeholderTextColor={colors.faint} autoCapitalize="none" autoCorrect={false} style={{ flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, color: colors.text, fontFamily: font.sans, fontSize: 12.5, textAlignVertical: 'top' }} />
        </View>
      </Modal>

      <Field label="Titel" value={d.title} onChange={(title) => set({ title })} placeholder="Die große Schatzsuche" />
      <Field label="Begrüßung (zeigt sich am Anfang)" value={d.intro} onChange={(intro) => set({ intro })} placeholder="Bereit für ein Abenteuer? Folge den Hinweisen …" multiline />
      <View style={{ gap: 8 }}>
        <Txt variant="label">Für</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['a', 'b'] as const).map((x) => (
            <Pressable key={x} onPress={() => set({ to: x, from: x === 'a' ? 'b' : 'a' })} style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: d.to === x ? colors.text : colors.card }}>
              <Text style={{ color: d.to === x ? colors.bg : colors.text, fontFamily: font.sansMedium }}>{people[x]}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <DateField label="Sichtbar ab" value={dateKey(new Date(d.startsAt))} onChange={(v) => v && set({ startsAt: withDay(d.startsAt, v) })} />
      <TimeField value={timeOf(d.startsAt)} onChange={(v) => set({ startsAt: withTime(d.startsAt, v ?? '00:00') })} />
      <Txt variant="small">Vorher sieht {people[d.to]} nichts davon. Ab dann erscheint sie in der App – gestartet wird sie erst per Knopf „Schatzsuche beginnen“, und pausieren geht jederzeit.</Txt>

      <Txt variant="label">Stationen</Txt>
      {d.stations.map((s, i) => (
        <StationCard key={i} s={s} i={i} count={d.stations.length} open={open === i} onToggle={() => setOpen(open === i ? null : i)} onChange={(patch) => setStation(i, patch)} onMove={(by) => move(i, by)} onRemove={() => remove(i)} />
      ))}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {TYPES.map((t) => (
          <Pressable
            key={t.v}
            onPress={() => {
              setD((x) => ({ ...x, stations: [...x.stations, newStation(t.v)] }));
              setOpen(d.stations.length);
            }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, opacity: pressed ? 0.6 : 1 })}
          >
            <Ionicons name="add" size={15} color={colors.text} />
            <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <Txt variant="label">Finale – der Schatz</Txt>
      <FinalCard f={d.final} open={open === 'final'} onToggle={() => setOpen(open === 'final' ? null : 'final')} onChange={(patch) => set({ final: { ...d.final, ...patch } })} />

      {problems.length ? (
        <View style={{ backgroundColor: colors.card, borderRadius: radius.md, padding: 12, gap: 4 }}>
          <Txt variant="small">Zum Veröffentlichen fehlt noch (fürs Mitschneiden unterwegs egal):</Txt>
          {problems.map((x) => (
            <Text key={x} style={{ color: colors.danger, fontFamily: font.sans, fontSize: 13 }}>
              • {x}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={{ gap: 10 }}>
        <Button title="Testlauf" icon="play-outline" variant="secondary" disabled={!!problems.length} onPress={() => { flush(); router.push({ pathname: '/hunt/[id]', params: { id: 'test' } }); }} />
        {qrStations.length ? <Button title={`QR-Codes drucken (${qrStations.length})`} icon="print-outline" variant="secondary" onPress={() => void printQr(d)} /> : null}
        <Button title={live ? 'Änderungen veröffentlichen' : 'Veröffentlichen 🗺️'} disabled={!!problems.length} onPress={publish} />
        <Button title="Schatzsuche löschen" variant="ghost" onPress={removeAll} />
      </View>
    </ScrollView>
  );
}

function Field({ label, value, onChange, placeholder, multiline, keyboard }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; keyboard?: 'default' | 'number-pad' }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label">{label}</Txt>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        multiline={multiline}
        keyboardType={keyboard}
        style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, color: colors.text, fontFamily: font.sans, fontSize: 15.5, minHeight: multiline ? 80 : undefined, textAlignVertical: multiline ? 'top' : 'center' }}
      />
    </View>
  );
}

function MediaFields({ photo, voice, voiceSec, onChange }: { photo?: string; voice?: string; voiceSec?: number; onChange: (p: { photo?: string; voice?: string; voiceSec?: number }) => void }) {
  const { colors } = useTheme();
  const pick = async () => {
    const src = await choosePhotoSource('Foto');
    if (!src) return;
    const [name] = await addPhotos(src, false);
    if (name) onChange({ photo: name });
  };
  return (
    <View style={{ gap: 10 }}>
      {photo ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Image source={{ uri: photoUri(photo) }} style={{ width: 70, height: 70, borderRadius: 8 }} contentFit="cover" />
          <Pressable onPress={() => onChange({ photo: undefined })} hitSlop={8}>
            <Ionicons name="close-circle" size={24} color={colors.muted} />
          </Pressable>
        </View>
      ) : (
        <Button title="Foto (optional)" icon="image-outline" variant="secondary" onPress={() => void pick()} />
      )}
      {voice ? <VoicePlayer name={voice} sec={voiceSec} onDelete={() => onChange({ voice: undefined, voiceSec: undefined })} /> : <VoiceRecorder onDone={(name, sec) => onChange({ voice: name, voiceSec: sec })} />}
    </View>
  );
}

/** Ort fürs Versteck: aktueller Standort oder eingefügte Koordinaten */
function NavFields({ nav, onChange, label, need }: { nav?: HuntNav; onChange: (n: HuntNav | undefined) => void; label: string; need?: { radius: number; label?: string } }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [paste, setPaste] = useState('');
  const here = async () => {
    setBusy(true);
    try {
      if (!(await ensurePermission('standort'))) return;
      const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      onChange({ lat: l.coords.latitude, lng: l.coords.longitude, radius: nav?.radius ?? need?.radius ?? 20, label: nav?.label ?? need?.label });
      cue('pop', 'success');
      if ((l.coords.accuracy ?? 0) > 25 && Platform.OS !== 'web') Alert.alert('GPS ungenau', `Genauigkeit ±${Math.round(l.coords.accuracy ?? 0)} m. Am besten draußen nochmal tippen oder den Radius größer machen.`);
    } catch (e) {
      Alert.alert('Standort', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <Txt variant="label">{label}</Txt>
      {nav ? (
        <View style={{ backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="location" size={18} color={colors.primary} />
            <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 13.5 }}>
              {nav.lat.toFixed(5)}, {nav.lng.toFixed(5)}
            </Text>
            <Pressable onPress={() => openInMaps(nav)} hitSlop={6}>
              <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13 }}>Prüfen</Text>
            </Pressable>
            <Pressable onPress={() => onChange(undefined)} hitSlop={6}>
              <Ionicons name="close-circle" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>„Da“ ab</Text>
            {[...new Set([10, 20, 30, 50, 100, nav.radius])].sort((a, b) => a - b).map((r) => (
              <Pressable key={r} onPress={() => onChange({ ...nav, radius: r })} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: nav.radius === r ? colors.text : colors.card }}>
                <Text style={{ color: nav.radius === r ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 12.5 }}>{r} m</Text>
              </Pressable>
            ))}
          </View>
          <TextInput value={nav.label ?? ''} onChangeText={(t) => onChange({ ...nav, label: t || undefined })} placeholder="Überschrift, z. B. „Zum alten Baum“" placeholderTextColor={colors.faint} style={{ color: colors.text, fontFamily: font.sans, fontSize: 14, paddingVertical: 6 }} />
        </View>
      ) : (
        <>
          {need ? (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: radius.md, padding: 10 }}>
              <Text style={{ fontSize: 16 }}>📍</Text>
              <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>Ort noch vor Ort übernehmen{need.label ? `: ${need.label}` : ''} (Radius {need.radius} m)</Text>
            </View>
          ) : null}
          <Button title={busy ? 'Suche Standort …' : 'Hier bin ich – Standort übernehmen'} icon="navigate-outline" variant="secondary" loading={busy} disabled={busy} onPress={() => void here()} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={paste} onChangeText={setPaste} placeholder="oder Koordinaten / Maps-Link einfügen" placeholderTextColor={colors.faint} autoCapitalize="none" style={{ flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontFamily: font.sans, fontSize: 13.5 }} />
            <Button
              title="OK"
              variant="secondary"
              disabled={!parseCoords(paste)}
              onPress={() => {
                const c = parseCoords(paste);
                if (c) onChange({ ...c, radius: need?.radius ?? 20, label: need?.label });
                setPaste('');
              }}
            />
          </View>
        </>
      )}
    </View>
  );
}

/** kleines Foto-Feld: Kamera oder Galerie, mit Löschen */
function PhotoSlot({ name, size, title, onChange }: { name?: string; size: number; title: string; onChange: (n: string | undefined) => void }) {
  const { colors } = useTheme();
  const pick = async () => {
    const src = await choosePhotoSource(title);
    if (!src) return;
    const [n] = await addPhotos(src, false);
    if (n) onChange(n);
  };
  if (name) {
    return (
      <View>
        <Image source={{ uri: photoUri(name) }} style={{ width: size, height: size, borderRadius: 8 }} contentFit="cover" />
        <Pressable onPress={() => onChange(undefined)} hitSlop={8} style={{ position: 'absolute', top: -6, right: -6 }}>
          <Ionicons name="close-circle" size={20} color={colors.text} />
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable onPress={() => void pick()} accessibilityLabel={title} style={({ pressed }) => ({ width: size, height: size, borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name="camera-outline" size={size > 50 ? 24 : 18} color={colors.muted} />
    </Pressable>
  );
}

function StationCard({ s, i, count, open, onToggle, onChange, onMove, onRemove }: { s: DraftStation; i: number; count: number; open: boolean; onToggle: () => void; onChange: (p: Partial<HuntStation>) => void; onMove: (by: number) => void; onRemove: () => void }) {
  const { colors } = useTheme();
  const type = TYPES.find((t) => t.v === s.answer)!;
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' }}>
      <Pressable onPress={onToggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
        <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontFamily: font.sansSemi }}>{i + 1}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 14.5 }} numberOfLines={1}>
            {s.prompt.trim() || 'Neue Station'}
          </Text>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12 }}>
            {type.label}
            {s.nav ? ' · 📍 Ort' : ''}
            {s.opensAt ? ` · ⏰ ${timeOf(s.opensAt)}` : ''}
            {s.hints.filter((h) => h.trim()).length ? ` · 💡 ${s.hints.filter((h) => h.trim()).length}` : ''}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
      </Pressable>
      {open ? (
        <View style={{ padding: 14, paddingTop: 0, gap: 14 }}>
          <Field label="Aufgabe / Rätsel" value={s.prompt} onChange={(prompt) => onChange({ prompt })} placeholder="z. B. Wo haben wir uns das erste Mal geküsst? Dort wartet etwas auf dich …" multiline />
          <MediaFields photo={s.photo} voice={s.voice} voiceSec={s.voiceSec} onChange={onChange} />
          <Field label="Name unterwegs (optional)" value={(s as DraftStation).name ?? ''} onChange={(name) => onChange({ name: name || undefined } as Partial<DraftStation>)} placeholder="z. B. „Unser Treffpunkt“" />
          <NavFields nav={s.nav} need={s.needsPlace} onChange={(nav) => onChange({ nav, needsPlace: nav ? undefined : s.needsPlace } as Partial<DraftStation>)} label="Ort im echten Leben (optional)" />
          {s.nav && s.answer !== 'none' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 14 }}>Lösung erst vor Ort</Text>
                <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12 }}>Das Antwortfeld geht erst auf, wenn sie dort ist</Text>
              </View>
              <Switch value={s.onSite !== false} onValueChange={(v) => onChange({ onSite: v })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
            </View>
          ) : null}

          <View style={{ gap: 8 }}>
            <Txt variant="label">Lösung</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {TYPES.map((t) => (
                <Pressable key={t.v} onPress={() => t.v !== s.answer && onChange({ answer: t.v, answers: t.v === 'qr' ? [newSecret()] : [] })} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: s.answer === t.v ? colors.text : colors.bg }}>
                  <Ionicons name={t.icon} size={14} color={s.answer === t.v ? colors.bg : colors.text} />
                  <Text style={{ color: s.answer === t.v ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 12.5 }}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
            <AnswerFields s={s} onChange={onChange} />
          </View>

          <View style={{ gap: 6 }}>
            <Txt variant="label">Hinweise (optional, werden nacheinander freigegeben)</Txt>
            {[0, 1, 2].map((n) => (
              <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput
                  value={s.hints[n] ?? ''}
                  onChangeText={(t) => onChange({ hints: [0, 1, 2].map((k) => (k === n ? t : (s.hints[k] ?? ''))) })}
                  placeholder={['Kleiner Schubs …', 'Deutlicher …', 'Fast die Lösung …'][n]}
                  placeholderTextColor={colors.faint}
                  style={{ flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontFamily: font.sans, fontSize: 14 }}
                />
                <PhotoSlot
                  name={s.hintPhotos?.[n] ?? undefined}
                  size={42}
                  title={`Foto zu Hinweis ${n + 1}`}
                  onChange={(photo) => onChange({ hintPhotos: [0, 1, 2].map((k) => (k === n ? (photo ?? null) : (s.hintPhotos?.[k] ?? null))) })}
                />
              </View>
            ))}
            <Txt variant="small">📷 Foto zu einem Hinweis, z. B. vom Ast mit der Schleife – erscheint erst, wenn sie den Hinweis nimmt.</Txt>
          </View>
          <Field label="Nach dem Lösen (optional)" value={s.found ?? ''} onChange={(found) => onChange({ found: found || undefined })} placeholder="z. B. Genau! Und jetzt schau unter die Bank 😉" multiline />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <PhotoSlot name={s.foundPhoto} size={64} title="Foto nach dem Lösen" onChange={(foundPhoto) => onChange({ foundPhoto })} />
            <Txt variant="small" style={{ flex: 1 }}>Foto nach dem Lösen – z. B. vom nächsten Versteck aus umgedreht fotografiert, damit sie weiß, wohin es geht.</Txt>
          </View>

          <View style={{ gap: 6 }}>
            <Txt variant="label">Öffnet frühestens (optional)</Txt>
            {s.opensAt ? (
              <View style={{ gap: 8 }}>
                <DateField label="" value={dateKey(new Date(s.opensAt))} onChange={(v) => v && onChange({ opensAt: withDay(s.opensAt!, v) })} />
                <TimeField value={timeOf(s.opensAt)} onChange={(v) => onChange({ opensAt: withTime(s.opensAt!, v ?? '00:00') })} />
                <Button title="Ohne Uhrzeit-Sperre" variant="ghost" onPress={() => onChange({ opensAt: undefined })} />
              </View>
            ) : (
              <Button title="Uhrzeit-Sperre hinzufügen" icon="time-outline" variant="ghost" onPress={() => onChange({ opensAt: withTime(Date.now(), '20:00') })} />
            )}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <Pressable disabled={i === 0} onPress={() => onMove(-1)} hitSlop={8} style={{ opacity: i === 0 ? 0.3 : 1 }}>
                <Ionicons name="arrow-up" size={22} color={colors.text} />
              </Pressable>
              <Pressable disabled={i === count - 1} onPress={() => onMove(1)} hitSlop={8} style={{ opacity: i === count - 1 ? 0.3 : 1 }}>
                <Ionicons name="arrow-down" size={22} color={colors.text} />
              </Pressable>
            </View>
            <Pressable onPress={onRemove} hitSlop={8}>
              <Text style={{ color: colors.danger, fontFamily: font.sansMedium }}>Station löschen</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function AnswerFields({ s, onChange }: { s: HuntStation; onChange: (p: Partial<HuntStation>) => void }) {
  const { colors } = useTheme();
  if (s.answer === 'none') return <Txt variant="small">Kein Rätsel – ein Knopf „Gefunden“ bzw. „Weiter“. Gut für Orte, an denen etwas abgeholt wird.</Txt>;
  if (s.answer === 'qr') {
    const code = s.answers[0] ?? '';
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <QrCode value={qrPayload(code)} size={96} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15, letterSpacing: 1.5 }}>{code}</Text>
          <Txt variant="small">Druck den Code aus und versteck ihn am Ort. Scannen oder abtippen löst die Station.</Txt>
          <Pressable
            onPress={() => {
              const go = () => onChange({ answers: [newSecret()] });
              if (Platform.OS === 'web') return go();
              Alert.alert('Neuer Code?', 'Ein schon ausgedruckter QR-Code funktioniert dann nicht mehr.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Neuer Code', style: 'destructive', onPress: go }]);
            }}
            hitSlop={6}
          >
            <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13 }}>Neuer Code</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  if (s.answer === 'date') {
    return <DateField label="Richtiges Datum" value={s.answers[0]} onChange={(v) => onChange({ answers: v ? [v] : [] })} />;
  }
  const list = s.answer === 'number' ? s.answers.slice(0, 1) : s.answers;
  const rows = s.answer === 'number' ? [list[0] ?? ''] : [...list, ''];
  return (
    <View style={{ gap: 6 }}>
      {rows.map((a, n) => (
        <TextInput
          key={n}
          value={a}
          onChangeText={(t) => {
            const next = [...rows];
            next[n] = t;
            onChange({ answers: next.filter((x, k) => x.trim() || k < next.length - 1).filter((x) => x.trim()) });
          }}
          placeholder={s.answer === 'number' ? 'z. B. 4712' : n === 0 ? 'Richtige Antwort' : 'weitere erlaubte Schreibweise'}
          placeholderTextColor={colors.faint}
          keyboardType={s.answer === 'number' ? 'number-pad' : 'default'}
          autoCapitalize="none"
          style={{ backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontFamily: font.sans, fontSize: 14.5 }}
        />
      ))}
      {s.answer === 'text' ? <Txt variant="small">Groß/klein, Leerzeichen, Satzzeichen und ä/ae sind egal. Für andere Schreibweisen einfach weitere Zeilen füllen.</Txt> : null}
    </View>
  );
}

function FinalCard({ f, open, onToggle, onChange }: { f: HuntDraft['final']; open: boolean; onToggle: () => void; onChange: (p: Partial<HuntDraft['final']>) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: '#d9b46a' }}>
      <Pressable onPress={onToggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
        <Text style={{ fontSize: 24 }}>🎁</Text>
        <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 14.5 }} numberOfLines={1}>
          {f.text.trim() || 'Was wartet am Ende?'}
        </Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
      </Pressable>
      {open ? (
        <View style={{ padding: 14, paddingTop: 0, gap: 14 }}>
          <Field label="Brief zum Schatz" value={f.text} onChange={(text) => onChange({ text })} placeholder="Du hast es geschafft! Dein Geschenk liegt …" multiline />
          <MediaFields photo={f.photo} voice={f.voice} voiceSec={f.voiceSec} onChange={onChange} />
          <NavFields nav={f.nav} need={f.needsPlace} onChange={(nav) => onChange({ nav, needsPlace: nav ? undefined : f.needsPlace })} label="Ort des Geschenks (optional)" />
        </View>
      ) : null}
    </View>
  );
}

/** alle QR-Codes als PDF – zum Ausdrucken und Verstecken */
async function printQr(d: HuntDraft) {
  const items = d.stations
    .map((s, i) => ({ s, i }))
    .filter((x) => x.s.answer === 'qr')
    .map(({ s, i }) => {
      const qr = makeQr(0, 'M');
      qr.addData(qrPayload(s.answers[0] ?? ''));
      qr.make();
      return `<div class="card"><div class="k">2512 · SCHATZSUCHE</div><div class="qr">${qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div><div class="code">${s.answers[0]}</div><div class="n">Station ${i + 1}</div><div class="hint">Mit der App scannen 🗝️</div></div>`;
    })
    .join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  body { font-family: Georgia, serif; margin: 24px; }
  .wrap { display: flex; flex-wrap: wrap; gap: 18px; }
  .card { width: 240px; border: 2px dashed #c25b6a; border-radius: 16px; padding: 16px; text-align: center; page-break-inside: avoid; }
  .k { font: 600 10px Helvetica, sans-serif; letter-spacing: 2px; color: #c25b6a; }
  .qr { width: 190px; margin: 10px auto; }
  .code { font: 600 16px 'Courier New', monospace; letter-spacing: 2px; }
  .n { font-size: 13px; color: #7b6a64; margin-top: 4px; }
  .hint { font-size: 12px; color: #7b6a64; }
  </style></head><body><div class="wrap">${items}</div></body></html>`;
  try {
    if (Platform.OS === 'web') return void (await Print.printAsync({ html }));
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'QR-Codes drucken', UTI: 'com.adobe.pdf' });
  } catch (e) {
    Alert.alert('QR-Codes', e instanceof Error ? e.message : String(e));
  }
}
