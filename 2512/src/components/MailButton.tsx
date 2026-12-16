import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';

/** Briefkasten-Knopf oben auf der Startseite – mit Zähler für neue Post */
export function MailButton() {
  const { data } = useStore();
  const { colors } = useTheme();
  const me = data.settings.me;
  const n = (data.mails ?? []).filter((m) => !m.readAt && (!me || m.to === me)).length;
  return (
    <Pressable onPress={() => router.push('/mailbox')} hitSlop={8} accessibilityLabel="Briefkasten" style={({ pressed }) => ({ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={n ? 'mail-unread' : 'mail-outline'} size={22} color={n ? colors.primary : colors.text} />
      {n ? (
        <View style={{ position: 'absolute', top: 3, right: 1, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: colors.bg }}>
          <Text style={{ color: '#fff', fontFamily: font.sansSemi, fontSize: 9.5 }}>{n}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
