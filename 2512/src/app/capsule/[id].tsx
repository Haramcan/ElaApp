import Ionicons from '@expo/vector-icons/Ionicons';
import { cue } from '../../lib/feedback';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Txt } from '../../components/ui';
import { capsuleCountdown, capsuleWhenLong, isCapsuleLocked } from '../../lib/capsule';
import { dateKey, daysBetween, formatShort } from '../../lib/date';
import { photoUri } from '../../lib/storage';
import { usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';

const timestamp = () => Date.now();

export default function CapsuleView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, updateCapsule, deleteCapsule } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const c = data.capsules.find((x) => x.id === id);
  // re-check every 20 s, so the capsule opens right on time while you watch
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(t);
  }, []);
  const openNow = (capsuleId: string) => {
    cue('chime', 'success');
    updateCapsule(capsuleId, { openedAt: timestamp() });
  };
  if (!c) return null;
  const today = dateKey(now);
  const locked = isCapsuleLocked(c, now);

  const remove = () => {
    const fn = () => { deleteCapsule(c.id); router.back(); };
    if (Platform.OS === 'web') { if ((globalThis as any).confirm?.('Zeitkapsel löschen?')) fn(); return; }
    Alert.alert('Zeitkapsel löschen?', 'Der Inhalt geht verloren.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: fn }]);
  };

  if (locked) {
    const total = Math.max(1, daysBetween(dateKey(new Date(c.createdAt)), c.openAt));
    const left = daysBetween(today, c.openAt);
    return (
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18, alignItems: 'center', paddingTop: 50, paddingBottom: insets.bottom + 30 }}>
        <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="lock-closed-outline" size={46} color={colors.muted} />
        </View>
        <Txt variant="title" style={{ textAlign: 'center' }}>{c.title}</Txt>
        <Text style={{ color: colors.text, fontSize: 30, fontFamily: font.serifItalic }}>{capsuleCountdown(c, now)}</Text>
        <Txt variant="small">Öffnet sich am {capsuleWhenLong(c)}</Txt>
        <View style={{ width: '100%', height: 4, borderRadius: 2, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, Math.max(3, ((total - left) / total) * 100))}%`, height: '100%', backgroundColor: colors.primary }} />
        </View>
        <Txt variant="small">Verschlossen am {formatShort(dateKey(new Date(c.createdAt)))}{c.from ? ` von ${people[c.from]}` : ''} · {c.photos.length ? `${c.photos.length} Foto(s) drin` : 'Nachricht drin'}</Txt>
        <Button title="Löschen" icon="trash-outline" variant="ghost" onPress={remove} />
      </ScrollView>
    );
  }

  if (!c.openedAt) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 18 }}>
        <Ionicons name="gift-outline" size={70} color={colors.primary} />
        <Txt variant="title" style={{ textAlign: 'center' }}>{c.title}</Txt>
        <Txt variant="small" style={{ textAlign: 'center' }}>Diese Zeitkapsel wurde am {formatShort(dateKey(new Date(c.createdAt)))} verschlossen{c.from ? ` von ${people[c.from]}` : ''}.</Txt>
        <Button title="Jetzt öffnen" icon="sparkles" onPress={() => openNow(c.id)} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 30 }}>
      <Txt variant="label" color={colors.primary}>Zeitkapsel · verschlossen am {formatShort(dateKey(new Date(c.createdAt)))}</Txt>
      <Txt variant="title">{c.title}</Txt>
      {c.from ? <Txt variant="small">von {people[c.from]}</Txt> : null}
      {c.message ? (
        <Card>
          <Txt style={{ fontSize: 17, lineHeight: 26 }}>{c.message}</Txt>
        </Card>
      ) : null}
      {c.photos.map((p) => (
        <Image key={p} source={{ uri: photoUri(p) }} style={{ width: width - 32, height: (width - 32) * 1.1, borderRadius: radius.lg }} contentFit="cover" />
      ))}
      <Button title="Löschen" icon="trash-outline" variant="ghost" onPress={remove} />
    </ScrollView>
  );
}
