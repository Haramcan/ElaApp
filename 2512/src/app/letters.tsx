import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Envelope } from '../components/Envelope';
import { Button, Txt } from '../components/ui';
import { lettersFor, moodOf, whenOf } from '../lib/letters';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { Letter } from '../lib/types';

/** das Briefregal: "Öffne mich, wenn …" */
export default function Letters() {
  const { data } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const me = data.settings.me;
  const { forMe, fromMe } = lettersFor(data.letters, me);
  const [tab, setTab] = useState<'forMe' | 'fromMe'>('forMe');
  const list = (tab === 'forMe' ? forMe : fromMe).slice().sort((a, b) => (a.openedAt ? 1 : 0) - (b.openedAt ? 1 : 0) || b.createdAt - a.createdAt);
  const cell = (Math.min(width, 520) - 40 - 14) / 2;
  const partner = me ? people[me === 'a' ? 'b' : 'a'] : 'dir';

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 110 }}>
        <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 22, marginTop: -4 }}>Briefe für die Momente, in denen man sich braucht</Text>
        {me ? (
          <View style={{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: 999, padding: 4 }}>
            {(
              [
                ['forMe', `Für mich · ${forMe.length}`],
                ['fromMe', `Von mir · ${fromMe.length}`],
              ] as const
            ).map(([k, label]) => (
              <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center', backgroundColor: tab === k ? colors.text : 'transparent' }}>
                <Text style={{ color: tab === k ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 14 }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Txt variant="small">Tipp: Unter Einstellungen → „Dieses Handy gehört“ festlegen, dann siehst du hier getrennt, was für dich ist.</Txt>
        )}

        {list.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {list.map((l, i) => (
              <Animated.View key={l.id} entering={FadeInDown.delay(60 * i).duration(500)}>
                <Shelf letter={l} width={cell} index={i} mine={tab === 'fromMe'} toName={people[l.to]} />
              </Animated.View>
            ))}
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 10, paddingVertical: 40 }}>
            <Text style={{ fontSize: 42 }}>💌</Text>
            <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 21, textAlign: 'center' }}>{tab === 'forMe' ? 'Noch keine Briefe für dich' : 'Noch keine Briefe geschrieben'}</Text>
            <Txt variant="small" style={{ textAlign: 'center', maxWidth: 290 }}>
              {tab === 'forMe' ? 'Sobald welche kommen, liegen sie hier – du öffnest sie, wann immer es passt.' : `Schreib ${partner} einen Brief für traurige Tage, schlaflose Nächte oder einfach so.`}
            </Txt>
          </View>
        )}
      </ScrollView>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 20 }}>
        <Button title="Brief schreiben" icon="create-outline" onPress={() => router.push('/letter/new')} />
      </View>
    </View>
  );
}

function Shelf({ letter, width, index, mine, toName }: { letter: Letter; width: number; index: number; mine: boolean; toName: string }) {
  const { colors } = useTheme();
  const mood = moodOf(letter);
  const opened = !!letter.openedAt;
  const status = mine ? (opened ? `${toName} hat ihn geöffnet` : 'noch verschlossen') : opened ? 'schon gelesen' : 'noch zu';
  return (
    <Pressable onPress={() => router.push({ pathname: '/letter/[id]', params: { id: letter.id } })} style={({ pressed }) => ({ width, gap: 8, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, alignItems: 'center', gap: 10, minHeight: width * 1.15, justifyContent: 'center' }}>
        <Envelope mood={mood} width={width - 40} open={opened} wiggle={!opened && !mine} index={index} />
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 10.5, letterSpacing: 1.6 }}>ÖFFNE MICH, WENN</Text>
        <Text numberOfLines={2} style={{ color: colors.text, fontFamily: font.handBold, fontSize: 20, textAlign: 'center', lineHeight: 22, marginTop: -6 }}>
          {whenOf(letter)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4 }}>
        <Ionicons name={opened ? 'mail-open-outline' : 'mail-outline'} size={13} color={colors.faint} />
        <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 12 }}>{status}</Text>
      </View>
    </Pressable>
  );
}
