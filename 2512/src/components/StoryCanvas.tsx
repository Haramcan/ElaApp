import { Image } from 'expo-image';
import React, { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { photoUri } from '../lib/storage';
import { font } from '../lib/theme';
import type { StoryText } from '../lib/types';

/** Bildfläche 9:16 – auf jedem Handy gleich, damit Texte überall an derselben Stelle sitzen */
export function storyFrame(width: number, height: number, insets: EdgeInsets) {
  const room = height - insets.top;
  const w = Math.min(width, (room * 9) / 16);
  return { w, h: (w * 16) / 9, top: insets.top, left: (width - w) / 2 };
}

/** Hochformat füllt die Fläche, Quer- und Quadratfotos bleiben ganz (dahinter unscharf dasselbe Foto) */
export function StoryPhoto({ name, onReady }: { name: string; onReady?: () => void }) {
  const [wide, setWide] = useState(false);
  const source = { uri: photoUri(name) };
  return (
    <View style={StyleSheet.absoluteFill}>
      {wide ? <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} /> : null}
      <Image
        source={source}
        style={StyleSheet.absoluteFill}
        contentFit={wide ? 'contain' : 'cover'}
        onLoad={(e) => {
          setWide(e.source.width / Math.max(1, e.source.height) > 0.82);
          onReady?.();
        }}
        onError={() => onReady?.()}
      />
    </View>
  );
}

const FACE = { sans: { fontFamily: font.sansSemi, size: 25, line: 32 }, serif: { fontFamily: font.serifMedium, size: 28, line: 35 }, hand: { fontFamily: font.handBold, size: 34, line: 38 } } as const;
/** Schriftfarbe auf farbigem Kasten */
export const onBox = (color: string) => (['#ffffff', '#ffd84d', '#ffb3c7', '#9be8c4'].includes(color.toLowerCase()) ? '#161314' : '#ffffff');

export function textStyle(t: Pick<StoryText, 'font' | 'color' | 'box'>, w: number) {
  const f = FACE[t.font];
  const k = w / 390;
  return {
    fontFamily: f.fontFamily,
    fontSize: f.size * k,
    lineHeight: f.line * k,
    color: t.box ? onBox(t.color) : t.color,
    textAlign: 'center' as const,
    ...(t.box ? {} : { textShadowColor: t.color === '#161314' ? 'transparent' : 'rgba(0,0,0,0.45)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } }),
  };
}

/** der Text selbst, mittig um seinen Punkt */
export function StoryTextBody({ t, w, onLayout }: { t: StoryText; w: number; onLayout?: (e: LayoutChangeEvent) => void }) {
  const k = w / 390;
  return (
    <View onLayout={onLayout} style={{ maxWidth: w * 0.88, paddingHorizontal: 12 * k, paddingVertical: 7 * k, borderRadius: 10 * k, backgroundColor: t.box ? t.color : 'transparent' }}>
      <Text style={textStyle(t, w)} allowFontScaling={false}>
        {t.text}
      </Text>
    </View>
  );
}

/** Rahmen ohne Höhe genau auf dem Mittelpunkt – Drehen und Größe gehen dadurch um die Mitte */
export const textAnchor = (w: number) => ({ position: 'absolute' as const, left: 0, top: 0, width: w, height: 0, alignItems: 'center' as const, justifyContent: 'center' as const });

export function StoryTexts({ list, w, h }: { list: StoryText[]; w: number; h: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {list.map((t) => (
        <View key={t.id} style={[textAnchor(w), { transform: [{ translateX: (t.x - 0.5) * w }, { translateY: t.y * h }, { rotate: `${t.r}rad` }, { scale: t.s }] }]}>
          <StoryTextBody t={t} w={w} />
        </View>
      ))}
    </View>
  );
}
