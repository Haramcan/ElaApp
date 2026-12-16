import { Image } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { photoUri } from '../lib/storage';
import { font } from '../lib/theme';
import { VoicePlayer } from './Voice';

export const PAPER = '#fbf6ee';
export const INK = '#3b2a26';
export const ROSE = '#c25b6a';

/**
 * Ein Brief auf Papier: Polaroid, Handschrift (schreibt sich auf Wunsch Buchstabe für Buchstabe),
 * Sprachnachricht und Unterschrift. Antippen zeigt sofort alles.
 */
export function LetterPaper({ heading, text, photo, more, voice, voiceSec, sign, width, write = true, accent = ROSE, onDone }: { heading?: string; text: string; photo?: string; /** weitere Fotos als kleine Polaroids unter dem Text */ more?: string[]; voice?: string; voiceSec?: number; sign?: string; width: number; write?: boolean; accent?: string; onDone?: () => void }) {
  const body = text.trim();
  const [shown, setShown] = useState(write ? 0 : body.length);
  const done = shown >= body.length;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!write) return;
    const step = Math.max(1, Math.round(body.length / 260)); // lange Briefe schreiben sich schneller
    timer.current = setInterval(() => {
      setShown((n) => {
        const next = Math.min(body.length, n + step);
        if (next >= body.length && timer.current) clearInterval(timer.current);
        return next;
      });
    }, 32);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [body, write]);

  useEffect(() => {
    if (done) doneRef.current?.();
  }, [done]);

  return (
    <Pressable onPress={() => setShown(body.length)} disabled={done}>
      <Animated.View entering={FadeInDown.duration(900).springify().damping(16)} style={[styles.paper, { width }]}>
        {photo ? (
          <Animated.View entering={FadeIn.delay(400).duration(800)} style={styles.polaroid}>
            <Image source={{ uri: photoUri(photo) }} style={{ width: width * 0.62, height: width * 0.62 }} contentFit="cover" transition={400} />
          </Animated.View>
        ) : null}
        {heading ? <Text style={[styles.heading, { color: accent }]}>{heading}</Text> : null}
        <Text style={styles.letter}>
          {body.slice(0, shown)}
          <Text style={{ opacity: 0 }}>{body.slice(shown)}</Text>
        </Text>
        {done ? (
          <Animated.View entering={FadeIn.duration(700)} style={{ gap: 14, marginTop: 6 }}>
            {more?.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginVertical: 4 }}>
                {more.map((p, i) => (
                  <View key={p} style={[styles.small, { transform: [{ rotate: `${i % 2 ? 3 : -2.5}deg` }] }]}>
                    <Image source={{ uri: photoUri(p) }} style={{ width: width * 0.36, height: width * 0.36 }} contentFit="cover" transition={300} />
                  </View>
                ))}
              </View>
            ) : null}
            {voice ? <VoicePlayer name={voice} sec={voiceSec} tint={accent} /> : null}
            {sign ? <Text style={[styles.letter, { textAlign: 'right' }]}>— {sign} ♥</Text> : null}
          </Animated.View>
        ) : (
          <Text style={styles.tapHint}>tippen zum Weiterlesen</Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: PAPER, borderRadius: 6, paddingHorizontal: 26, paddingVertical: 28, gap: 12, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 14 }, elevation: 12 },
  polaroid: { alignSelf: 'center', backgroundColor: '#fff', padding: 10, paddingBottom: 30, transform: [{ rotate: '-3deg' }], shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4, marginBottom: 8 },
  small: { backgroundColor: '#fff', padding: 6, paddingBottom: 18, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  heading: { fontFamily: font.handBold, fontSize: 30 },
  letter: { color: INK, fontFamily: font.hand, fontSize: 25, lineHeight: 31 },
  tapHint: { color: '#b4a49c', fontFamily: font.sans, fontSize: 12, textAlign: 'center', marginTop: 4 },
});
