import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openInMaps } from '../../components/HuntNavigator';
import { RouteSketch, RouteStats, routeStats, RouteTimeline } from '../../components/RouteMap';
import { MapIcon, Parchment } from '../../components/TreasureArt';
import { Button, Txt } from '../../components/ui';
import { dateKey } from '../../lib/date';
import { cue } from '../../lib/feedback';
import { reverseGeocode } from '../../lib/geo';
import { formatDistance, loadDraft, solvedHunt, type HuntDraft } from '../../lib/hunt';
import { useScreenOn } from '../../lib/keepAwake';
import { ensurePermission } from '../../lib/permissions';
import { choosePhotoSource } from '../../lib/photoSource';
import { formatClock, formatMetres } from '../../lib/route';
import { addPhotos } from '../../lib/storage';
import { usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import { addRunPhoto, clearRun, endRun, foundStop, pocketReady, renameRun, resumeTracking, routeOf, shiftStop, startRun, startTracking, toNext, undoStop, usableDraft, useRun, type HuntRun, type RunStep, type TrackMode } from '../../lib/track';

const nowMs = () => Date.now();
const confirm = (title: string, msg: string, ok: string, run: () => void) => {
  if (Platform.OS === 'web') {
    if ((globalThis as any).confirm?.(`${title}\n${msg}`)) run();
    return;
  }
  Alert.alert(title, msg, [{ text: 'Abbrechen', style: 'cancel' }, { text: ok, style: 'destructive', onPress: run }]);
};

/** Schatzsuche begleiten: Weg, Zeiten und Funde aufzeichnen – daraus wird am Ende eine Erinnerung */
export default function RunScreen() {
  const { run, mode } = useRun();
  if (!run) return <Start />;
  return run.endedAt ? <Done run={run} /> : <Live run={run} mode={mode} />;
}

function Info({ icon, children }: { icon: React.ComponentProps<typeof Ionicons>['name']; children: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Ionicons name={icon} size={20} color={colors.primary} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, color: colors.text, fontFamily: font.sans, fontSize: 15, lineHeight: 22 }}>{children}</Text>
    </View>
  );
}

function Row({ label, children }: { label: string; children: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <Txt variant="label">{label}</Txt>
      <Text style={{ color: colors.text, fontFamily: font.sans, fontSize: 15, lineHeight: 22 }}>{children}</Text>
    </View>
  );
}

// ---------- Vorher

function Start() {
  const { data } = useStore();
  const people = usePeople();
  const insets = useSafeAreaInsets();
  const other = people[data.settings.me === 'b' ? 'a' : 'b'];
  const [draft] = useState<HuntDraft | null>(loadDraft);
  const [busy, setBusy] = useState(false);
  const ready = usableDraft(draft);
  const go = async () => {
    setBusy(true);
    const ok = await ensurePermission('standort');
    setBusy(false);
    const begin = () => {
      startRun(draft);
      cue('chime', 'success');
    };
    if (ok) return begin();
    confirm('Ohne Standort starten?', 'Dann werden nur Zeiten und Stationen festgehalten, aber nicht euer Weg.', 'Trotzdem starten', begin);
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 22, paddingBottom: insets.bottom + 40 }}>
      <Parchment seed={31} style={{ alignItems: 'center', paddingVertical: 30, paddingHorizontal: 26, gap: 8 }}>
        <MapIcon size={110} />
        <Text style={{ color: '#3b2a26', fontFamily: font.handBold, fontSize: 32, textAlign: 'center' }}>{ready ? draft.title : 'Unterwegs mitschneiden'}</Text>
        <Text style={{ color: '#6d5644', fontFamily: font.sans, fontSize: 14, textAlign: 'center' }}>{ready ? `${draft.stations.length} Stationen und der Schatz` : 'Ohne Vorlage: Stationen zählst du unterwegs einfach mit'}</Text>
      </Parchment>
      <View style={{ gap: 14 }}>
        <Info icon="footsteps-outline">Der Weg, die Strecke und die Zeit von Station zu Station werden aufgezeichnet.</Info>
        <Info icon="cube-outline">Habt ihr eine Station gefunden, tippst du einmal auf den großen Knopf. Lösungen und Tipps stehen dir als Spickzettel daneben.</Info>
        <Info icon="phone-portrait-outline">{pocketReady ? 'Danach kann das Handy wieder in die Tasche. Nur ganz schließen (nach oben wegwischen) solltest du die App nicht.' : 'Der Weg wird hier nur gezeichnet, solange die App offen und der Bildschirm an ist.'}</Info>
        <Info icon="heart-outline">{`Am Ende wird daraus eine Erinnerung mit Karte. ${other} sieht vorher nichts davon.`}</Info>
      </View>
      <Button title="Aufzeichnung starten" icon="play" loading={busy} disabled={busy} onPress={() => void go()} />
    </ScrollView>
  );
}

// ---------- Unterwegs

