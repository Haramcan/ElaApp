import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ackSolved, beginHunt, huntMinutes, huntState, pauseHunt, pendingSolved, readFinal, readPast, readStation, resumeHunt, tryAnswer } from '../lib/hunt';
import { useScreenOn } from '../lib/keepAwake';
import { router } from 'expo-router';
import { ensurePermission } from '../lib/permissions';
import { cue } from '../lib/feedback';
import { photoUri } from '../lib/storage';
import { usePeople } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { Hunt, HuntProgress, HuntStation } from '../lib/types';
import { CalendarModal } from './DatePicker';
import { HuntNavigator } from './HuntNavigator';
import { LetterPaper } from './LetterPaper';
import { HeartBurst } from './Motion';
import { INK as MAP_INK, MapIcon, Medal, Parchment, TreasureChest, TreasurePath } from './TreasureArt';
import { Button, Txt } from './ui';
import { VoicePlayer } from './Voice';

const WRONG = ['Nicht ganz … 🤔', 'Knapp daneben!', 'Hmm, nochmal überlegen 💭', 'Fast – denk an uns 💞', 'Nope 😄 Vielleicht ein Hinweis?'];
const tick = () => Date.now();

/** spielt eine Schatzsuche – echt (Fortschritt wird gespeichert) oder als Testlauf */
export function HuntPlay({ hunt, progress, onProgress, test }: { hunt: Hunt; progress: HuntProgress; onProgress: (p: HuntProgress) => void; test?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const people = usePeople();
  const station = useMemo(() => readStation(hunt, progress), [hunt, progress]);
  const final = useMemo(() => readFinal(hunt, progress), [hunt, progress]);
  // gelöst, aber noch nicht weitergetippt – steht im Fortschritt, damit der Text danach nicht verloren geht
  const solved = useMemo(() => pendingSolved(hunt, progress), [hunt, progress]);
  const W = Math.min(width - 32, 480);

  const done = progress.step >= hunt.count;
  const state = huntState(progress);
  const change = (p: HuntProgress) => onProgress(p);
  useScreenOn(state === 'laeuft', 'hunt');

  // noch nicht begonnen: Startseite mit Knopf – die App bleibt ganz normal nutzbar
  if (state === 'neu') {
    return (
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 40, alignItems: 'center' }}>
        {test ? <TestBadge /> : null}
        <Animated.View entering={FadeInDown.duration(600)} style={{ width: W }}>
        <Parchment style={{ paddingVertical: 32, paddingHorizontal: 28, alignItems: 'center', gap: 10 }}>
          <View>
            <MapIcon size={132} />
          </View>
          <Text style={{ color: '#a5733c', fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 3, marginTop: 6 }}>VON {people[hunt.from].toUpperCase()}</Text>
          <Text style={{ color: '#3b2a26', fontFamily: font.handBold, fontSize: 36, textAlign: 'center', lineHeight: 40 }}>{hunt.title}</Text>
          {hunt.intro ? <Text style={{ color: '#6d5644', fontFamily: font.hand, fontSize: 21, textAlign: 'center' }}>{hunt.intro}</Text> : null}
          <Text style={{ color: '#7a5a34', fontFamily: font.sans, fontSize: 13.5, textAlign: 'center', marginTop: 4 }}>{hunt.count} Stationen · Rätsel in der App & Verstecke draußen</Text>
        </Parchment>
        </Animated.View>
        <View style={{ width: W, gap: 8 }}>
          {['Startet erst, wenn ihr bereit seid – allein, zu zweit oder mit Freunden.', 'Ihr könnt jederzeit pausieren und später genau hier weitermachen.', 'Für manche Stationen braucht ihr Standort und Kamera.'].map((t) => (
            <View key={t} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Ionicons name="sparkles-outline" size={15} color={colors.primary} style={{ marginTop: 2 }} />
              <Text style={{ flex: 1, color: colors.muted, fontFamily: font.sans, fontSize: 14 }}>{t}</Text>
            </View>
          ))}
        </View>
        <View style={{ width: W, gap: 10 }}>
          <Button
            title="Schatzsuche beginnen 🧭"
            onPress={() => {
              cue('chime', 'success');
              change(beginHunt(progress));
            }}
          />
          <Button title="Später" variant="ghost" onPress={() => router.back()} />
        </View>
      </ScrollView>
    );
  }

  // pausiert
  if (state === 'pause') {
    return (
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 40, alignItems: 'center' }}>
        {test ? <TestBadge /> : null}
        <TreasurePath count={hunt.count} step={progress.step} width={W} label={`Station ${progress.step + 1} von ${hunt.count}`} />
        <Animated.View entering={FadeIn.duration(500)} style={{ alignItems: 'center', gap: 8, paddingVertical: 20 }}>
          <Medal>
            <Ionicons name="pause" size={34} color={MAP_INK} />
          </Medal>
          <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 24, textAlign: 'center' }}>Pausiert bei Station {progress.step + 1}</Text>
          <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 21, textAlign: 'center' }}>Weiter geht’s, wann ihr wollt – nichts geht verloren.</Text>
        </Animated.View>
        <View style={{ width: W, gap: 10 }}>
          <Button
            title="Weitermachen ▶︎"
            onPress={() => {
              cue('pop', 'success');
              change(resumeHunt(progress));
            }}
          />
          <Button title="Zurück zur App" variant="ghost" onPress={() => router.back()} />
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 40, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
      {test ? <TestBadge /> : null}
      <TreasurePath count={hunt.count} step={progress.step} width={W} label={done ? 'Ihr habt den Schatz erreicht!' : `Station ${progress.step + 1} von ${hunt.count}`} />
      {!done && !solved ? (
        <Pressable
          onPress={() => {
            cue('tick', 'light');
            change(pauseHunt(progress));
          }}
          hitSlop={8}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.6 : 1 })}
        >
          <Ionicons name="pause" size={14} color={colors.text} />
          <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>Pausieren – später weitermachen</Text>
        </Pressable>
      ) : null}
      {progress.step === 0 && hunt.intro && !solved ? (
        <Animated.View entering={FadeIn} style={{ width: W }}>
          <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 21, textAlign: 'center' }}>{hunt.intro}</Text>
        </Animated.View>
      ) : null}

      {solved ? (
        <Solved key={progress.step} station={solved} width={W} last={done} onNext={() => onProgress(ackSolved(progress))} />
      ) : done ? (
        final ? (
          <Finale final={final} width={W} from={people[hunt.from]} progress={progress} />
        ) : (
          <Txt variant="small">Das Finale ließ sich nicht öffnen.</Txt>
        )
      ) : station ? (
        <StationView
          key={progress.step}
          station={station}
          index={progress.step}
          count={hunt.count}
          width={W}
          shown={progress.shown ?? 0}
          onHint={() => onProgress({ ...progress, hints: progress.hints + 1, shown: (progress.shown ?? 0) + 1, at: Date.now() })}
          onAnswer={(input) => {
            const next = tryAnswer(hunt, progress, station.answer, input);
            if (!next) return false;
            onProgress(next);
            return true;
          }}
        />
      ) : (
        <Txt variant="small">Diese Station ließ sich nicht öffnen. Wurde die Schatzsuche geändert?</Txt>
      )}
      <PastStations hunt={hunt} progress={progress} upTo={solved ? progress.step - 1 : progress.step} width={W} />
    </ScrollView>
  );
}

