import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { loadDraft } from '../lib/hunt';
import { findLost } from '../lib/lost';
import { afterIntro } from '../lib/perf';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';

/** auf dem Handy, das die Schatzsuche gebaut hat: es liegen noch Fotos herum, die in keiner Erinnerung sind */
export function LostCard() {
  const { data, updateSettings } = useStore();
  const { colors } = useTheme();
  const [count, setCount] = useState(0);
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);
  const seen = data.settings.lostSeen;
  useEffect(() => {
    if (seen) return;
    // einmal in Ruhe nachsehen, wenn die App schon eine Weile offen ist
    return afterIntro(() => {
      const d = latest.current;
      const built = !!loadDraft() || (d.hunts ?? []).some((h) => h.from === d.settings.me);
      if (!built) return;
      const lost = findLost(d);
      setCount(lost.photos.length + lost.memories.length);
    }, 2500);
  }, [seen]);
  if (seen || !count) return null;
  return (
    <Pressable onPress={() => router.push('/lost')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      <Ionicons name="images-outline" size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }}>{count === 1 ? '1 verlorenes Foto gefunden' : `${count} verlorene Fotos gefunden`}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>Ansehen und als Erinnerung sichern</Text>
      </View>
      <Pressable onPress={() => updateSettings({ lostSeen: Date.now() })} hitSlop={12} accessibilityLabel="Nicht mehr anzeigen">
        <Ionicons name="close" size={18} color={colors.faint} />
      </Pressable>
    </Pressable>
  );
}
