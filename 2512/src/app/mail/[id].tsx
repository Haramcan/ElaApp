import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CapsuleArt } from '../../components/CapsuleArt';
import { LetterPaper } from '../../components/LetterPaper';
import { Stamp } from '../../components/Mailbox';
import { HeartBurst } from '../../components/Motion';
import { Button, Txt } from '../../components/ui';
import { cue } from '../../lib/feedback';
import { usePeople, useStore } from '../../lib/store';
import { font, useTheme } from '../../lib/theme';

const fmt = (t: number) => new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + `, ${new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;

/** einen Brief lesen – ungeöffnete Post wird erst aufgemacht */
export default function MailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, readMail, deleteMail } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const m = data.mails?.find((x) => x.id === id);
  const me = data.settings.me;
  const mine = !!me && m?.from === me;
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'read'>(() => (m && (m.readAt || mine) ? 'read' : 'sealed'));
  const [fresh, setFresh] = useState(false);
  if (!m) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Txt variant="small">Diesen Brief gibt es nicht mehr.</Txt>
      </View>
    );
  }
  const W = Math.min(width - 36, 460);

  const open = () => {
    if (phase !== 'sealed') return;
    setPhase('opening');
    cue('page', 'medium');
    setTimeout(() => cue('heart', 'success'), 750);
  };
  const remove = () => {
    const go = () => {
      deleteMail(m.id);
      router.back();
    };
    if (Platform.OS === 'web') go();
    else Alert.alert('Brief löschen?', 'Er verschwindet auch aus dem anderen Briefkasten.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: go }]);
  };

  if (phase !== 'read') {
    return (
      <Pressable onPress={open} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 10 }}>
        <LinearGradient colors={[colors.cardAlt, colors.bg]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <Animated.Text entering={FadeInDown.duration(600)} style={{ color: colors.primary, fontFamily: font.sansSemi, fontSize: 11.5, letterSpacing: 3 }}>
          POST VON {people[m.from].toUpperCase()}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(120).duration(600)} style={{ color: colors.muted, fontFamily: font.hand, fontSize: 22 }}>
          {fmt(m.createdAt)}
        </Animated.Text>
        <Animated.View entering={FadeInDown.delay(300).duration(700)} style={{ marginVertical: 26 }}>
          <CapsuleArt look="brief" size={Math.min(210, width * 0.52)} mode={phase === 'opening' ? 'opening' : 'ready'} onOpened={() => { readMail(m.id); setFresh(true); setPhase('read'); }} />
          <View style={{ position: 'absolute', right: -14, top: -10 }}>
            <Stamp emoji={m.stamp ?? '💌'} size={48} tilt={10} />
          </View>
        </Animated.View>
        <Animated.Text entering={FadeIn.delay(700).duration(600)} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 14, opacity: phase === 'opening' ? 0 : 1 }}>
          antippen zum Öffnen
        </Animated.Text>
      </Pressable>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ paddingTop: 20, paddingBottom: insets.bottom + 40, alignItems: 'center', paddingHorizontal: 18, gap: 16 }}>
      <View style={{ width: W, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.primary, fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2.4 }}>{mine ? `AN ${people[m.to].toUpperCase()}` : `VON ${people[m.from].toUpperCase()}`}</Text>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>{fmt(m.createdAt)}</Text>
        </View>
        <Stamp emoji={m.stamp ?? '💌'} size={42} />
      </View>
      <View style={{ alignItems: 'center', height: 0, zIndex: 2 }}>
        <HeartBurst fire={fresh} color={colors.primary} />
      </View>
      <LetterPaper heading={`Für ${people[m.to]}`} text={m.text || ' '} photo={m.photos[0]} more={m.photos.slice(1)} voice={m.voice} voiceSec={m.voiceSec} sign={people[m.from]} width={W} write={fresh} />
      {mine ? (
        <View style={{ width: W, gap: 10 }}>
          <Txt variant="small" style={{ textAlign: 'center' }}>{m.readAt ? `${people[m.to]} hat ihn gelesen ✓✓ – ${fmt(m.readAt)}` : 'Zugestellt ✓ – noch ungelesen'}</Txt>
          <Button title="Ändern" icon="create-outline" variant="secondary" onPress={() => router.push({ pathname: '/mail/new', params: { id: m.id } })} />
          <Button title="Löschen" variant="danger" onPress={remove} />
        </View>
      ) : (
        <Animated.View entering={FadeIn.delay(400)} style={{ width: W }}>
          <Button title={`${people[m.from]} zurückschreiben`} icon="arrow-undo-outline" variant="secondary" onPress={() => router.push('/mail/new')} />
        </Animated.View>
      )}
    </ScrollView>
  );
}
