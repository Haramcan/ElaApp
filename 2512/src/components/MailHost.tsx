import { router, usePathname } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cue } from '../lib/feedback';
import { usePopupSlot } from '../lib/popups';
import { usePeople, useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';
import { onMainPage } from './HuntHost';
import { Mailbox } from './Mailbox';

/** schon in dieser Sitzung gezeigte Briefe – "Später" fragt erst beim nächsten Start (oder neuer Post) wieder */
const shownThisSession = new Set<string>();

/** neue Post → beim Start (und wenn sie ankommt) kurz der Briefkasten mit Fähnchen */
export function MailHost() {
  const { data } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const me = data.settings.me;
  const w = data.welcome;
  const welcomeDue = !!w && !!w.text.trim() && !w.seenAt && me !== w.from;
  const unread = me ? (data.mails ?? []).filter((m) => m.to === me && !m.readAt) : [];
  const fresh = unread.filter((m) => !shownThisSession.has(m.id));
  const freshKey = fresh.map((m) => m.id).join(',');
  const [open, setOpen] = useState<string[] | null>(null);
  // der Willkommensbrief hat Vorrang; nach der Start-Animation zeigen
  const mainPage = onMainPage(usePathname());
  const turn = usePopupSlot('mail', !!open || (!!freshKey && !welcomeDue && mainPage));

  useEffect(() => {
    if (!freshKey || !turn) return;
    const t = setTimeout(() => {
      freshKey.split(',').forEach((id) => shownThisSession.add(id));
      setOpen(freshKey.split(','));
      cue('pop', 'success');
    }, 0);
    return () => clearTimeout(t);
  }, [freshKey, turn]);

  if (!open || !me) return null;
  const ids = unread.map((m) => m.id);
  const count = ids.length;
  const sender = people[me === 'a' ? 'b' : 'a'];
  const close = () => setOpen(null);
  const read = () => {
    close();
    const newest = unread.slice().sort((a, b) => b.createdAt - a.createdAt)[0];
    if (count === 1 && newest) router.push({ pathname: '/mail/[id]', params: { id: newest.id } });
    else router.push('/mailbox');
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(250)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,12,14,0.45)' }]}>
        <Pressable style={{ flex: 1 }} onPress={close} />
      </Animated.View>
      <Animated.View entering={SlideInDown.springify().damping(16)} exiting={SlideOutDown.duration(250)} style={{ position: 'absolute', left: 14, right: 14, bottom: insets.bottom + 14, backgroundColor: colors.card, borderRadius: 28, padding: 24, alignItems: 'center', gap: 8, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 14 }}>
        <Mailbox size={110} flag color={colors.primary} count={count > 1 ? count : 0} />
        <Text style={{ color: colors.primary, fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2.6, marginTop: 6 }}>DU HAST POST</Text>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 25, textAlign: 'center' }}>{count === 1 ? `Ein Brief von ${sender}` : `${count} Briefe von ${sender}`}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 20 }}>liegt im Briefkasten 📬</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, alignSelf: 'stretch' }}>
          <Pressable onPress={close} style={({ pressed }) => ({ flex: 1, paddingVertical: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.border, alignItems: 'center', opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>Später</Text>
          </Pressable>
          <Pressable onPress={read} style={({ pressed }) => ({ flex: 1.4, paddingVertical: 14, borderRadius: 999, backgroundColor: colors.text, alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
            <Text style={{ color: colors.bg, fontFamily: font.sansSemi, fontSize: 15 }}>Jetzt öffnen ✉️</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}
