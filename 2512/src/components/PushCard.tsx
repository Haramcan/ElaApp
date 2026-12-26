import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { useCloud } from '../lib/cloudSync';
import { activeSub } from '../lib/push';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';

/** Startseite: Sofort-Mitteilungen sind auf diesem Handy noch nicht (oder nicht mehr) eingerichtet */
export function PushCard() {
  const { data, updateSettings } = useStore();
  const { colors } = useTheme();
  const { config } = useCloud();
  const me = data.settings.me;
  if (!config || !me || activeSub(data, me)) return null;
  const broken = data.push?.[me];
  // weggetippt – aber nach einem Ausfall noch einmal zeigen
  if ((data.settings.pushSeen ?? 0) > (broken ? broken.at : 0)) return null;
  return (
    <Pressable onPress={() => router.push('/push')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      <Ionicons name="notifications-outline" size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }}>{broken ? 'Mitteilungen neu verbinden' : 'Herzen und Briefe sofort bekommen'}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>Auch wenn 2512 zu ist. Dauert eine Minute.</Text>
      </View>
      <Pressable onPress={() => updateSettings({ pushSeen: Date.now() })} hitSlop={12} accessibilityLabel="Nicht mehr anzeigen">
        <Ionicons name="close" size={18} color={colors.faint} />
      </Pressable>
    </Pressable>
  );
}