function useSeconds(): number {
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    const t = setInterval(() => setNow(nowMs()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function Live({ run, mode }: { run: HuntRun; mode: TrackMode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const now = useSeconds();
  // nach einem Fund kurz sperren: ein Doppeltipp soll keine Station überspringen
  const [lockUntil, setLockUntil] = useState(0);
  const [adding, setAdding] = useState(false);
  useScreenOn(mode === 'offen', 'weg');
  useEffect(() => {
    void resumeTracking();
  }, []);

  const i = run.stops.length;
  const step: RunStep | undefined = run.steps[i];
  const last = run.stops[i - 1];
  const total = (now - run.startedAt) / 1000;
  const isFinal = run.steps.length > 0 && i === run.steps.length - 1;
  const rest = toNext(run);
  const locked = now < lockUntil;
  const silent = mode === 'aus' || !run.here ? total > 20 : now - run.here.at > 20 * 60000;
  const vague = !!run.here && run.here.acc > 200;

  const found = (final: boolean) => {
    if (nowMs() < lockUntil) return;
    setLockUntil(nowMs() + 2500);
    foundStop(final);
    cue('chime', 'success');
  };
  const photo = async () => {
    const src = await choosePhotoSource('Foto');
    if (!src) return;
    setAdding(true);
    try {
      const [name] = await addPhotos(src, false);
      if (name) addRunPhoto(name);
    } catch (e) {
      Alert.alert('Foto', e instanceof Error ? e.message : String(e));
    } finally {
      setAdding(false);
    }
  };
  const gps = async () => {
    if (await ensurePermission('standort')) await startTracking();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 40 }}>
      <RouteStats
        items={[
          { value: formatClock(total), label: 'unterwegs' },
          { value: formatClock(total - (last?.t ?? 0)), label: 'diese Station' },
          { value: formatMetres(run.distance), label: 'gelaufen' },
        ]}
      />

      {silent || vague ? (
        <Pressable onPress={() => void gps()} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: radius.md, padding: 12 }}>
          <Ionicons name="navigate-circle-outline" size={22} color={colors.danger} />
          <Text style={{ flex: 1, color: colors.text, fontFamily: font.sans, fontSize: 13.5, lineHeight: 19 }}>
            {vague ? 'Der Standort ist nur ungefähr. In den Einstellungen bei 2512 „Genauer Standort“ einschalten.' : 'Gerade kommt kein GPS an, der Weg wird nicht gezeichnet. Zeiten laufen weiter. Hier tippen, um es nochmal zu versuchen.'}
          </Text>
        </Pressable>
      ) : mode === 'offen' ? (
        <Txt variant="small">Diese Version zeichnet nur auf, solange die App offen und der Bildschirm an ist.</Txt>
      ) : null}

      <View style={{ backgroundColor: colors.card, borderRadius: radius.xl, padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label">{isFinal ? 'Jetzt: das Finale' : `Jetzt: Station ${i + 1}${run.steps.length ? ` von ${run.steps.length - 1}` : ''}`}</Txt>
            <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 25, lineHeight: 31 }}>{step?.name ?? `Station ${i + 1}`}</Text>
          </View>
          {step?.nav ? (
            <Pressable onPress={() => openInMaps(step.nav!)} hitSlop={8} accessibilityLabel="In Karten öffnen" style={{ alignItems: 'center' }}>
              <Ionicons name="navigate-circle" size={30} color={colors.primary} />
              {rest != null ? <Text style={{ color: colors.muted, fontFamily: font.sansMedium, fontSize: 12 }}>{formatDistance(rest)}</Text> : null}
            </Pressable>
          ) : null}
        </View>
        <Button
          title={isFinal ? 'Schatz gefunden 🎉' : `Station ${i + 1} gefunden`}
          icon={isFinal ? undefined : 'checkmark-circle-outline'}
          disabled={locked}
          onPress={() => found(false)}
          style={{ paddingVertical: 20 }}
        />
        {!run.steps.length ? <Button title="Das war der Schatz 🎉" variant="secondary" disabled={locked} onPress={() => found(true)} /> : null}
        {step ? <Cheat key={i} step={step} /> : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title={run.photos.length ? `Foto (${run.photos.length})` : 'Foto'} icon="camera-outline" variant="secondary" loading={adding} disabled={adding} onPress={() => void photo()} style={{ flex: 1 }} />
        {last ? <Button title="Rückgängig" icon="arrow-undo-outline" variant="secondary" onPress={() => confirm('Letzten Fund zurücknehmen?', `„${last.name}“ ist dann wieder offen.`, 'Zurücknehmen', undoStop)} style={{ flex: 1 }} /> : null}
      </View>
      {last && total - last.t < 30 * 60 ? <Earlier /> : null}

      <RouteSketch route={run} width={width - 40} live />
      {run.stops.length ? <RouteTimeline startedAt={run.startedAt} stops={run.stops} /> : null}

      <Button title="Aufzeichnung beenden" variant="ghost" onPress={() => confirm('Aufzeichnung beenden?', 'Danach kannst du sie als Erinnerung speichern oder verwerfen.', 'Beenden', endRun)} />
    </ScrollView>
  );
}

/** Spickzettel: Rätsel, Lösung und Tipps der aktuellen Station – erst nach dem Antippen, falls jemand mitschaut */
function Cheat({ step }: { step: RunStep }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  if (!step.task && !step.solution && !step.hints.length && !step.found) return null;
  return (
    <View style={{ gap: 12 }}>
      <Pressable onPress={() => setOpen(!open)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={open ? 'eye-off-outline' : 'eye-outline'} size={17} color={colors.primary} />
        <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 14.5 }}>{open ? 'Spickzettel verstecken' : 'Spickzettel zeigen'}</Text>
      </Pressable>
      {open ? (
        <View style={{ gap: 12 }}>
          {step.solution ? <Row label="Lösung">{step.solution}</Row> : null}
          {step.hints.map((h, n) => (
            <Row key={n} label={`Tipp ${n + 1}`}>{h}</Row>
          ))}
          {step.task ? <Row label="Rätsel">{step.task}</Row> : null}
          {step.found ? <Row label="Danach">{step.found}</Row> : null}
        </View>
      ) : null}
    </View>
  );
}

