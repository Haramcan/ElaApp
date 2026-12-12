import Ionicons from '@expo/vector-icons/Ionicons';
import { canOpenCapsule, capsuleCountdown, capsuleOpensAt, capsuleWhenShort, isCapsuleLocked } from '../lib/capsule';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Txt } from '../components/ui';
import { formatShort } from '../lib/date';
import { PageBackground } from '../components/Background';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { Capsule } from '../lib/types';

export default function Capsules() {
  const { data } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const list = useMemo(() => [...data.capsules].sort((a, b) => (capsuleOpensAt(a) < capsuleOpensAt(b) ? -1 : 1)), [data.capsules]);
  const ready = list.filter((c) => !c.openedAt && !isCapsuleLocked(c));
  const locked = list.filter((c) => isCapsuleLocked(c));
  const opened = list.filter((c) => c.openedAt).reverse();

  return (
    <View style={{ flex: 1 }}>
    <PageBackground page="capsules" />
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }}>
      <Txt variant="small">Schreibt euch eine Nachricht (mit Fotos) für die Zukunft. Sie bleibt verschlossen, bis der Tag gekommen ist.</Txt>
      <Button title="Neue Zeitkapsel" icon="add" onPress={() => router.push('/capsule/new')} />
      {ready.length ? <Section title="Bereit zum Öffnen" items={ready} /> : null}
      {locked.length ? <Section title="Verschlossen" items={locked} /> : null}
      {opened.length ? <Section title="Geöffnet" items={opened} /> : null}
      {!list.length ? (
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 30 }}>
          <Ionicons name="gift-outline" size={36} color={colors.faint} />
          <Txt variant="h2">Noch keine Zeitkapsel</Txt>
          <Txt variant="small" style={{ textAlign: 'center', maxWidth: 290 }}>Zum Beispiel eine Nachricht, die sich erst am nächsten Jahrestag öffnet.</Txt>
        </View>
      ) : null}
    </ScrollView>
    </View>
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
  const { data } = useStore();
  const isLocked = isCapsuleLocked(capsule);
  const isReady = !isLocked && !capsule.openedAt;
  const mine = canOpenCapsule(capsule, data.settings.me);
  return (
    <Pressable onPress={() => router.push({ pathname: '/capsule/[id]', params: { id: capsule.id } })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={isLocked ? 'lock-closed' : isReady ? 'gift' : 'mail-open'} size={22} color={isReady ? colors.primary : colors.muted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15.5 }} numberOfLines={1}>{capsule.title}</Text>
        <Text style={{ fontFamily: font.sans, color: isReady ? colors.primary : colors.muted, fontSize: 13 }}>
          {isLocked ? `Öffnet ${capsuleCountdown(capsule)} · ${capsuleWhenShort(capsule)}` : isReady ? (mine ? 'Jetzt öffnen!' : `Bereit – nur für ${people[capsule.to!]} 💌`) : `Geöffnet · ${formatShort(capsule.openAt)}`}
          {capsule.from ? ` · von ${people[capsule.from]}` : ''}{capsule.to && !isReady ? ` · für ${people[capsule.to]}` : ''}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.faint} />
    </Pressable>
  );
}
