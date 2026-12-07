import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { dateKey } from '../lib/date';
import { useStore } from '../lib/store';
import { font, mix, radius, useTheme } from '../lib/theme';
import { CalendarModal } from './DatePicker';
import { Button, ListRow, Txt } from './ui';

const LINES = [
  'Die schönsten Geschichten schreibt man zu zweit.',
  'Kleine Momente, große Erinnerungen.',
  'Heute ist ein guter Tag für einen ersten Eintrag.',
  'Irgendwann blättert ihr hier und lächelt.',
];

const W = 176;
const H = 214;

function Frame({ rotate, x, y, paper, dark, children }: { rotate: string; x: number; y: number; paper: string; dark: boolean; children: React.ReactNode }) {
  return (
    <View style={{ position: 'absolute', left: '50%', top: 0, marginLeft: -W / 2 + x, marginTop: y, width: W, height: H, backgroundColor: paper, padding: 11, paddingBottom: 42, borderRadius: 3, transform: [{ rotate }], shadowColor: '#000', shadowOpacity: dark ? 0.4 : 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 5 }}>
      {children}
    </View>
  );
}

/** a small stack of empty polaroids – the top one invites the first memory */
function PolaroidStack({ onPress }: { onPress: () => void }) {
  const { colors, isDark } = useTheme();
  const paper = isDark ? '#2A2527' : '#FFFDFA';
    const tint1 = mix(colors.primary, colors.bg, 0.22);
  const tint2 = mix(colors.primary, colors.bg, 0.1);

  return (
    <Pressable onPress={onPress} accessibilityLabel="Erste Erinnerung anlegen" style={({ pressed }) => ({ height: H + 30, opacity: pressed ? 0.85 : 1 })}>
      <Frame rotate="-9deg" x={-46} y={18} paper={paper} dark={isDark}>
        <LinearGradient colors={[tint1, tint2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
      </Frame>
      <Frame rotate="7deg" x={48} y={10} paper={paper} dark={isDark}>
        <LinearGradient colors={[tint2, colors.cardAlt]} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1 }} />
      </Frame>
      <Frame rotate="-1.5deg" x={0} y={0} paper={paper} dark={isDark}>
        <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={24} color={colors.muted} />
          </View>
        </View>
        <Text style={{ position: 'absolute', left: 0, right: 0, bottom: 11, textAlign: 'center', color: colors.muted, fontFamily: font.serifItalic, fontSize: 15 }}>euer erster Moment</Text>
        {/* tape */}
        <View style={{ position: 'absolute', top: -10, left: W / 2 - 34, width: 68, height: 20, backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(225,210,190,0.6)', transform: [{ rotate: '-3deg' }] }} />
      </Frame>
    </Pressable>
  );
}

export function EmptyHome({ onDemo }: { onDemo?: () => void }) {
  const { data, updateSettings } = useStore();
  const { colors } = useTheme();
  const [pickDate, setPickDate] = useState(false);
  const s = data.settings;
  const line = LINES[new Date().getDate() % LINES.length];

  const steps: React.ReactNode[] = [];
  if (!s.togetherSince) steps.push(<ListRow key="since" icon="heart-outline" title="Seit wann seid ihr zusammen?" sub="Dann zählt die App eure Tage" onPress={() => setPickDate(true)} />);
  if (!s.person1 && !s.person2) steps.push(<ListRow key="names" icon="people-outline" title="Eure Namen eintragen" sub="Für die Begrüßung und eure Sichtweisen" onPress={() => router.push('/settings')} />);
  if (!data.ideas.length) steps.push(<ListRow key="ideas" icon="compass-outline" title="Erste Ideen sammeln" sub="Dates, Reiseziele und Wunschorte" onPress={() => router.push('/ideas')} />);
  if (!data.capsules.length) steps.push(<ListRow key="capsule" icon="gift-outline" title="Eine Zeitkapsel für später" sub="Öffnet sich erst an einem Datum" onPress={() => router.push('/capsule/new')} />);

  return (
    <View style={{ gap: 34, paddingTop: 8, paddingBottom: 30 }}>
      <PolaroidStack onPress={() => router.push('/edit')} />

      <View style={{ alignItems: 'center', gap: 10, paddingHorizontal: 10 }}>
        <Txt variant="title" style={{ textAlign: 'center' }}>Euer Album wartet</Txt>
        <Txt variant="small" style={{ textAlign: 'center', maxWidth: 300, fontSize: 14.5, lineHeight: 21 }}>
          Jeder gemeinsame Moment bekommt hier seinen Platz – mit Fotos, dem Ort, eurem Lied und dem, was ihr dabei gedacht habt.
        </Txt>
        <Button title="Ersten Moment festhalten" icon="add" onPress={() => router.push('/edit')} style={{ marginTop: 10 }} />
        {Platform.OS === 'web' && onDemo ? <Button title="Mit Beispielen ausprobieren" variant="ghost" onPress={onDemo} /> : null}
      </View>

      {steps.length ? (
        <View style={{ gap: 10 }}>
          <Txt variant="label">Zum Start</Txt>
          <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 16 }}>
            {steps.map((st, i) => (
              <View key={i} style={i ? { borderTopWidth: 1, borderTopColor: colors.hairline } : undefined}>
                {st}
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <Text style={{ textAlign: 'center', color: colors.faint, fontFamily: font.serifItalic, fontSize: 16 }}>{line}</Text>

      <CalendarModal visible={pickDate} value={dateKey()} onClose={() => setPickDate(false)} onPick={(v) => { updateSettings({ togetherSince: v }); setPickDate(false); }} />
    </View>
  );
}
