import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HtmlView } from '../../components/HtmlView';
import { IconButton } from '../../components/ui';
import { formatShort } from '../../lib/date';
import { useGeocodeIdeas } from '../../lib/geo';
import { listInfo } from '../../lib/ideas';
import { buildMapHtml, type MapPin } from '../../lib/mapHtml';
import { useStore } from '../../lib/store';
import { font, useTheme } from '../../lib/theme';

export default function MapScreen() {
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const { data } = useStore();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [show, setShow] = useState({ memory: true, idea: true });

  useGeocodeIdeas();

  const memPins = useMemo<MapPin[]>(
    () => data.memories.filter((m) => m.geo).map((m) => ({ id: m.id, type: 'memory', lat: m.geo!.lat, lng: m.geo!.lng, title: m.title, sub: `${formatShort(m.date)}${m.place ? ` · ${m.place}` : ''}` })),
    [data.memories],
  );
  const ideaPins = useMemo<MapPin[]>(
    () => data.ideas.filter((i) => !i.done && i.geo).map((i) => ({ id: i.id, type: 'idea', lat: i.geo!.lat, lng: i.geo!.lng, title: i.text, sub: `Noch offen · ${listInfo(i.list).label}` })),
    [data.ideas],
  );
  const pins = useMemo(() => [...(show.memory ? memPins : []), ...(show.idea ? ideaPins : [])], [show, memPins, ideaPins]);
  const html = useMemo(() => buildMapHtml(pins, { accent: colors.primary, dark: isDark, focus }), [pins, colors.primary, isDark, focus]);

  const onMessage = useCallback((raw: string) => {
    try {
      const m = JSON.parse(raw) as { type: string; kind?: string; id?: string };
      if (m.type !== 'open' || !m.id) return;
      if (m.kind === 'memory') router.push({ pathname: '/memory/[id]', params: { id: m.id } });
      else router.push({ pathname: '/idea/[id]', params: { id: m.id } });
    } catch {
      // ignore
    }
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <HtmlView html={html} onMessage={onMessage} />
      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="chevron-back" filled onPress={() => router.back()} label="Zurück" />
        <Toggle on={show.memory} label={`Erinnerungen · ${memPins.length}`} icon="heart" onPress={() => setShow((s) => ({ ...s, memory: !s.memory }))} />
        <Toggle on={show.idea} label={`Offen · ${ideaPins.length}`} icon="star" onPress={() => setShow((s) => ({ ...s, idea: !s.idea }))} dashed />
      </View>
      {!memPins.length && !ideaPins.length ? (
        <View style={{ position: 'absolute', bottom: insets.bottom + 24, left: 16, right: 16, backgroundColor: colors.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 4 }}>
          <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15.5 }}>Noch keine Orte auf der Karte</Text>
          <Text style={{ fontFamily: font.sans, color: colors.muted, fontSize: 13.5 }}>Beim Anlegen einer Erinnerung bei „Ort“ auf „Auf Karte“ tippen. Reiseziele und Wunschorte aus der Bucketlist erscheinen automatisch.</Text>
        </View>
      ) : null}
    </View>
  );
}

function Toggle({ on, label, icon, onPress, dashed }: { on: boolean; label: string; icon: 'heart' | 'star'; onPress: () => void; dashed?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 38, borderRadius: 19, backgroundColor: on ? colors.card : colors.cardAlt, borderWidth: 1.5, borderStyle: dashed ? 'dashed' : 'solid', borderColor: on ? colors.primary : colors.border, elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6 }}>
      <Ionicons name={icon} size={14} color={on ? colors.primary : colors.muted} />
      <Text style={{ color: on ? colors.text : colors.muted, fontFamily: font.sansSemi, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
