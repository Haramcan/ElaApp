import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cue } from '../lib/feedback';
import { GIFT } from '../lib/gift';
import { offerNotifications } from '../lib/permissions';
import { inPopupSlot, usePopupSlot } from '../lib/popups';
import { DEFAULT_NOTIFY } from '../lib/types';
import { File } from 'expo-file-system';

import { mediaDir, WEB } from '../lib/storage';
import { usePeople, useStore } from '../lib/store';
import { font } from '../lib/theme';
import type { Welcome } from '../lib/types';
import { CapsuleArt } from './CapsuleArt';
import { Sparkles } from './GiftBox';
import { HeartBurst } from './Motion';
import { INK, LetterPaper, PAPER } from './LetterPaper';

// ---------- "Vorschau" aus dem Editor

type Listener = (w: Welcome) => void;
let previewListener: Listener | null = null;
/** zeigt den Brief einmal zur Ansicht – ohne ihn als gelesen zu markieren */
export function previewWelcome(w: Welcome) {
  previewListener?.(w);
}

/** Foto & Sprachnachricht schon auf dem Handy? (kommen beim ersten Abgleich kurz nach dem Text) */
function mediaReady(w: Welcome): boolean {
  if (WEB) return true;
  try {
    if (w.photo && !new File(mediaDir('photos'), w.photo).exists) return false;
    if (w.voice && !new File(mediaDir('audio'), w.voice).exists) return false;
  } catch {
    return true;
  }
  return true;
}

const WINE = ['#2a1218', '#4a1d2a', '#6b2a3a'] as const;

/** zeigt den Willkommensbrief, wenn er für dieses Handy ist und noch nicht geöffnet wurde */
export function WelcomeHost() {
  const { data, markWelcomeSeen, setWelcome, updateSettings } = useStore();
  const people = usePeople();
  const [preview, setPreview] = useState<Welcome | null>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    previewListener = setPreview;
    return () => {
      previewListener = null;
    };
  }, []);

  const w = data.welcome;
  const me = data.settings.me;

  // mit dem Update geliefert: einmal einsetzen, nie einen eigenen oder später gelöschten Brief ersetzen
  const deliver = Platform.OS === 'ios' && !!GIFT.text && !w?.text.trim() && (w?.updatedAt ?? 0) < GIFT.at;
  useEffect(() => {
    if (!deliver) return;
    const from = me ?? (/^can\b/i.test(people.b) ? 'b' : 'a');
    if (!me) updateSettings({ me: from });
    setWelcome({ from, to: from === 'a' ? 'b' : 'a', text: decodeURIComponent(GIFT.text) });
  }, [deliver, me, people.b, setWelcome, updateSettings]);
  const due = !!w && !!w.text.trim() && !w.seenAt && me !== w.from && !dismissed;
  const turn = usePopupSlot('welcome', due);
  // kurz auf Foto/Sprachnachricht warten – höchstens 30 s, dann geht der Brief trotzdem auf
  const [waited, setWaited] = useState(0);
  const ready = !due || !w || waited >= 30 || mediaReady(w);
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setWaited((n) => n + 1), 1000);
    return () => clearTimeout(t);
  }, [ready, waited]);
  const show = preview ?? (due && ready && turn ? w : null);
  if (!show) return null;
  return (
    <Ceremony
      key={preview ? 'preview' : 'real'}
      w={show}
      askWho={!preview && !me}
      onIsMe={() => updateSettings({ me: show.to })}
      onNotMe={() => setDismissed(true)}
      onDone={() => {
        if (preview) {
          setPreview(null);
          return;
        }
        markWelcomeSeen();
        // danach einmal anbieten, Benachrichtigungen einzuschalten
        void inPopupSlot('notify', () => offerNotifications(!!data.settings.notify?.enabled, people[show.from], () => updateSettings({ notify: { ...DEFAULT_NOTIFY, ...data.settings.notify, enabled: true } })));
      }}
    />
  );
}

type Phase = 'ask' | 'sealed' | 'opening' | 'letter' | 'leaving';

