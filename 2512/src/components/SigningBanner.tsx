import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { daysUntilExpiry, signingExpiry } from '../lib/signing';
import { font, radius, useTheme } from '../lib/theme';

/** iPhone: Hinweis auf der Startseite, wenn Apples 7-Tage-Signatur bald abläuft */
export function SigningBanner() {
  const { colors } = useTheme();
  const days = daysUntilExpiry();
  const exp = signingExpiry();
  if (days == null || !exp || days > 2) return null;
  const when = days <= 0 ? `heute um ${exp.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : days === 1 ? 'morgen' : `in ${days} Tagen`;
  return (
    <Pressable onPress={() => router.push('/settings')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.cardAlt, borderRadius: radius.lg, padding: 14, borderWidth: 1.5, borderColor: '#d9a441', opacity: pressed ? 0.85 : 1 })}>
      <Text style={{ fontSize: 22 }}>⏳</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 14.5 }}>Die App läuft {when} ab</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Kurz ans Kabel und mit Sideloadly erneuern – deine Daten bleiben.</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.faint} />
    </Pressable>
  );
}
