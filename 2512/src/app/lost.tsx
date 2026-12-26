import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Txt } from '../components/ui';
import { dateKey, formatShort } from '../lib/date';
import { cue } from '../lib/feedback';
import { keepOldDraft, saveDraft } from '../lib/hunt';
import { findLost, hasLost, places } from '../lib/lost';
import { previewUri } from '../lib/storage';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import { useRun } from '../lib/track';

const dayOf = (at: number) => (at ? dateKey(new Date(at)) : dateKey());

/** Fotos und Einträge, die noch auf dem Handy liegen, aber nirgends mehr zu sehen sind */
export default function LostScreen() {
  const { data, addMemory, updateSettings } = useStore();
  const { run } = useRun();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [lost] = useState(() => findLost(data));
  const [picked, setPicked] = useState<string[]>([]);
  const [back, setBack] = useState<string[]>([]);
  const size = (width - 40 - 8) / 3;

  const toggle = (name: string) => {
    setPicked((p) => (p.includes(name) ? p.filter((n) => n !== name) : [...p, name]));
    cue('tick', 'select');
  };
  const all = lost.photos.length > 0 && picked.length === lost.photos.length;
  const save = () => {
    const photos = lost.photos.filter((p) => picked.includes(p.name));
    const id = addMemory({ title: 'Wiedergefunden', date: dayOf(photos[0].at), kind: 'besonders', photos: photos.map((p) => p.name), cover: 0, favorite: false, draft: true });
    updateSettings({ lostSeen: Date.now() });
    cue('chime', 'success');
    router.replace({ pathname: '/edit', params: { id } });
  };

  const header = (
    <View style={{ gap: 14, paddingBottom: 14 }}>
      {run ? (
        <Line icon="footsteps-outline" title={run.title} sub={`Aufzeichnung mit ${run.stops.length} ${run.stops.length === 1 ? 'Station' : 'Stationen'} und ${run.photos.length} Fotos`} action="Öffnen" onPress={() => router.push('/hunt/run')} />
      ) : null}
      {lost.oldDraft ? (
        <Line
          icon="location-outline"
          title={lost.oldDraft.title}
          sub={`Frühere Schatzsuche mit ${places(lost.oldDraft)} markierten Standorten`}
          action="Zurückholen"
          onPress={() => {
            keepOldDraft();
            saveDraft(lost.oldDraft);
            cue('chime', 'success');
            router.replace('/hunt/edit');
          }}
        />
      ) : null}
      {lost.memories.map((m) => (
        <Line
          key={m.id}
          icon="heart-outline"
          title={m.title || 'Ohne Titel'}
          sub={`Aus der Sicherung · ${formatShort(m.date)}`}
          action={back.includes(m.id) ? 'Ist zurück' : 'Zurückholen'}
          onPress={() => {
            if (back.includes(m.id)) return;
            const { id: _id, createdAt: _c, updatedAt: _u, rev: _r, ...rest } = m;
            addMemory(rest);
            setBack((b) => [...b, m.id]);
            cue('chime', 'success');
          }}
        />
      ))}
      {lost.photos.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="h2">{lost.photos.length === 1 ? '1 Foto' : `${lost.photos.length} Fotos`}</Txt>
            <Txt variant="small">Sie liegen auf dem Handy, sind aber in keiner Erinnerung. Antippen zum Auswählen.</Txt>
          </View>
          <Pressable onPress={() => setPicked(all ? [] : lost.photos.map((p) => p.name))} hitSlop={10}>
            <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 14.5 }}>{all ? 'Keine' : 'Alle'}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={lost.photos}
        numColumns={3}
        keyExtractor={(p) => p.name}
        ListHeaderComponent={header}
        ListEmptyComponent={hasLost(lost) || run ? undefined : <Txt variant="small" style={{ textAlign: 'center', marginTop: 40 }}>Nichts verloren: Alle Fotos auf diesem Handy sind in einer Erinnerung.</Txt>}
        columnWrapperStyle={{ gap: 4 }}
        contentContainerStyle={{ padding: 20, gap: 4, paddingBottom: insets.bottom + (picked.length ? 110 : 40) }}
        renderItem={({ item, index }) => {
          const on = picked.includes(item.name);
          const first = index === 0 || dayOf(lost.photos[index - 1].at) !== dayOf(item.at);
          return (
            <Pressable onPress={() => toggle(item.name)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Foto ${index + 1}`} style={{ width: size, height: size }}>
              <Image source={{ uri: previewUri(item.name) }} style={{ width: size, height: size, borderRadius: 8, backgroundColor: colors.cardAlt, opacity: on ? 0.75 : 1 }} contentFit="cover" recyclingKey={item.name} />
              {first && item.at ? <Text style={{ position: 'absolute', left: 5, bottom: 5, color: '#fff', backgroundColor: 'rgba(20,16,17,0.55)', borderRadius: 999, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 2, fontFamily: font.sansMedium, fontSize: 11 }}>{formatShort(dayOf(item.at))}</Text> : null}
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? colors.primary : '#fff'} style={{ position: 'absolute', right: 5, top: 5 }} />
            </Pressable>
          );
        }}
      />
      {picked.length ? (
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 16 }}>
          <Button title={picked.length === 1 ? '1 Foto als Erinnerung sichern' : `${picked.length} Fotos als Erinnerung sichern`} icon="heart" onPress={save} />
        </View>
      ) : null}
    </View>
  );
}

function Line({ icon, title, sub, action, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; sub: string; action: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, opacity: pressed ? 0.8 : 1 })}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{title}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{sub}</Text>
      </View>
      <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 14 }}>{action}</Text>
    </Pressable>
  );
}
