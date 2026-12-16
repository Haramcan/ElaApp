import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '../components/ui';
import { eggAlbum } from '../lib/eggs';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';

/** Sammelalbum der Geheimnisse – gefundene bunt, fehlende als Fragezeichen mit kleinem Rätsel-Tipp */
export default function Eggs() {
  const { data } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const me = data.settings.me;
  const { items, found } = eggAlbum(data, me);
  const partner = me ? people[me === 'a' ? 'b' : 'a'] : 'deinen Schatz';
  const pct = items.length ? found / items.length : 0;

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 40 }}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Text style={{ fontSize: 48 }}>🥚</Text>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 26 }}>
          {found} von {items.length} entdeckt
        </Text>
        <View style={{ width: 200, height: 6, borderRadius: 3, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
          <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: colors.primary }} />
        </View>
        <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 20, textAlign: 'center' }}>In der App sind Geheimnisse versteckt. Findest du alle?</Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {items.map((it, i) => (
          <Animated.View key={it.key} entering={FadeInDown.delay(40 * i).duration(400)} style={{ width: '47.5%' }}>
            <View style={{ backgroundColor: it.foundAt ? colors.card : colors.cardAlt, borderRadius: radius.lg, padding: 14, gap: 6, minHeight: 130, borderWidth: it.foundAt ? 1.5 : 0, borderColor: colors.primary }}>
              <Text style={{ fontSize: 30, opacity: it.foundAt ? 1 : 0.35 }}>{it.foundAt ? it.emoji : '❔'}</Text>
              <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 14 }}>{it.foundAt ? it.title : '???'}</Text>
              <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 17, lineHeight: 19 }}>{it.foundAt ? `entdeckt am ${new Date(it.foundAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}` : it.clue}</Text>
            </View>
          </Animated.View>
        ))}
      </View>

      <Pressable onPress={() => router.push('/egg-edit')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, opacity: pressed ? 0.8 : 1 })}>
        <Ionicons name="sparkles-outline" size={22} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>Geheimnisse für {partner} verstecken</Text>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Geheimwörter, „Was ich an dir liebe“, Meilenstein-Briefe</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.faint} />
      </Pressable>
      <Txt variant="small" style={{ textAlign: 'center' }}>Was der andere versteckt hat, siehst du hier nie im Klartext – nur, wenn du es findest.</Txt>
    </ScrollView>
  );
}
