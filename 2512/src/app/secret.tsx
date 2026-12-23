import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, SlideInRight, SlideOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { lovesFor } from '../lib/eggs';
import { cue } from '../lib/feedback';
import { usePeople, useStore } from '../lib/store';
import { font } from '../lib/theme';

const TINTS = ['#f6e3e6', '#fbf0d9', '#e6ecf4', '#e4f0e6', '#efe6f4', '#fde8d8'];
const DEFAULT = ['wie du lachst, wenn du eigentlich ernst bleiben willst', 'dass du da bist', 'jede Kleinigkeit an dir'];

/** die geheime Seite hinter 7× "2512": "Was ich an dir liebe" – Karte für Karte */
export default function SecretPage() {
  const { data } = useStore();
  const people = usePeople();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const me = data.settings.me;
  const set = lovesFor(data, me);
  const loves = set?.loves.length ? set.loves : DEFAULT;
  const from = set ? people[set.from] : me ? people[me === 'a' ? 'b' : 'a'] : '';
  const [i, setI] = useState(-1);
  const W = Math.min(width - 48, 400);

  const next = () => {
    cue('page', 'light');
    setI((x) => (x + 1 > loves.length ? -1 : x + 1));
  };

  return (
    <Pressable onPress={next} style={{ flex: 1 }}>
      <LinearGradient colors={['#2a1218', '#4a1d2a', '#6b2a3a']} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, paddingTop: insets.top + 20 }}>
        {i === -1 ? (
          <Animated.View key="intro" entering={FadeIn.duration(600)} style={{ alignItems: 'center', gap: 12 }}>
            <Text style={{ fontSize: 56 }}>🤫</Text>
            <Text style={{ color: 'rgba(255,220,210,0.8)', fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 3 }}>GEHEIME SEITE</Text>
            <Text style={{ color: '#fff', fontFamily: font.handBold, fontSize: 40, textAlign: 'center', lineHeight: 44 }}>{loves.length} Dinge, die ich an dir liebe</Text>
            {from ? <Text style={{ color: 'rgba(255,235,230,0.8)', fontFamily: font.hand, fontSize: 22 }}>von {from}</Text> : null}
            <Text style={{ color: 'rgba(255,235,230,0.6)', fontFamily: font.sans, fontSize: 13, marginTop: 20 }}>tippen zum Aufdecken</Text>
          </Animated.View>
        ) : i < loves.length ? (
          <Animated.View key={i} entering={SlideInRight.springify().damping(16)} exiting={SlideOutLeft.duration(200)} style={{ width: W, minHeight: W * 0.9, backgroundColor: TINTS[i % TINTS.length], borderRadius: 20, padding: 28, justifyContent: 'center', gap: 14, transform: [{ rotate: `${i % 2 ? 1.5 : -1.5}deg` }], shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, elevation: 12 }}>
            <Text style={{ color: '#c25b6a', fontFamily: font.sansSemi, fontSize: 12, letterSpacing: 2.4 }}>
              {i + 1} / {loves.length}
            </Text>
            <Text style={{ color: '#3b2a26', fontFamily: font.handBold, fontSize: 21 }}>Ich liebe …</Text>
            <Text style={{ color: '#3b2a26', fontFamily: font.hand, fontSize: 32, lineHeight: 38 }}>{loves[i]}</Text>
          </Animated.View>
        ) : (
          <Animated.View key="end" entering={FadeIn.duration(600)} style={{ alignItems: 'center', gap: 14 }}>
            <Text style={{ fontSize: 60 }}>💞</Text>
            <Text style={{ color: '#fff', fontFamily: font.handBold, fontSize: 36, textAlign: 'center' }}>… und dich. Einfach alles.</Text>
            <Pressable onPress={() => router.back()} style={{ marginTop: 16, backgroundColor: '#fbf6ee', borderRadius: 999, paddingHorizontal: 26, paddingVertical: 13 }}>
              <Text style={{ color: '#3b2a26', fontFamily: font.sansSemi, fontSize: 15 }}>Zurück</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
      <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Schließen" style={{ position: 'absolute', top: insets.top + 10, left: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="close" size={22} color="#fff" />
      </Pressable>
    </Pressable>
  );
}
