import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cue } from '../lib/feedback';
import { huntState, progressOf } from '../lib/hunt';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { AppData, Hunt } from '../lib/types';

const nowMs = () => Date.now();
const shown = new Set<string>();

/** Schatzsuchen für dieses Handy, die gerade laufen (gestartet, nicht fertig) */
export function activeHunts(data: AppData, now: number): Hunt[] {
  const me = data.settings.me;
  return (data.hunts ?? []).filter((h) => (!me || h.to === me) && h.from !== me && h.startsAt <= now && !progressOf(h).finishedAt);
}

/** tickt jede 20 s, damit der Start genau zur Uhrzeit auftaucht */
function useNow(active: boolean) {
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(nowMs()), 20000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** Popup "Eine Schatzsuche wartet auf dich" – zur Startzeit, einmal pro App-Start */
export function HuntHost() {
  const { data, updateSettings } = useStore();
  const people = usePeople();
  const insets = useSafeAreaInsets();
  const me = data.settings.me;
  const pending = (data.hunts ?? []).some((h) => h.to === me && h.from !== me);
  const now = useNow(pending);
  // einmal ankündigen – danach erinnert nur noch die Karte auf der Startseite
  const announced = data.settings.huntsAnnounced ?? [];
  const fresh = me ? activeHunts(data, now).filter((h) => !progressOf(h).startedAt && !shown.has(h.id) && !announced.includes(`${h.id}:${h.version}`)) : [];
  const welcomeDue = !!data.welcome?.text.trim() && !data.welcome.seenAt && me !== data.welcome.from;
  const h = !welcomeDue ? fresh[0] : undefined;
  const [open, setOpen] = useState<Hunt | null>(null);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (!h) return;
    const t = setTimeout(() => {
      shown.add(h.id);
      updateSettings({ huntsAnnounced: [...(data.settings.huntsAnnounced ?? []), `${h.id}:${h.version}`].slice(-20) });
      setOpen(h);
      cue('chime', 'success');
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h]);
  useEffect(() => {
    spin.set(withRepeat(withSequence(withTiming(1, { duration: 1200 }), withTiming(-1, { duration: 1200 })), -1, true));
  }, [spin]);
  const wobble = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get() * 6}deg` }] }));

  if (!open) return null;
  const go = () => {
    setOpen(null);
    router.push({ pathname: '/hunt/[id]', params: { id: open.id } });
  };
  return (
    <Animated.View entering={FadeIn.duration(400)} exiting={FadeOut.duration(300)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,12,14,0.6)', justifyContent: 'center', padding: 22 }]}>
      <Animated.View entering={ZoomIn.springify().damping(12)} style={{ borderRadius: 26, overflow: 'hidden', marginBottom: insets.bottom }}>
        <LinearGradient colors={['#f8ecd6', '#efdcb8']} style={{ padding: 26, alignItems: 'center', gap: 10 }}>
          <Animated.Text style={[{ fontSize: 72 }, wobble]}>🗺️</Animated.Text>
          <Text style={{ color: '#a5733c', fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 3 }}>VON {people[open.from].toUpperCase()}</Text>
          <Text style={{ color: '#3b2a26', fontFamily: font.handBold, fontSize: 38, textAlign: 'center', lineHeight: 40 }}>Eine Schatzsuche wartet auf dich!</Text>
          <Text style={{ color: '#6d5644', fontFamily: font.sans, fontSize: 14, textAlign: 'center' }}>Starte sie, wann du bereit bist – allein oder zusammen. Pausieren geht jederzeit.</Text>
          <Text style={{ color: '#6d5644', fontFamily: font.serifItalic, fontSize: 17, textAlign: 'center' }}>„{open.title}“ · {open.count} Stationen</Text>
          <Pressable onPress={go} style={({ pressed }) => ({ marginTop: 12, alignSelf: 'stretch', backgroundColor: '#3b2a26', borderRadius: 999, paddingVertical: 16, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}>
            <Text style={{ color: '#f8ecd6', fontFamily: font.sansSemi, fontSize: 16 }}>Ansehen 🧭</Text>
          </Pressable>
          <Pressable onPress={() => setOpen(null)} hitSlop={8}>
            <Text style={{ color: '#8a6d45', fontFamily: font.sans, fontSize: 13.5 }}>Später – sie wartet auf der Startseite</Text>
          </Pressable>
        </LinearGradient>
      </Animated.View>
    </Animated.View>
  );
}

/** Karte auf der Startseite: weitersuchen – oder (beim Ersteller) live sehen, wie weit es ist */
export function HuntCard() {
  const { data } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const me = data.settings.me;
  const now = useNow((data.hunts ?? []).length > 0);
  const mine = (data.hunts ?? []).find((h) => me && h.from === me && (!progressOf(h).finishedAt || now - (progressOf(h).finishedAt ?? 0) < 3 * 86400000));
  const play = activeHunts(data, now)[0];
  const h = play ?? mine;
  if (!h) return null;
  const p = progressOf(h);
  const builder = h === mine && !play;
  const st = huntState(p);
  const title = builder
    ? st === 'fertig'
      ? `${people[h.to]} hat den Schatz gefunden! 🎉`
      : h.startsAt > now
        ? `Sichtbar ab ${new Date(h.startsAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}, ${new Date(h.startsAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`
        : st === 'neu'
          ? `Wartet darauf, dass ${people[h.to]} startet`
          : st === 'pause'
            ? `Pausiert bei Station ${p.step + 1} von ${h.count}`
            : `${people[h.to]} ist bei Station ${p.step + 1} von ${h.count}`
    : st === 'neu'
      ? `${h.count} Stationen warten – starte, wann du willst`
      : st === 'pause'
        ? `Pausiert bei Station ${p.step + 1} – weitermachen`
        : `Station ${p.step + 1} von ${h.count} – weitersuchen`;
  return (
    <Pressable onPress={() => router.push(builder ? '/hunt/edit' : { pathname: '/hunt/[id]', params: { id: h.id } })} style={({ pressed }) => ({ borderRadius: radius.xl, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      <LinearGradient colors={['#f8ecd6', '#ead2a6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Text style={{ fontSize: 38 }}>🗺️</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#a5733c', fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2 }}>{builder ? 'DEINE SCHATZSUCHE' : 'SCHATZSUCHE'}</Text>
          <Text style={{ color: '#3b2a26', fontFamily: font.serif, fontSize: 19 }} numberOfLines={2}>
            {title}
          </Text>
          <View style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>
            {Array.from({ length: h.count }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < p.step ? colors.primary : 'rgba(59,42,38,0.15)' }} />
            ))}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#a5733c" />
      </LinearGradient>
    </Pressable>
  );
}