/** erst später getippt? */
function Earlier() {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ flex: 1, color: colors.muted, fontFamily: font.sans, fontSize: 13.5 }}>Der letzte Fund war schon früher?</Text>
      {[1, 5].map((m) => (
        <Pressable key={m} onPress={() => { shiftStop(m); cue('tick'); }} hitSlop={4} style={({ pressed }) => ({ paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{m} Min</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------- Geschafft

function Done({ run }: { run: HuntRun }) {
  const { colors } = useTheme();
  const { data, addMemory, publishHunt, deleteHunt } = useStore();
  const people = usePeople();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [saving, setSaving] = useState(false);
  const saved = useRef(false);
  const other = people[data.settings.me === 'b' ? 'a' : 'b'];
  const route = routeOf(run);
  const last = run.stops[run.stops.length - 1];
  // Rätsel zum Nachlesen – nur, wenn der Schatz auch gefunden wurde
  const [solved] = useState(() => {
    const d = loadDraft();
    return last?.final && d && d.id === run.draftId ? solvedHunt(d, run.startedAt, run.stops.map((s) => run.startedAt + s.t * 1000), run.endedAt ?? nowMs()) : null;
  });
  const [riddles, setRiddles] = useState(true);
  const published = data.hunts?.some((h) => h.id === run.draftId);

  const save = async () => {
    if (saved.current) return;
    saved.current = true;
    setSaving(true);
    const geo = last?.lat != null && last.lng != null ? { lat: last.lat, lng: last.lng } : route.points.length ? { lat: route.points[route.points.length - 1][0], lng: route.points[route.points.length - 1][1] } : undefined;
    // Ortsname ist nur ein Extra – ohne Netz nicht lange warten
    const place = geo ? await Promise.race([reverseGeocode(geo).catch(() => undefined), new Promise<undefined>((r) => setTimeout(() => r(undefined), 6000))]) : undefined;
    const start = new Date(run.startedAt);
    const id = addMemory({ title: run.title.trim() || 'Unsere Schatzsuche', date: dateKey(start), kind: 'besonders', place, geo, photos: run.photos, cover: 0, favorite: false, route });
    if (solved && riddles) publishHunt(solved);
    // sonst käme bei der anderen Person noch „Eine Schatzsuche wartet auf dich“
    else if (published && last?.final && run.draftId) deleteHunt(run.draftId);
    clearRun(true);
    cue('chime', 'success');
    router.replace({ pathname: '/memory/[id]', params: { id } });
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: insets.bottom + 40 }}>
      <RouteSketch route={route} width={width - 40} label={last?.final ? 'Schatz gefunden!' : 'Euer Weg'} />
      <RouteStats items={routeStats(route)} />
      <View style={{ gap: 6 }}>
        <Txt variant="label">Titel der Erinnerung</Txt>
        <TextInput value={run.title} onChangeText={renameRun} placeholder="Unsere Schatzsuche" placeholderTextColor={colors.faint} style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 13, color: colors.text, fontFamily: font.serif, fontSize: 19 }} />
      </View>
      <RouteTimeline startedAt={run.startedAt} stops={run.stops} />
      {solved ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>Rätsel zum Nachlesen</Text>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13, lineHeight: 18 }}>{`Die gelöste Schatzsuche liegt dann auch bei ${other} in der App.`}</Text>
          </View>
          <Switch value={riddles} onValueChange={setRiddles} trackColor={{ true: colors.primary }} />
        </View>
      ) : null}
      <View style={{ gap: 10 }}>
        <Button title="Als Erinnerung speichern" icon="heart" loading={saving} disabled={saving} onPress={() => void save()} />
        <Button title="Weiter aufzeichnen" icon="arrow-undo-outline" variant="secondary" disabled={saving} onPress={undoStop} />
        <Button title="Verwerfen" variant="danger" disabled={saving} onPress={() => confirm('Aufzeichnung verwerfen?', 'Weg, Zeiten und die Fotos aus dieser Aufzeichnung sind dann weg.', 'Verwerfen', () => { clearRun(false); router.back(); })} />
      </View>
    </ScrollView>
  );
}
