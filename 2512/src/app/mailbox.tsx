import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Mailbox, Stamp } from '../components/Mailbox';
import { previewWelcome } from '../components/WelcomeHost';
import { Button, Txt } from '../components/ui';
import { usePeople, useStore } from '../lib/store';
import { thumbUri } from '../lib/thumbs';
import { font, radius, useTheme } from '../lib/theme';
import type { Mail } from '../lib/types';

const when = (t: number) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });

/** der Briefkasten: alle Briefe zum Nachlesen, neue zuerst */
export default function MailboxScreen() {
  const { data } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const me = data.settings.me;
  const all = (data.mails ?? []).filter((m) => m.text.trim() || m.photos.length);
  const inbox = all.filter((m) => !me || m.to === me).sort((a, b) => (a.readAt ? 1 : 0) - (b.readAt ? 1 : 0) || b.createdAt - a.createdAt);
  const sent = me ? all.filter((m) => m.from === me).sort((a, b) => b.createdAt - a.createdAt) : [];
  const unread = inbox.filter((m) => !m.readAt).length;
  const [tab, setTab] = useState<'in' | 'out'>('in');
  const list = tab === 'in' ? inbox : sent;
  const w = data.welcome?.text.trim() ? data.welcome : undefined;
  const partner = me ? people[me === 'a' ? 'b' : 'a'] : 'deinen Schatz';

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 110 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Mailbox size={96} flag={unread > 0} color={colors.primary} count={unread} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 24 }}>{unread ? (unread === 1 ? 'Ein neuer Brief!' : `${unread} neue Briefe!`) : 'Briefkasten'}</Text>
            <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 20 }}>{unread ? 'das Fähnchen ist oben 📬' : 'alles gelesen – schreib doch zurück'}</Text>
          </View>
        </View>

        {w ? <WelcomeCard onPress={() => previewWelcome(w)} from={people[w.from]} to={people[w.to]} /> : null}

        {me ? (
          <View style={{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: 999, padding: 4 }}>
            {(
              [
                ['in', `Bekommen · ${inbox.length}`],
                ['out', `Gesendet · ${sent.length}`],
              ] as const
            ).map(([k, label]) => (
              <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center', backgroundColor: tab === k ? colors.text : 'transparent' }}>
                <Text style={{ color: tab === k ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 14 }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {list.length ? (
          <View style={{ gap: 12 }}>
            {list.map((m, i) => (
              <Animated.View key={m.id} entering={FadeInDown.delay(50 * Math.min(i, 8)).duration(450)}>
                <MailRow m={m} name={people[tab === 'in' ? m.from : m.to]} incoming={tab === 'in'} />
              </Animated.View>
            ))}
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 30 }}>
            <Text style={{ fontSize: 38 }}>{tab === 'in' ? '📭' : '✉️'}</Text>
            <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 20, textAlign: 'center' }}>{tab === 'in' ? 'Noch keine Post' : 'Noch nichts verschickt'}</Text>
            <Txt variant="small" style={{ textAlign: 'center', maxWidth: 280 }}>{tab === 'in' ? 'Neue Briefe öffnen sich auch beim Starten der App.' : `Ein paar Zeilen und ein Foto – ${partner} freut sich.`}</Txt>
          </View>
        )}

        <Pressable onPress={() => router.push('/letters')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, opacity: pressed ? 0.8 : 1 })}>
          <Ionicons name="mail-unread-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>Öffne mich, wenn …</Text>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Briefe für besondere Momente – geöffnet, wenn es passt</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.faint} />
        </Pressable>
      </ScrollView>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 20 }}>
        <Button title="Brief schreiben" icon="create-outline" onPress={() => router.push('/mail/new')} />
      </View>
    </View>
  );
}

/** der Willkommensbrief – golden angepinnt, öffnet die Zeremonie nochmal */
function WelcomeCard({ onPress, from, to }: { onPress: () => void; from: string; to: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ borderRadius: radius.lg, overflow: 'hidden', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <LinearGradient colors={['#4a1d2a', '#7a3446', '#b8863b']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,235,200,0.18)', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 22 }}>✨</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#ffe7c2', fontFamily: font.sansSemi, fontSize: 10.5, letterSpacing: 2.4 }}>ANGEPINNT · 25·12</Text>
          <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 19 }}>Der Willkommensbrief</Text>
          <Text style={{ color: 'rgba(255,240,225,0.85)', fontFamily: font.hand, fontSize: 18 }}>
            von {from} für {to} – nochmal öffnen
          </Text>
        </View>
        <Ionicons name="play-circle" size={28} color="#ffe7c2" />
      </LinearGradient>
    </Pressable>
  );
}

function MailRow({ m, name, incoming }: { m: Mail; name: string; incoming: boolean }) {
  const { colors } = useTheme();
  const sealed = incoming && !m.readAt;
  const firstLine = m.text.trim().split('\n')[0];
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/mail/[id]', params: { id: m.id } })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: sealed ? colors.cardAlt : colors.card, borderRadius: radius.lg, padding: 14, transform: [{ scale: pressed ? 0.98 : 1 }], borderWidth: sealed ? 1.5 : 0, borderColor: colors.primary })}
    >
      <Stamp emoji={m.stamp ?? '💌'} size={42} tilt={sealed ? 8 : -4} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 14.5, flex: 1 }} numberOfLines={1}>
            {incoming ? `von ${name}` : `an ${name}`}
          </Text>
          <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 12 }}>{when(m.createdAt)}</Text>
        </View>
        <Text style={{ color: sealed ? colors.primary : colors.muted, fontFamily: font.hand, fontSize: 19 }} numberOfLines={1}>
          {sealed ? 'noch verschlossen – antippen ✉️' : firstLine || 'ein Brief mit Fotos'}
        </Text>
        {!incoming ? <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 11.5 }}>{m.readAt ? `gelesen ✓✓ · ${when(m.readAt)}` : 'zugestellt ✓'}</Text> : null}
      </View>
      {m.photos[0] && !sealed ? <Image source={{ uri: thumbUri(m.photos[0]) }} style={{ width: 46, height: 46, borderRadius: 8 }} contentFit="cover" /> : null}
    </Pressable>
  );
}
