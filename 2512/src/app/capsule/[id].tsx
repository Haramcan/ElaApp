import Ionicons from '@expo/vector-icons/Ionicons';
import { cue } from '../../lib/feedback';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Txt } from '../../components/ui';
import { CapsuleArt, lookOf } from '../../components/CapsuleArt';
import { Sparkles } from '../../components/GiftBox';
import { Rise } from '../../components/Motion';
import { canOpenCapsule, canReadCapsule, capsuleCountdown, capsuleWhenLong, isCapsuleLocked } from '../../lib/capsule';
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
  const me = data.settings.me;
  // the ceremony: tap → bow comes off, lid flies, hearts – then the letter
  const [opening, setOpening] = useState(false);
  const [justOpened, setJustOpened] = useState(false);
  const startOpening = () => {
    if (opening) return;
    setOpening(true);
    cue('page', 'medium');
    setTimeout(() => cue('heart', 'success'), 750);
  };
  const finishOpening = (capsuleId: string) => {
    cue('chime', 'success');
    setJustOpened(true);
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
        <CapsuleArt look={lookOf(c)} size={120} mode="idle" />
        {c.to ? <Text style={{ fontFamily: font.hand, fontSize: 24, color: colors.primary, marginTop: -8 }}>für {people[c.to]} 💌</Text> : null}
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

  if (!c.openedAt && !canOpenCapsule(c, me)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 14 }}>
        <CapsuleArt look={lookOf(c)} size={130} mode="idle" />
        <Txt variant="title" style={{ textAlign: 'center' }}>{c.title}</Txt>
        <Text style={{ fontFamily: font.hand, fontSize: 26, color: colors.primary }}>für {people[c.to!]} 💌</Text>
        <Txt variant="small" style={{ textAlign: 'center' }}>Die Zeitkapsel ist bereit – aber nur {people[c.to!]} kann sie öffnen. Psst, nichts verraten!</Txt>
      </View>
    );
  }

  if (!c.openedAt) {
    return (
      <Pressable onPress={startOpening} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 16 }}>
        <View>
          <CapsuleArt look={lookOf(c)} size={150} mode={opening ? 'opening' : 'ready'} onOpened={() => finishOpening(c.id)} />
          {!opening ? <Sparkles size={190} /> : null}
        </View>
        <Txt variant="title" style={{ textAlign: 'center' }}>{c.title}</Txt>
        {c.to ? <Text style={{ fontFamily: font.hand, fontSize: 24, color: colors.primary, marginTop: -6 }}>für dich, {people[c.to]} 💌</Text> : null}
        <Txt variant="small" style={{ textAlign: 'center' }}>Verschlossen am {formatShort(dateKey(new Date(c.createdAt)))}{c.from ? ` von ${people[c.from]}` : ''}.</Txt>
        <Text style={{ fontFamily: font.hand, fontSize: 22, color: colors.muted, opacity: opening ? 0 : 1 }}>Antippen zum Öffnen</Text>
      </Pressable>
    );
  }

  if (!canReadCapsule(c, me)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 14 }}>
        <Ionicons name="mail-open-outline" size={60} color={colors.primary} />
        <Txt variant="title" style={{ textAlign: 'center' }}>{c.title}</Txt>
        <Txt variant="small" style={{ textAlign: 'center' }}>{people[c.to!]} hat diese Zeitkapsel geöffnet 💞 Was drin stand, bleibt euer kleines Geheimnis.</Txt>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 30 }}>
      <Rise index={0}>
        <Txt variant="label" color={colors.primary}>Zeitkapsel · verschlossen am {formatShort(dateKey(new Date(c.createdAt)))}</Txt>
        <Txt variant="title">{c.title}</Txt>
        {c.from || c.to ? <Text style={{ fontFamily: font.hand, fontSize: 22, color: colors.primary }}>{[c.from ? `von ${people[c.from]}` : '', c.to ? `für ${people[c.to]}` : ''].filter(Boolean).join(' ')}</Text> : null}
      </Rise>
      {c.message ? (
        <Rise index={justOpened ? 2 : 1}>
          <Card style={{ gap: 10, paddingVertical: 22, transform: [{ rotate: '-0.6deg' }] }}>
            <Ionicons name="mail-open-outline" size={20} color={colors.primary} />
            <Text style={{ fontFamily: font.serif, color: colors.text, fontSize: 18, lineHeight: 28 }}>{c.message}</Text>
          </Card>
        </Rise>
      ) : null}
      {c.photos.map((p) => (
        <Image key={p} source={{ uri: photoUri(p) }} style={{ width: width - 32, height: (width - 32) * 1.1, borderRadius: radius.lg }} contentFit="cover" />
      ))}
      <Button title="Löschen" icon="trash-outline" variant="ghost" onPress={remove} />
    </ScrollView>
  );
}
