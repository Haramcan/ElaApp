import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { daysBetween, formatShort } from '../lib/date';
import { cue } from '../lib/feedback';
import { showEgg } from './EggOverlay';
import { useLoops } from '../lib/perf';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { Person, Reunion } from '../lib/types';

/** das nächste Wiedersehen, falls es noch kommt */
export function upcomingReunion(r: Reunion | undefined, today: string): Reunion | undefined {
  return r?.date && r.date >= today ? r : undefined;
}

const startOfToday = () => new Date(new Date().setHours(0, 0, 0, 0)).getTime();

/**
 * Fernbeziehungs-Karte: Countdown bis zum nächsten Wiedersehen + "Ich denk an dich"-Herz.
 */
export function TogetherCard({ today }: { today: string }) {
  const { data, addThought, updateSettings, findEgg } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const me = data.settings.me;
  const r = upcomingReunion(data.reunion, today);
  const days = r ? daysBetween(today, r.date) : 0;
  const [sent, setSent] = useState(0);

  // wie oft habt ihr heute aneinander gedacht?
  const [dayStart] = useState(startOfToday);
  const todayCount = (data.thoughts ?? []).filter((t) => t.at >= dayStart).length;
  const fromPartner = me ? (data.thoughts ?? []).filter((t) => t.from !== me && t.at >= dayStart).length : 0;

  const think = (who: Person) => {
    addThought(who);
    cue('heart', 'success');
    setSent((n) => n + 1);
    // Easter Egg: das 100. Herz
    const total = (data.settings.heartsSent ?? 0) + 1;
    updateSettings({ heartsSent: total, me: who });
    if (total === 100 && findEgg(who, 'heart100')) setTimeout(() => showEgg({ kicker: '100 HERZEN 💯', title: 'Hundert Mal an dich gedacht', message: 'Und das sind nur die, die die App gezählt hat 💞', effect: 'herzen' }), 600);
  };
  const tapHeart = () => {
    if (me) return think(me);
    const ask = (p: Person) => {
      updateSettings({ me: p });
      think(p);
    };
    if (Platform.OS === 'web') return ask('a');
    Alert.alert('Wer bist du?', 'Damit das Herz beim richtigen Handy ankommt.', [
      { text: people.a, onPress: () => ask('a') },
      { text: people.b, onPress: () => ask('b') },
      { text: 'Abbrechen', style: 'cancel' },
    ]);
  };

  const headline = !r ? null : days === 0 ? 'Heute' : days === 1 ? 'Morgen' : String(days);
  const hand = !r ? null : days === 0 ? 'seht ihr euch! 💞' : days === 1 ? 'seht ihr euch wieder 🥹' : `Tage – noch ${days}× schlafen`;

  return (
    <View style={{ borderRadius: radius.xl, overflow: 'hidden' }}>
      <LinearGradient colors={[colors.cardAlt, colors.card]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable onPress={() => router.push('/reunion')} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="people-outline" size={13} color={colors.primary} />
            <Text style={{ color: colors.primary, fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2 }}>WIEDERSEHEN</Text>
          </View>
          {r ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: days > 1 ? 44 : 34, lineHeight: days > 1 ? 50 : 40 }}>{headline}</Text>
                <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 21 }}>{hand}</Text>
              </View>
              <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5, lineHeight: 18 }} numberOfLines={2}>
                {[formatShort(r.date), r.time ? `${r.time} Uhr` : null, r.place].filter(Boolean).join(' · ')}
              </Text>
            </>
          ) : (
            <>
              <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 21, marginTop: 6 }}>Wann seht ihr euch wieder?</Text>
              <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 19 }}>tippen & Datum eintragen</Text>
            </>
          )}
        </Pressable>
        <ThinkHeart onPress={tapHeart} sent={sent} />
      </LinearGradient>
      {todayCount ? (
        <View style={{ backgroundColor: colors.card, paddingHorizontal: 18, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 12 }}>💭</Text>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5, flex: 1 }}>
            Heute {todayCount}× aneinander gedacht{fromPartner && me ? ` · ${fromPartner}× von ${people[me === 'a' ? 'b' : 'a']}` : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** pulsierendes Herz; beim Tippen fliegen kleine Herzen los */
function ThinkHeart({ onPress, sent }: { onPress: () => void; sent: number }) {
  const { colors } = useTheme();
  const beat = useSharedValue(0);
  const pop = useSharedValue(1);
  const loops = useLoops();
  useEffect(() => {
    if (!loops) return beat.set(withTiming(0, { duration: 200 }));
    beat.set(withRepeat(withSequence(withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 260 }), withTiming(0.6, { duration: 200 }), withTiming(0, { duration: 300 }), withTiming(0, { duration: 1600 })), -1));
  }, [beat, loops]);
  useEffect(() => {
    if (!sent) return;
    pop.set(withSequence(withTiming(1.35, { duration: 120 }), withSpring(1, { damping: 6, stiffness: 220 })));
  }, [sent, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: (1 + beat.get() * 0.06) * pop.get() }] }));
  return (
    <View style={{ alignItems: 'center', width: 84 }}>
      <View style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
        {sent ? <Flyers key={sent} color={colors.primary} /> : null}
        <Pressable onPress={onPress} hitSlop={10} accessibilityLabel="Ich denk an dich">
          <Animated.View style={[{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: colors.primary, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }, style]}>
            <Ionicons name="heart" size={28} color="#fff" />
          </Animated.View>
        </Pressable>
      </View>
      {sent ? (
        <Animated.Text key={`t${sent}`} entering={FadeIn.duration(200)} exiting={FadeOut} style={{ color: colors.primary, fontFamily: font.hand, fontSize: 17, marginTop: 4, textAlign: 'center' }}>
          gesendet 💭
        </Animated.Text>
      ) : (
        <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 17, marginTop: 4, textAlign: 'center', lineHeight: 17 }}>ich denk{'\n'}an dich</Text>
      )}
    </View>
  );
}

const FLY = [
  { x: -26, d: 0, s: 0.8 },
  { x: 4, d: 70, s: 1 },
  { x: 28, d: 140, s: 0.7 },
  { x: -10, d: 220, s: 0.6 },
  { x: 16, d: 300, s: 0.85 },
];
function Flyers({ color }: { color: string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
      {FLY.map((f, i) => (
        <Fly key={i} {...f} color={color} />
      ))}
    </View>
  );
}
function Fly({ x, d, s, color }: { x: number; d: number; s: number; color: string }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(d, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })));
  }, [t, d]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - t.get(), transform: [{ translateX: x * t.get() }, { translateY: -70 * t.get() }, { scale: s * (0.6 + 0.6 * t.get()) }] }));
  return (
    <Animated.View style={[{ position: 'absolute' }, style]}>
      <Ionicons name="heart" size={16} color={color} />
    </Animated.View>
  );
}

