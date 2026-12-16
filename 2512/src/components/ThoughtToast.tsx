import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, FadeOutUp, SlideInUp, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cue } from '../lib/feedback';
import { usePeople, useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';

const DAY = 24 * 60 * 60 * 1000;

/** "💭 Ela denkt an dich" – kurz oben eingeblendet, wenn ein Herz vom anderen Handy angekommen ist */
export function ThoughtToast() {
  const { data, updateSettings } = useStore();
  const people = usePeople();
  const me = data.settings.me;
  const seen = data.settings.thoughtSeen ?? 0;
  const [shown, setShown] = useState<{ name: string; n: number; key: number } | null>(null);

  const fresh = me ? (data.thoughts ?? []).filter((t) => t.from !== me && t.at > seen) : [];
  const newest = fresh.reduce((m, t) => Math.max(m, t.at), 0);

  // eigener Timer, der nicht abgebrochen wird, wenn das Herz gleich als gesehen markiert wird
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!me || !newest) return;
    // nur Herzen der letzten 24 Stunden feiern – ältere einfach als gesehen markieren
    const recent = fresh.filter((t) => t.at > Date.now() - DAY).length;
    updateSettings({ thoughtSeen: newest });
    if (!recent) return;
    const name = people[me === 'a' ? 'b' : 'a'];
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setShown({ name, n: recent, key: newest });
      cue('heart', 'success');
    }, 600);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newest, me]);

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), 5000);
    return () => clearTimeout(t);
  }, [shown]);

  if (!shown) return null;
  return <Toast key={shown.key} name={shown.name} n={shown.n} onClose={() => setShown(null)} />;
}

function Toast({ name, n, onClose }: { name: string; n: number; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View entering={SlideInUp.springify().damping(15)} exiting={FadeOutUp.duration(300)} style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, alignItems: 'center' }}>
      <Pressable onPress={onClose} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 999, paddingVertical: 12, paddingLeft: 12, paddingRight: 20, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}>
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="heart" size={19} color="#fff" />
          {[0, 1, 2].map((i) => (
            <Rising key={i} i={i} color={colors.primary} />
          ))}
        </View>
        <View>
          <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 14.5 }}>{name} denkt an dich 💭</Text>
          {n > 1 ? <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 17 }}>{n}× an dich gedacht</Text> : <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 17 }}>gerade eben</Text>}
        </View>
      </Pressable>
    </Animated.View>
  );
}

function Rising({ i, color }: { i: number; color: string }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(300 + i * 220, withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) })));
  }, [t, i]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - t.get(), transform: [{ translateY: -36 * t.get() }, { translateX: (i - 1) * 12 * t.get() }, { scale: 0.5 + 0.4 * t.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute' }, style]}>
      <Ionicons name="heart" size={12} color={color} />
    </Animated.View>
  );
}