function Ceremony({ w, askWho, onIsMe, onNotMe, onDone }: { w: Welcome; askWho: boolean; onIsMe: () => void; onNotMe: () => void; onDone: () => void }) {
  const people = usePeople();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [phase, setPhase] = useState<Phase>(askWho ? 'ask' : 'sealed');
  const toName = people[w.to];
  const fromName = people[w.from];

  // weiches Atmen des Umschlags, solange er zu ist
  const breathe = useSharedValue(0);
  useEffect(() => {
    breathe.set(withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) })), -1));
  }, [breathe]);
  const breatheStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * breathe.get() }, { scale: 1 + 0.02 * breathe.get() }] }));

  const open = () => {
    if (phase !== 'sealed') return;
    setPhase('opening');
    cue('page', 'medium');
    setTimeout(() => cue('heart', 'success'), 750);
  };

  const leave = () => {
    cue('chime', 'success');
    setPhase('leaving');
    setTimeout(onDone, 900);
  };

  return (
    <Animated.View entering={FadeIn.duration(500)} exiting={FadeOut.duration(400)} style={StyleSheet.absoluteFill}>
      <LinearGradient colors={WINE} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      <Glow width={width} height={height} />

      {phase === 'ask' ? (
        <View style={styles.center}>
          <Animated.Text entering={FadeInDown.duration(700)} style={styles.kicker}>
            EIN BRIEF IST ANGEKOMMEN
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(250).duration(700)} style={styles.big}>
            Für {toName} 💌
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(500).duration(700)} style={styles.sub}>
            Bist du {toName}?
          </Animated.Text>
          <Animated.View entering={FadeInDown.delay(800).duration(700)} style={{ gap: 10, marginTop: 18, alignSelf: 'stretch' }}>
            <Btn label="Ja, das bin ich" primary onPress={() => { onIsMe(); setPhase('sealed'); cue('pop', 'light'); }} />
            <Btn label={`Nein, ich bin ${fromName}`} onPress={onNotMe} />
          </Animated.View>
        </View>
      ) : null}

      {phase === 'sealed' || phase === 'opening' ? (
        <Pressable onPress={open} style={styles.center}>
          <Animated.Text entering={FadeInDown.duration(800)} style={styles.kicker}>
            25 · 12
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(200).duration(800)} style={[styles.hand, { fontSize: 44 }]}>
            Für {toName}
          </Animated.Text>
          <Animated.View entering={FadeInDown.delay(450).duration(900)} style={[{ marginVertical: 26, alignItems: 'center', justifyContent: 'center' }, phase === 'sealed' ? breatheStyle : null]}>
            <CapsuleArt look="brief" size={Math.min(220, width * 0.55)} mode={phase === 'opening' ? 'opening' : 'ready'} onOpened={() => setPhase('letter')} />
            {phase === 'sealed' ? (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Sparkles size={Math.min(280, width * 0.7)} />
                </View>
              </View>
            ) : null}
          </Animated.View>
          <Animated.Text entering={FadeIn.delay(1100).duration(800)} style={[styles.sub, { opacity: phase === 'opening' ? 0 : 1 }]}>
            von {fromName} · antippen zum Öffnen
          </Animated.Text>
        </Pressable>
      ) : null}

      {phase === 'letter' || phase === 'leaving' ? <Letter w={w} fromName={fromName} toName={toName} leaving={phase === 'leaving'} onClose={leave} bottom={insets.bottom} top={insets.top} /> : null}
    </Animated.View>
  );
}

/** ein paar warme Lichtpunkte im Hintergrund */
function Glow({ width, height }: { width: number; height: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [t]);
  const a = useAnimatedStyle(() => ({ opacity: 0.35 + 0.25 * t.get(), transform: [{ translateX: -20 + 40 * t.get() }] }));
  const b = useAnimatedStyle(() => ({ opacity: 0.5 - 0.25 * t.get(), transform: [{ translateY: 30 - 60 * t.get() }] }));
  const r = Math.max(width, height);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[{ position: 'absolute', left: -r * 0.25, top: height * 0.08, width: r * 0.7, height: r * 0.7, borderRadius: r, backgroundColor: 'rgba(255,170,140,0.16)' }, a]} />
      <Animated.View style={[{ position: 'absolute', right: -r * 0.3, bottom: -r * 0.1, width: r * 0.8, height: r * 0.8, borderRadius: r, backgroundColor: 'rgba(230,110,150,0.14)' }, b]} />
    </View>
  );
}

function Letter({ w, fromName, toName, leaving, onClose, top, bottom }: { w: Welcome; fromName: string; toName: string; leaving: boolean; onClose: () => void; top: number; bottom: number }) {
  const { width } = useWindowDimensions();
  const [done, setDone] = useState(false);
  const W = Math.min(width - 36, 460);
  return (
    <ScrollView contentContainerStyle={{ paddingTop: top + 30, paddingBottom: bottom + 40, alignItems: 'center', paddingHorizontal: 18 }} showsVerticalScrollIndicator={false}>
      <LetterPaper heading={`Für ${toName}`} text={w.text} photo={w.photo} voice={w.voice} voiceSec={w.voiceSec} sign={fromName} width={W} onDone={() => setDone(true)} />
      {done ? (
        <Animated.View entering={FadeInDown.delay(500).duration(700)} style={{ width: W, marginTop: 26 }}>
          <View style={{ alignItems: 'center', height: 0 }}>
            <HeartBurst fire={leaving} color="#ffb3c2" />
          </View>
          <Btn label="Zu unseren Erinnerungen ✨" primary onPress={onClose} />
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}

function Btn({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: primary ? PAPER : 'transparent', borderWidth: primary ? 0 : 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: 999, paddingVertical: 15, alignItems: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}
    >
      <Text style={{ color: primary ? INK : '#fff', fontFamily: font.sansSemi, fontSize: 15.5 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  kicker: { color: 'rgba(255,220,210,0.8)', fontFamily: font.sansSemi, fontSize: 11.5, letterSpacing: 3.2, marginBottom: 6 },
  big: { color: '#fff', fontFamily: font.serif, fontSize: 34, textAlign: 'center' },
  hand: { color: '#ffe9e2', fontFamily: font.handBold, textAlign: 'center' },
  sub: { color: 'rgba(255,235,230,0.78)', fontFamily: font.sans, fontSize: 14.5, textAlign: 'center', marginTop: 6 },
});
