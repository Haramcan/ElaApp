import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { capsuleCountdown, capsuleWhenShort, featuredCapsule } from '../lib/capsule';
import { cue } from '../lib/feedback';
import { usePeople, useStore } from '../lib/store';
import { font, mix, radius, useTheme } from '../lib/theme';
import { CapsuleArt, lookOf } from './CapsuleArt';
import { Sparkles } from './GiftBox';

/** the next time capsule on the home screen – a wrapped present that wiggles once it may be opened */
export function CapsuleCard() {
  const { data } = useStore();
  const people = usePeople();
  const { colors, isDark } = useTheme();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  const f = featuredCapsule(data.capsules, data.settings.me, now);
  if (!f) return null;
  const { c, ready } = f;
  const forLine = c.to ? `für ${people[c.to]}` : 'für euch beide';
  return (
    <Pressable
      onPress={() => {
        cue(ready ? 'chime' : 'tick', ready ? 'medium' : 'select');
        router.push({ pathname: '/capsule/[id]', params: { id: c.id } });
      }}
      style={({ pressed }) => ({ borderRadius: radius.xl, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <LinearGradient
        colors={ready ? [mix(colors.primary, colors.card, 0.28), colors.card] : [colors.card, colors.card]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 14, paddingLeft: 6, paddingRight: 18, borderWidth: ready ? 1.5 : 1, borderColor: ready ? mix(colors.primary, colors.card, 0.6) : colors.hairline, borderRadius: radius.xl, shadowColor: colors.primary, shadowOpacity: ready && !isDark ? 0.18 : 0, shadowRadius: 14 }}
      >
        <View>
          <CapsuleArt look={lookOf(c)} size={72} mode={ready ? 'ready' : 'idle'} />
          {ready ? <Sparkles size={96} /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: ready ? colors.primary : colors.muted, fontFamily: font.sansSemi, fontSize: 10.5, letterSpacing: 1.6 }}>{ready ? 'BEREIT ZUM ÖFFNEN' : 'ZEITKAPSEL'}</Text>
          <Text numberOfLines={2} style={{ color: colors.text, fontFamily: font.serif, fontSize: 20, lineHeight: 25 }}>{c.title}</Text>
          <Text style={{ color: colors.primary, fontFamily: font.hand, fontSize: 20 }}>
            {ready ? `${forLine} – jetzt öffnen ✨` : `${forLine} · ${capsuleCountdown(c, now)}`}
          </Text>
          {!ready ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12 }}>öffnet sich {capsuleWhenShort(c)}</Text> : null}
        </View>
      </LinearGradient>
    </Pressable>
  );
}
