import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { currentPlace, searchPlaces, type Place } from '../lib/geo';
import { radius, useTheme } from '../lib/theme';
import type { GeoPoint } from '../lib/types';
import { IconButton, Txt } from './ui';

/** place field: free text plus an optional map position (search or current location) */
export function PlaceField({ label = 'Ort', value, geo, onChange, placeholder }: { label?: string; value: string; geo?: GeoPoint; onChange: (text: string, geo?: GeoPoint) => void; placeholder?: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label">{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingLeft: 14, paddingRight: 4 }}>
        <Ionicons name={geo ? 'location' : 'location-outline'} size={18} color={geo ? colors.primary : colors.muted} />
        <TextInput value={value} onChangeText={(t) => onChange(t, t.trim() ? geo : undefined)} placeholder={placeholder ?? 'z. B. Café am See, Hamburg'} placeholderTextColor={colors.muted} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 16, paddingVertical: 13 }} />
        <Pressable onPress={() => setOpen(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7, opacity: pressed ? 0.7 : 1 })}>
          <Ionicons name="map" size={15} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>{geo ? 'Ändern' : 'Auf Karte'}</Text>
        </Pressable>
      </View>
      {geo ? <Txt variant="small">📍 Auf der Karte gespeichert</Txt> : null}
      <PlaceSearchModal visible={open} initial={value} onClose={() => setOpen(false)} onPick={(p) => { onChange(p.label, p.geo); setOpen(false); }} onClear={geo ? () => { onChange(value, undefined); setOpen(false); } : undefined} />
    </View>
  );
}

export function PlaceSearchModal({ visible, initial, onClose, onPick, onClear }: { visible: boolean; initial?: string; onClose: () => void; onPick: (p: Place) => void; onClear?: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState(initial ?? '');
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const query = q.trim();
    if (query.length < 2) return;
    let alive = true;
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const r = await searchPlaces(query);
        if (alive) setResults(r);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Suche fehlgeschlagen');
      } finally {
        if (alive) setLoading(false);
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, visible]);

  const here = async () => {
    setLoading(true);
    setError(null);
    try {
      onPick(await currentPlace());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Standort nicht verfügbar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} onShow={() => setQ(initial ?? '')}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8, paddingHorizontal: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconButton icon="close" onPress={onClose} label="Schließen" />
          <Txt variant="h2" style={{ flex: 1 }}>Ort suchen</Txt>
          {loading ? <ActivityIndicator color={colors.primary} /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Ort, Restaurant, Stadt …" placeholderTextColor={colors.muted} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 16, paddingVertical: 13 }} />
        </View>
        <Pressable onPress={() => void here()} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.primarySoft, opacity: pressed ? 0.75 : 1 })}>
          <Ionicons name="navigate" size={20} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 15.5 }}>Aktuellen Standort nehmen</Text>
        </Pressable>
        {error ? <Txt variant="small" color={colors.danger}>{error}</Txt> : null}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6, paddingBottom: insets.bottom + 20 }}>
          {(q.trim().length >= 2 ? results : []).map((p, i) => (
            <Pressable key={`${p.label}-${i}`} onPress={() => onPick(p)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.7 : 1 })}>
              <Ionicons name="location-outline" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 15.5, fontWeight: '600' }}>{p.label}</Text>
                {p.sub ? <Text style={{ color: colors.muted, fontSize: 12.5 }} numberOfLines={1}>{p.sub}</Text> : null}
              </View>
            </Pressable>
          ))}
          {onClear ? (
            <Pressable onPress={onClear} style={{ padding: 14, alignItems: 'center' }}>
              <Text style={{ color: colors.muted }}>Position von der Karte entfernen</Text>
            </Pressable>
          ) : null}
          <Txt variant="small" style={{ textAlign: 'center', marginTop: 8 }}>Kartendaten © OpenStreetMap-Mitwirkende</Txt>
        </ScrollView>
      </View>
    </Modal>
  );
}