function TestBadge() {
  return (
    <View style={{ backgroundColor: '#f2b33d', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
      <Text style={{ color: '#2a1c1e', fontFamily: font.sansSemi, fontSize: 12 }}>TESTLAUF – wird nicht gespeichert</Text>
    </View>
  );
}

function StationView({ station, index, count, width, shown, onHint, onAnswer }: { station: HuntStation; index: number; count: number; width: number; shown: number; onHint: () => void; onAnswer: (input: string) => boolean }) {
  const { colors } = useTheme();
  const [arrived, setArrived] = useState(false);
  const [now, setNow] = useState(tick);
  const locked = !!station.opensAt && station.opensAt > now;
  useEffect(() => {
    if (!locked) return;
    const t = setInterval(() => setNow(tick()), 1000);
    return () => clearInterval(t);
  }, [locked]);

  if (locked) {
    const left = station.opensAt! - now;
    const h = Math.floor(left / 3600000);
    const m = Math.floor((left % 3600000) / 60000);
    const s = Math.floor((left % 60000) / 1000);
    return (
      <View style={{ width, alignItems: 'center', gap: 10, paddingVertical: 30 }}>
        <Medal>
          <Ionicons name="hourglass-outline" size={34} color={MAP_INK} />
        </Medal>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22, textAlign: 'center' }}>Station {index + 1} öffnet sich bald</Text>
        <Text style={{ color: colors.primary, fontFamily: font.serif, fontSize: 34 }}>{h ? `${h}:` : ''}{String(m).padStart(h ? 2 : 1, '0')}:{String(s).padStart(2, '0')}</Text>
        <Txt variant="small">um {new Date(station.opensAt!).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr</Txt>
      </View>
    );
  }

  // Hinweise mit Text und/oder Foto – in ihrer Reihenfolge
  const hints = [0, 1, 2].map((i) => ({ text: (station.hints[i] ?? '').trim(), photo: station.hintPhotos?.[i] ?? undefined })).filter((h) => h.text || h.photo);
  return (
    <Animated.View entering={FadeInDown.duration(500)} style={{ width, gap: 14 }}>
      <View style={{ backgroundColor: '#fbf6ee', borderRadius: 6, padding: 22, gap: 12, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}>
        <Text style={{ color: '#c25b6a', fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2.4 }}>
          STATION {index + 1} VON {count}
        </Text>
        {station.photo ? (
          <View style={{ alignSelf: 'center', backgroundColor: '#fff', padding: 8, paddingBottom: 22, transform: [{ rotate: '-2deg' }], elevation: 3, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6 }}>
            <Image source={{ uri: photoUri(station.photo) }} style={{ width: width * 0.6, height: width * 0.6 }} contentFit="cover" />
          </View>
        ) : null}
        {station.prompt.trim() ? <Text style={{ color: '#3b2a26', fontFamily: font.hand, fontSize: 25, lineHeight: 31 }}>{station.prompt.trim()}</Text> : null}
        {station.voice ? <VoicePlayer name={station.voice} sec={station.voiceSec} tint="#c25b6a" /> : null}
      </View>

      {station.nav ? (
        <HuntNavigator
          nav={station.nav}
          onArrive={() => {
            cue('chime', 'success');
            setArrived(true);
          }}
        />
      ) : null}

      <AnswerBox station={station} onAnswer={onAnswer} arrived={!station.nav || arrived} />

      {hints.length ? (
        <View style={{ gap: 8 }}>
          {hints.slice(0, shown).map((h, i) => (
            <Animated.View key={i} entering={FadeIn} style={{ gap: 10, backgroundColor: colors.cardAlt, borderRadius: radius.md, padding: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Text style={{ fontSize: 16 }}>💡</Text>
                <Text style={{ flex: 1, color: colors.text, fontFamily: font.sans, fontSize: 14.5 }}>{h.text || `Hinweis ${i + 1}: Schau dir das Foto genau an 👀`}</Text>
              </View>
              {h.photo ? <Image source={{ uri: photoUri(h.photo) }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8 }} contentFit="cover" transition={300} /> : null}
            </Animated.View>
          ))}
          {shown < hints.length ? (
            <Pressable
              onPress={() => {
                const take = () => {
                  cue('tick', 'light');
                  onHint();
                };
                if (Platform.OS === 'web') return take();
                Alert.alert(`Hinweis ${shown + 1} von ${hints.length}`, 'Wirklich einen Hinweis nehmen? 😏', [{ text: 'Nein, ich schaff das', style: 'cancel' }, { text: 'Ja, bitte', onPress: take }]);
              }}
              style={({ pressed }) => ({ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, opacity: pressed ? 0.6 : 1 })}
            >
              <Ionicons name="bulb-outline" size={16} color={colors.muted} />
              <Text style={{ color: colors.muted, fontFamily: font.sansMedium, fontSize: 13.5 }}>Hinweis {shown + 1} von {hints.length}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

function AnswerBox({ station, onAnswer, arrived }: { station: HuntStation; onAnswer: (input: string) => boolean; arrived: boolean }) {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [tries, setTries] = useState(0);
  const [scan, setScan] = useState(false);
  const [cal, setCal] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const shake = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  const check = (input: string) => {
    if (onAnswer(input)) {
      cue('chime', 'success');
      return;
    }
    cue('close', 'medium');
    setMsg(WRONG[tries % WRONG.length]);
    setTries((n) => n + 1);
    shake.set(withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 50 }), withTiming(-6, { duration: 50 }), withSpring(0)));
  };

  // "Lösung erst vor Ort": Antwortfeld erst am Ort – mit Notausgang, falls das GPS spinnt
  if (station.answer !== 'none' && station.nav && station.onSite !== false && !arrived && !unlocked) {
    const skip = () => {
      if (Platform.OS === 'web') return setUnlocked(true);
      Alert.alert('Wirklich schon da?', 'Nur nehmen, wenn das GPS spinnt – sonst ist das geschummelt 😉', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Ich bin da', onPress: () => setUnlocked(true) }]);
    };
    return (
      <View style={{ gap: 8, alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: radius.lg, padding: 16 }}>
        <Medal size={56}>
          <Ionicons name="lock-closed" size={21} color={MAP_INK} />
        </Medal>
        <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15, textAlign: 'center' }}>Die Lösung kannst du erst vor Ort eingeben</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13.5, textAlign: 'center' }}>Überleg schon mal – und folge dem Kompass. Sobald du da bist, geht das Antwortfeld auf.</Text>
        <Pressable onPress={skip} hitSlop={6} style={{ marginTop: 4 }}>
          <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 12.5 }}>GPS spinnt? Ich bin schon da</Text>
        </Pressable>
      </View>
    );
  }

  if (station.answer === 'none') {
    // mit Ort: erst am Versteck – für GPS-Ausfälle gibt es einen Notausgang mit Rückfrage
    const skip = () => {
      if (Platform.OS === 'web') return check('');
      Alert.alert('Wirklich schon da?', 'Nur nehmen, wenn das GPS spinnt – sonst ist das geschummelt 😉', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Ich bin da', onPress: () => check('') }]);
    };
    return (
      <View style={{ gap: 8 }}>
        <Button title={station.nav ? (arrived ? 'Gefunden! ✓' : 'Erst zum Versteck …') : 'Weiter ➜'} icon={station.nav ? 'checkmark-circle-outline' : undefined} disabled={!arrived} onPress={() => check('')} />
        {!arrived ? (
          <Pressable onPress={skip} hitSlop={6} style={{ alignSelf: 'center' }}>
            <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 12.5 }}>GPS spinnt? Trotzdem weiter</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <Animated.View style={[{ gap: 10 }, style]}>
      {station.answer === 'qr' ? (
        <>
          <Button title="QR-Code scannen" icon="scan-outline" onPress={() => void ensurePermission('kamera').then((ok) => ok && setScan(true))} />
          <Txt variant="small" style={{ textAlign: 'center' }}>…oder den Code darunter abtippen:</Txt>
        </>
      ) : null}
      {station.answer === 'date' ? (
        <Button title={text ? new Date(`${text}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Datum wählen'} icon="calendar-outline" variant="secondary" onPress={() => setCal(true)} />
      ) : (
        <TextInput
          value={text}
          onChangeText={(t) => {
            setText(t);
            setMsg('');
          }}
          placeholder={station.answer === 'number' ? 'Zahl / Code' : station.answer === 'qr' ? 'Code' : 'Deine Antwort'}
          placeholderTextColor={colors.faint}
          keyboardType={station.answer === 'number' ? 'number-pad' : 'default'}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => text.trim() && check(text)}
          style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 14, color: colors.text, fontFamily: font.sansMedium, fontSize: 18, textAlign: 'center', letterSpacing: station.answer === 'number' ? 4 : 0 }}
        />
      )}
      {station.answer !== 'date' ? <Button title="Prüfen" variant={station.answer === 'qr' ? 'secondary' : 'primary'} disabled={!text.trim()} onPress={() => check(text)} /> : null}
      {msg ? <Text style={{ color: colors.danger, fontFamily: font.handBold, fontSize: 22, textAlign: 'center' }}>{msg}</Text> : null}
      <CalendarModal
        visible={cal}
        value={text || '2024-01-01'}
        onClose={() => setCal(false)}
        onPick={(v) => {
          setCal(false);
          setText(v);
          check(v);
        }}
      />
      {scan ? (
        <Scanner
          onClose={() => setScan(false)}
          onCode={(c) => {
            setScan(false);
            check(c);
          }}
        />
      ) : null}
    </Animated.View>
  );
}

function Scanner({ onCode, onClose }: { onCode: (c: string) => void; onClose: () => void }) {
  const [perm, requestPerm] = useCameraPermissions();
  const insets = useSafeAreaInsets();
  const done = useRef(false);
  useEffect(() => {
    if (perm && !perm.granted && perm.canAskAgain) void requestPerm();
  }, [perm, requestPerm]);
  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {perm?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={(r) => {
              if (done.current || !r.data.includes('2512hunt:')) return;
              done.current = true;
              onCode(r.data);
            }}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
            <Text style={{ color: '#fff', fontFamily: font.sans, textAlign: 'center' }}>Für den QR-Code braucht die App die Kamera.</Text>
          </View>
        )}
        <View style={{ position: 'absolute', left: 40, right: 40, top: '28%', aspectRatio: 1, borderWidth: 3, borderColor: '#f2b33d', borderRadius: 24 }} />
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 30, alignItems: 'center', gap: 12 }}>
          <Text style={{ color: '#fff', fontFamily: font.handBold, fontSize: 26 }}>Den Schatz-Code scannen 🗝️</Text>
          <Button title="Abbrechen" variant="secondary" onPress={onClose} style={{ backgroundColor: 'rgba(255,255,255,0.9)' }} />
        </View>
      </View>
    </Modal>
  );
}

function Solved({ station, width, last, onNext }: { station: HuntStation; width: number; last: boolean; onNext: () => void }) {
  const { colors } = useTheme();
  const [burst, setBurst] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setBurst(true), 150);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ width, alignItems: 'center', gap: 14, paddingVertical: 20 }}>
      <View style={{ height: 0, alignItems: 'center' }}>
        <HeartBurst fire={burst} color={colors.primary} />
      </View>
      <Animated.View entering={ZoomIn.springify().damping(9)} style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] }}>
        <Ionicons name="checkmark" size={64} color="#fff" />
      </Animated.View>
      <Animated.Text entering={FadeInDown.delay(250)} style={{ color: colors.text, fontFamily: font.handBold, fontSize: 40 }}>
        Richtig!
      </Animated.Text>
      {station.found?.trim() || station.foundPhoto ? (
        <Animated.View entering={FadeInDown.delay(450)} style={{ backgroundColor: '#fbf6ee', borderRadius: 6, padding: 18, alignSelf: 'stretch', gap: 12 }}>
          {station.found?.trim() ? <Text style={{ color: '#3b2a26', fontFamily: font.hand, fontSize: 23, lineHeight: 29, textAlign: 'center' }}>{station.found.trim()}</Text> : null}
          {station.foundPhoto ? (
            <View style={{ alignSelf: 'center', backgroundColor: '#fff', padding: 8, paddingBottom: 22, transform: [{ rotate: '1.5deg' }], elevation: 3, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6 }}>
              <Image source={{ uri: photoUri(station.foundPhoto) }} style={{ width: width * 0.68, height: width * 0.68 }} contentFit="cover" transition={300} />
            </View>
          ) : null}
        </Animated.View>
      ) : null}
      <Animated.View entering={FadeIn.delay(700)} style={{ alignSelf: 'stretch' }}>
        <Button title={last ? 'Zum Schatz 🎁' : 'Zur nächsten Station ➜'} onPress={onNext} />
      </Animated.View>
    </View>
  );
}

/** schon gelöste Stationen zum Nachlesen – z. B. wohin der letzte Text geführt hat */
function PastStations({ hunt, progress, upTo, width }: { hunt: Hunt; progress: HuntProgress; upTo: number; width: number }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState<number | null>(null);
  const list = useMemo(
    () =>
      Array.from({ length: Math.max(0, upTo) }, (_, i) => ({ i, s: readPast(hunt, progress, i) }))
        .filter((x): x is { i: number; s: HuntStation } => !!x.s)
        .reverse(),
    [hunt, progress, upTo],
  );
  if (!list.length) return null;
  return (
    <View style={{ width, gap: 8, marginTop: 6 }}>
      <Txt variant="label">Schon gelöst</Txt>
      {list.map(({ i, s }) => {
        const isOpen = open === i;
        const photos = [s.photo, s.foundPhoto].filter((x): x is string => !!x);
        return (
          <View key={i} style={{ backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden' }}>
            <Pressable onPress={() => setOpen(isOpen ? null : i)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, opacity: pressed ? 0.7 : 1 })}>
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 14 }}>Station {i + 1}</Text>
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.faint} />
            </Pressable>
            {isOpen ? (
              <Animated.View entering={FadeIn.duration(250)} style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
                {s.prompt.trim() ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 14, lineHeight: 20 }}>{s.prompt.trim()}</Text> : null}
                {s.found?.trim() ? <Text style={{ color: colors.text, fontFamily: font.hand, fontSize: 22, lineHeight: 27 }}>{s.found.trim()}</Text> : null}
                {photos.map((p) => (
                  <Image key={p} source={{ uri: photoUri(p) }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8 }} contentFit="cover" />
                ))}
              </Animated.View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function Finale({ final, width, from, progress }: { final: NonNullable<ReturnType<typeof readFinal>>; width: number; from: string; progress: HuntProgress }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const mins = huntMinutes(progress);

  if (!open) {
    return (
      <Pressable
        onPress={() => {
          setOpen(true);
          cue('heart', 'success');
        }}
        style={{ width, alignItems: 'center', gap: 12, paddingVertical: 30 }}
      >
        <Text style={{ color: colors.primary, fontFamily: font.sansSemi, fontSize: 12, letterSpacing: 3 }}>GESCHAFFT</Text>
        <TreasureChest open={false} />
        <Text style={{ color: colors.text, fontFamily: font.handBold, fontSize: 32 }}>Der Schatz!</Text>
        <Txt variant="small">antippen zum Öffnen</Txt>
      </Pressable>
    );
  }
  return (
    <View style={{ width, alignItems: 'center', gap: 16 }}>
      <View style={{ height: 0, alignItems: 'center', zIndex: 3 }}>
        <HeartBurst fire color="#f2b33d" />
      </View>
      <View style={{ marginTop: 34, marginBottom: -4 }}>
        <TreasureChest open size={170} />
      </View>
      <LetterPaper heading="Dein Schatz 🎁" text={final.text || ' '} photo={final.photo} voice={final.voice} voiceSec={final.voiceSec} sign={from} width={width} accent="#b8863b" />
      {final.nav ? <HuntNavigator nav={final.nav} /> : null}
      <Animated.View entering={FadeIn.delay(600)} style={{ flexDirection: 'row', gap: 18 }}>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>✓ {progress.solvedAt.length} Stationen</Text>
        {mins ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>⏱ {mins < 120 ? `${mins} Min.` : `${Math.round(mins / 60)} Std.`}</Text> : null}
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>💡 {progress.hints} Hinweise</Text>
      </Animated.View>
    </View>
  );
}

