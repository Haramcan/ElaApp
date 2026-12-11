import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, useTheme } from '../lib/theme';
import type { BgPage } from '../lib/types';
import { PageBackground, PaperTexture } from './Background';
import { Rise } from './Motion';
import { Txt } from './ui';

/** tab page with a large serif title */
export function Page({ title, kicker, right, children, bg }: { title: string; kicker?: string; right?: React.ReactNode; children: React.ReactNode; bg?: BgPage }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <PaperTexture />
    {bg ? <PageBackground page={bg} /> : null}
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: 20, paddingBottom: 40, gap: 26 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 4 }}>
          {kicker ? <Txt variant="label">{kicker}</Txt> : null}
          <Txt variant="hero" style={{ fontFamily: font.serif }}>{title}</Txt>
        </View>
        {right}
      </View>
      {React.Children.toArray(children).filter(Boolean).map((c, i) => (
        <Rise key={i} index={i + 1}>
          {c}
        </Rise>
      ))}
    </ScrollView>
    </View>
  );
}

/** titled group of rows on a surface */
export function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: 10 }}>
      {title ? <Txt variant="label">{title}</Txt> : null}
      <View style={{ backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 16 }}>
        {items.map((c, i) => (
          <View key={i} style={i ? { borderTopWidth: 1, borderTopColor: colors.hairline } : undefined}>
            {c}
          </View>
        ))}
      </View>
    </View>
  );
}
