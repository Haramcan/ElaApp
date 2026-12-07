import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Txt } from '../components/ui';
import { countdown, dateKey, formatShort } from '../lib/date';
import { usePeople, useStore } from '../lib/store';
import { radius, useTheme } from '../lib/theme';
import type { Capsule } from '../lib/types';

export default function Capsules() {
  const { data } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const today = dateKey();
  const list = useMemo(() => [...data.capsules].sort((a, b) => (a.openAt < b.openAt ? -1 : 1)), [data.capsules]);
  const ready = list.filter((c) => !c.openedAt && c.openAt <= today);
  const locked = list.filter((c) => c.openAt > today);
  const opened = list.filter((c) => c.openedAt).reverse();

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }}>
      <Txt variant="small">Schreibt euch eine Nachricht (mit Fotos) für die Zukunft. Sie bleibt verschlossen, bis der Tag gekommen ist.</Txt>
      <Button title="Neue Zeitkapsel" icon="add" onPress={() => router.push('/capsule/new')} />
      {ready.length ? <Section title="Bereit zum Öffnen 🎁" items={ready} /> : null}
      {locked.length ? <Section title="Verschlossen" items={locked} /> : null}
      {opened.length ? <Section title="Geöffnet" items={opened} /> : null}
      {!list.length ? (
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 30 }}>
          <Ionicons name="gift-outline" size={44} color={colors.primary} />
          <Txt variant="h2">Noch keine Zeitkapsel</Txt>
          <Txt variant="small" style={{ textAlign: 'center', maxWidth: 290 }}>Zum Beispiel eine Nachricht, die sich erst am nächsten Jahrestag öffnet.</Txt>
        </View>
      ) : null}
    </ScrollView>
  );
}

function Section({ title, items }: { title: string; items: Capsule[] }) {
  return (
    <View style={{ gap: 8 }}>
      <Txt variant="label">{title}</Txt>
      {items.map((c) => (
        <CapsuleRow key={c.id} capsule={c} />
      ))}
    </View>
  );
}

function CapsuleRow({ capsule }: { capsule: Capsule }) {
  const { colors } = useTheme();
  const people = usePeople();
  const today = dateKey();
  const isLocked = capsule.openAt > today;
  const isReady = !isLocked && !capsule.openedAt;
  return (
    <Pressable onPress={() => router.push({ pathname: '/capsule/[id]', params: { id: capsule.id } })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: isReady ? colors.primary : colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: isReady ? colors.primary : colors.border, padding: 14, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: isReady ? 'rgba(255,255,255,0.2)' : colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={isLocked ? 'lock-closed' : isReady ? 'gift' : 'mail-open'} size={22} color={isReady ? '#fff' : colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: isReady ? '#fff' : colors.text, fontWeight: '700', fontSize: 15.5 }} numberOfLines={1}>{capsule.title}</Text>
        <Text style={{ color: isReady ? 'rgba(255,255,255,0.85)' : colors.muted, fontSize: 13 }}>
          {isLocked ? `Öffnet ${countdown(capsule.openAt)} · ${formatShort(capsule.openAt)}` : isReady ? 'Jetzt öffnen!' : `Geöffnet · ${formatShort(capsule.openAt)}`}
          {capsule.from ? ` · von ${people[capsule.from]}` : ''}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={isReady ? '#fff' : colors.muted} />
    </Pressable>
  );
}
