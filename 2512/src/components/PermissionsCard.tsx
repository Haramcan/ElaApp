import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { AppState, Platform, Pressable, Text, View } from 'react-native';
import { getRecordingPermissionsAsync } from 'expo-audio';
import { Camera } from 'expo-camera';
import * as Location from 'expo-location';

import { ensurePermission, openAppSettings, type PermissionKind } from '../lib/permissions';
import { font, radius, useTheme } from '../lib/theme';
import { Card, Txt } from './ui';

const ROWS: { kind: PermissionKind; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; sub: string; get: () => Promise<{ granted: boolean }> }[] = [
  { kind: 'mikrofon', label: 'Mikrofon', icon: 'mic-outline', sub: 'Sprachnachrichten', get: getRecordingPermissionsAsync },
  { kind: 'kamera', label: 'Kamera', icon: 'camera-outline', sub: 'Fotos & QR-Codes', get: Camera.getCameraPermissionsAsync },
  { kind: 'standort', label: 'Standort', icon: 'location-outline', sub: 'Karte & Schatzsuche', get: Location.getForegroundPermissionsAsync },
];

/** Überblick: was ist erlaubt – mit Knopf zum Erlauben */
export function PermissionsCard() {
  const { colors } = useTheme();
  const [state, setState] = useState<Record<string, boolean>>({});
  const refresh = useCallback(() => {
    void Promise.all(ROWS.map((r) => r.get().then((p) => [r.kind, p.granted] as const).catch(() => [r.kind, false] as const))).then((list) => setState(Object.fromEntries(list)));
  }, []);
  // beim Öffnen und wenn man aus den Einstellungen zurückkommt
  useFocusEffect(
    useCallback(() => {
      refresh();
      const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
      return () => sub.remove();
    }, [refresh]),
  );
  if (Platform.OS === 'web') return null;
  return (
    <Card style={{ gap: 12 }}>
      <Txt variant="h2">Berechtigungen</Txt>
      {ROWS.map((r) => {
        const ok = state[r.kind];
        return (
          <View key={r.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name={r.icon} size={20} color={colors.text} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{r.label}</Text>
              <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{r.sub}</Text>
            </View>
            {ok ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="checkmark-circle" size={18} color="#4caf7a" />
                <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>erlaubt</Text>
              </View>
            ) : (
              <Pressable onPress={() => void ensurePermission(r.kind).then(refresh)} style={({ pressed }) => ({ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: colors.text, opacity: pressed ? 0.8 : 1 })}>
                <Text style={{ color: colors.bg, fontFamily: font.sansSemi, fontSize: 13 }}>Erlauben</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      <Pressable onPress={openAppSettings} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
        <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13.5 }}>Alle Einstellungen von 2512 öffnen</Text>
      </Pressable>
    </Card>
  );
}
