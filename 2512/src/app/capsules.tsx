import Ionicons from '@expo/vector-icons/Ionicons';
import { CapsuleArt, lookOf } from '../components/CapsuleArt';
import { canOpenCapsule, capsuleCountdown, capsuleOpensAt, capsuleWhenShort, isCapsuleLocked } from '../lib/capsule';
import { router, Stack, useLocalSearchParams } from 'expo-router';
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
  const { archiv } = useLocalSearchParams<{ archiv?: string }>();
  const { data } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const list = useMemo(() => [...data.capsules].sort((a, b) => (capsuleOpensAt(a) < capsuleOpensAt(b) ? -1 : 1)), [data.capsules]);
  const ready = list.filter((c) => !c.openedAt && !isCapsuleLocked(c));
  const locked = list.filter((c) => isCapsuleLocked(c));
  const opened = list.filter((c) => c.openedAt).sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0));

  if (archiv) {
    return (
      <View style={{ flex: 1 }}>
        <Stack.Screen options={{ title: 'Kapsel-Archiv' }} />
        <PageBackground page="capsules" />
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }}>
          <Txt variant="small">Alle Zeitkapseln, die ihr schon geöffnet habt – zum Wiederlesen.</Txt>
          {opened.length ? opened.map((c) => <CapsuleRow key={c.id} capsule={c} />) : (
            <View style={{ alignItems: 'center', gap: 14, paddingVertical: 40 }}>
              <CapsuleArt look="glas" size={120} />
              <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 21, textAlign: 'center' }}>Noch keine geöffnet</Text>
              <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 19, textAlign: 'center' }}>Nach dem Öffnen liegen sie hier zum Wiederlesen</Text>
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
    <PageBackground page="capsules" />
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }}>
      <Txt variant="small">Schreibt euch eine Nachricht (mit Fotos) für die Zukunft. Sie bleibt verschlossen, bis der Tag gekommen ist.</Txt>
      <Button title="Neue Zeitkapsel" icon="add" onPress={() => router.push('/capsule/new')} />
      {ready.length ? <Section title="Bereit zum Öffnen" items={ready} /> : null}
      {locked.length ? <Section title="Verschlossen" items={locked} /> : null}
      {opened.length ? <Section title="Geöffnet – im Archiv" items={opened.slice(0, 3)} /> : null}
      {opened.length > 3 ? <Button title={`Alle ${opened.length} im Archiv ansehen`} icon="archive-outline" variant="ghost" onPress={() => router.push({ pathname: '/capsules', params: { archiv: '1' } })} /> : null}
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
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: capsule.openedAt ? 0.75 : 1 }}>
        <CapsuleArt look={lookOf(capsule)} size={32} mode={isReady && mine ? 'ready' : 'idle'} />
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
