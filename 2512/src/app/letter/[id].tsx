import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CapsuleArt } from '../../components/CapsuleArt';
import { Sparkles } from '../../components/GiftBox';
import { LetterPaper } from '../../components/LetterPaper';
import { HeartBurst } from '../../components/Motion';
import { Button, Txt } from '../../components/ui';
import { cue } from '../../lib/feedback';
import { moodOf, whenOf } from '../../lib/letters';
import { usePeople, useStore } from '../../lib/store';
import { font, useTheme } from '../../lib/theme';

/** einen Brief öffnen (für mich) oder ansehen (von mir) */
export default function LetterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, openLetter, deleteLetter } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const l = data.letters?.find((x) => x.id === id);
  const [phase, setPhase] = useState<'closed' | 'opening' | 'read'>(() => (l && (l.openedAt || l.from === data.settings.me) ? 'read' : 'closed'));
  const [burst, setBurst] = useState(false);
  if (!l) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Txt variant="small">Diesen Brief gibt es nicht mehr.</Txt>
      </View>
    );
  }
  const mood = moodOf(l);
  const me = data.settings.me;
  const mine = me ? l.from === me : false;
  const W = Math.min(width - 36, 460);

  const open = () => {
    if (phase !== 'closed') return;
    setPhase('opening');
    cue('page', 'medium');
    setTimeout(() => cue('heart', 'success'), 750);
  };
  const opened = () => {
    openLetter(l.id);
    setPhase('read');
    setBurst(true);
  };
  const remove = () => {
    const go = () => {
      deleteLetter(l.id);
      router.back();
    };
    if (Platform.OS === 'web') go();
    else Alert.alert('Brief löschen?', 'Er verschwindet auch auf dem anderen Handy.', [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Löschen', style: 'destructive', onPress: go }]);
  };

  if (phase !== 'read') {
    return (
      <View style={{ flex: 1 }}>
        <Stack.Screen options={{ title: '' }} />
        <LinearGradient colors={[mood.paper, colors.bg]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <Pressable onPress={open} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 8 }}>
          <Animated.Text entering={FadeInDown.duration(600)} style={{ color: mood.seal, fontFamily: font.sansSemi, fontSize: 11.5, letterSpacing: 3 }}>
            ÖFFNE MICH, WENN
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(150).duration(600)} style={{ color: colors.text, fontFamily: font.handBold, fontSize: 38, textAlign: 'center', lineHeight: 42 }}>
            {whenOf(l)} {mood.emoji}
          </Animated.Text>
          <Animated.View entering={FadeInDown.delay(350).duration(700)} style={{ marginVertical: 28, alignItems: 'center', justifyContent: 'center' }}>
            <CapsuleArt look="brief" size={Math.min(210, width * 0.52)} mode={phase === 'opening' ? 'opening' : 'ready'} onOpened={opened} />
            {phase === 'closed' ? (
              <View pointerEvents="none" style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={Math.min(260, width * 0.65)} />
              </View>
            ) : null}
          </Animated.View>
          <Animated.Text entering={FadeIn.delay(800).duration(700)} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 14, opacity: phase === 'opening' ? 0 : 1 }}>
            von {people[l.from]} · antippen zum Öffnen
          </Animated.Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ paddingTop: 24, paddingBottom: insets.bottom + 40, alignItems: 'center', paddingHorizontal: 18, gap: 18 }}>
      <Stack.Screen options={{ title: '' }} />
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={{ color: mood.seal, fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 3 }}>ÖFFNE MICH, WENN</Text>
        <Text style={{ color: colors.text, fontFamily: font.handBold, fontSize: 30, textAlign: 'center' }}>
          {whenOf(l)} {mood.emoji}
        </Text>
      </View>
      <View style={{ alignItems: 'center', height: 0, zIndex: 2 }}>
        <HeartBurst fire={burst} color={mood.seal} />
      </View>
      <LetterPaper text={l.text} photo={l.photo} voice={l.voice} voiceSec={l.voiceSec} sign={people[l.from]} width={W} write={burst} accent={mood.seal} />
      {mine ? (
        <Animated.View entering={FadeIn.duration(500)} style={{ width: W, gap: 10 }}>
          <Txt variant="small" style={{ textAlign: 'center' }}>
            {l.openedAt ? `${people[l.to]} hat ihn am ${new Date(l.openedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} geöffnet 💞` : `Noch verschlossen – ${people[l.to]} öffnet ihn, wenn es passt.`}
          </Txt>
          <Button title="Ändern" icon="create-outline" variant="secondary" onPress={() => router.push({ pathname: '/letter/new', params: { id: l.id } })} />
          <Button title="Löschen" variant="danger" onPress={remove} />
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}
