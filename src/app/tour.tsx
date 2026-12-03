import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Icon, Row, Screen, Txt } from '../components/ui';
import { useTheme } from '../lib/theme';

const SLIDES: { icon: string; title: string; text: string; tips: string[] }[] = [
  {
    icon: 'home-variant',
    title: 'Dein Tag auf einen Blick',
    text: 'Auf „Heute“ siehst du Kalorien, Wasser, Schritte, Challenges, Schlaf und Stimmung.',
    tips: ['Wasser mit einem Tipp hinzufügen', 'Challenges wie 10 Liegestütze abhaken', 'Die Flamme zeigt deine Serie, die Schneeflocke deinen Joker-Tag'],
  },
  {
    icon: 'barcode-scan',
    title: 'Essen eintragen',
    text: 'Barcode scannen, suchen, per Foto schätzen lassen oder ein Rezept wählen.',
    tips: ['„Ideen“ zeigt, was noch in dein Budget passt', 'Essensplan + Einkaufsliste für die Woche', 'Mahlzeiten als Vorlage speichern'],
  },
  {
    icon: 'weight-lifter',
    title: 'Training im Studio',
    text: 'Unter „Training“ trägst du Geräte, Gewichte und Wiederholungen ein.',
    tips: ['Du siehst, was du letztes Mal geschafft hast', 'Die App sagt dir, wann du steigern kannst', 'Pläne erstellen lassen und mit Freunden teilen'],
  },
  {
    icon: 'trophy-outline',
    title: 'Dranbleiben',
    text: 'Erinnerungen, Duelle mit Freunden, Erfolge und dein Wochenrückblick am Sonntag.',
    tips: ['Erinnerungen unter „Mehr“ anpassen', 'Widgets für den Homescreen einrichten', 'Health-App verbinden für Schritte & Schlaf'],
  },
];

export default function Tour() {
  const { colors } = useTheme();
  const [i, setI] = useState(0);
  const s = SLIDES[i];
  const last = i === SLIDES.length - 1;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen edges={['top', 'bottom']} scroll={false}>
      <Row justify="space-between">
        <Row gap={6}>
          {SLIDES.map((_, k) => (
            <View key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? colors.primary : colors.track }} />
          ))}
        </Row>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" testID="tour-skip">
          <Txt bold color={colors.textSecondary}>
            Überspringen
          </Txt>
        </Pressable>
      </Row>

      <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
        <View style={{ width: 96, height: 96, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
          <Icon name={s.icon} size={52} color={colors.primary} />
        </View>
        <Txt variant="title" center>
          {s.title}
        </Txt>
        <Txt center color={colors.textSecondary}>
          {s.text}
        </Txt>
        <View style={{ gap: 10, marginTop: 8 }}>
          {s.tips.map((t) => (
            <Row key={t} gap={10}>
              <Icon name="check-circle" size={20} color={colors.primary} />
              <Txt style={{ flex: 1 }}>{t}</Txt>
            </Row>
          ))}
        </View>
      </View>

      <Row gap={10}>
        {i > 0 ? <Button title="Zurück" variant="secondary" full={false} style={{ flex: 1 }} onPress={() => setI(i - 1)} /> : null}
        <Button title={last ? "Los geht's" : 'Weiter'} full={false} style={{ flex: 2 }} onPress={() => (last ? close() : setI(i + 1))} testID="tour-next" />
      </Row>
    </Screen>
  );
}
