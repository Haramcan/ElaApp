import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { useStore } from '../lib/store';
import { ACCENTS, font, radius, useTheme } from '../lib/theme';
import type { HomeStyle, NavStyle, Settings } from '../lib/types';
import { Txt } from './ui';

const NAVS: { v: NavStyle; label: string; hint: string }[] = [
  { v: 'leiste', label: 'Leiste', hint: 'Schwebende Leiste' },
  { v: 'mulde', label: 'Mulde', hint: 'Mit Plus in der Mitte' },
  { v: 'dock', label: 'Dock', hint: 'Runde Knöpfe' },
  { v: 'rad', label: 'Rad', hint: 'Nur ein Herz' },
  { v: 'reiter', label: 'Reiter', hint: 'Lesezeichen am Rand' },
];
const HOMES: { v: HomeStyle; label: string; hint: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { v: 'klassisch', label: 'Klassisch', hint: 'Große Fotos untereinander', icon: 'image-outline' },
  { v: 'album', label: 'Album', hint: 'Eingeklebte Polaroids', icon: 'albums-outline' },
  { v: 'faden', label: 'Roter Faden', hint: 'Links & rechts am Faden', icon: 'git-commit-outline' },
];
const PRESETS: { label: string; hand: string; set: Partial<Settings>; bg: string; fg: string }[] = [
  { label: 'Klassisch', hand: 'ruhig & hell', set: { nav: 'leiste', homeStyle: 'klassisch', mode: 'system', palette: 'papier', accent: 'rose' }, bg: '#F6F2EC', fg: '#B4566A' },
  { label: 'Album', hand: 'wie ein Fotobuch', set: { nav: 'reiter', homeStyle: 'album', mode: 'light', palette: 'papier', accent: 'rose' }, bg: '#EFE6D8', fg: '#9B3B45' },
  { label: 'Nacht & Gold', hand: 'dunkel & edel', set: { nav: 'dock', homeStyle: 'klassisch', mode: 'dark', palette: 'nacht', accent: 'gold' }, bg: '#150E13', fg: '#D4B577' },
  { label: 'Roter Faden', hand: 'eure Geschichte', set: { nav: 'mulde', homeStyle: 'faden', mode: 'light', palette: 'papier', accent: 'rot' }, bg: '#F6F2EC', fg: '#9B3B45' },
  { label: 'Herz-Rad', hand: 'nur ein Knopf', set: { nav: 'rad', homeStyle: 'album', mode: 'system', palette: 'papier', accent: 'rose' }, bg: '#F3E4E0', fg: '#B4566A' },
];

/** small drawing of each menu look */
function NavMini({ v, color, ink }: { v: NavStyle; color: string; ink: string }) {
  const base = { position: 'absolute' as const };
  return (
    <View style={{ width: 54, height: 78, borderRadius: 12, borderWidth: 1.5, borderColor: ink, overflow: 'hidden' }}>
      {v === 'leiste' ? <View style={[base, { left: 5, right: 5, bottom: 5, height: 12, borderRadius: 6, backgroundColor: ink, opacity: 0.85 }]} /> : null}
      {v === 'mulde' ? (
        <>
          <View style={[base, { left: 0, right: 0, bottom: 0, height: 13, backgroundColor: ink, opacity: 0.85 }]} />
          <View style={[base, { left: 19, bottom: 7, width: 16, height: 16, borderRadius: 8, backgroundColor: color }]} />
        </>
      ) : null}
      {v === 'dock' ? (
        <View style={[base, { left: 6, right: 6, bottom: 6, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }]}>
          <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: ink }} />
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} />
          <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: ink }} />
        </View>
      ) : null}
      {v === 'rad' ? (
        <>
          {[-150, -110, -70, -30].map((a) => (
            <View key={a} style={[base, { left: 27 - 4 + Math.cos((a * Math.PI) / 180) * 17, bottom: 12 - 4 - Math.sin((a * Math.PI) / 180) * 17, width: 8, height: 8, borderRadius: 4, backgroundColor: color, opacity: 0.6 }]} />
          ))}
          <View style={[base, { left: 20, bottom: 6, width: 14, height: 14, borderRadius: 7, backgroundColor: color }]} />
        </>
      ) : null}
      {v === 'reiter' ? [0, 1, 2, 3].map((i) => <View key={i} style={[base, { right: 0, top: 16 + i * 12, width: i === 0 ? 12 : 9, height: 9, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, backgroundColor: i === 0 ? color : ink, opacity: i === 0 ? 1 : 0.5 }]} />) : null}
    </View>
  );
}

/** "Stil" in Aussehen: one-tap presets, menu look, home layout, night background */
export function StylePicker() {
  const { data, updateSettings } = useStore();
  const { colors } = useTheme();
  const s = data.settings;
  const nav = s.nav ?? 'leiste';
  const home = s.homeStyle ?? 'klassisch';
  return (
    <View style={{ gap: 22 }}>
      <View style={{ gap: 10 }}>
        <Txt variant="label">Vorlagen – ein Tipp, alles passt zusammen</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 10 }}>
          {PRESETS.map((p) => {
            const on = Object.entries(p.set).every(([k, v]) => (s as Record<string, unknown>)[k] === v);
            return (
              <Pressable key={p.label} onPress={() => updateSettings(p.set)} style={({ pressed }) => ({ width: 128, height: 112, borderRadius: radius.lg, backgroundColor: p.bg, padding: 12, justifyContent: 'flex-end', borderWidth: 2, borderColor: on ? colors.primary : 'rgba(0,0,0,0.06)', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <Ionicons name="heart" size={16} color={p.fg} style={{ position: 'absolute', top: 12, left: 12 }} />
                <Text style={{ fontFamily: font.serif, fontSize: 17, color: p.bg === '#150E13' ? '#F3E3C4' : '#221D1E' }}>{p.label}</Text>
                <Text style={{ fontFamily: font.hand, fontSize: 17, color: p.fg, marginTop: -2 }}>{p.hand}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="label">Menü</Txt>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {NAVS.map((n) => {
            const on = nav === n.v;
            return (
              <Pressable key={n.v} onPress={() => updateSettings({ nav: n.v })} style={{ alignItems: 'center', gap: 6, width: '19%' }}>
                <View style={{ padding: 4, borderRadius: 16, borderWidth: 2, borderColor: on ? colors.primary : 'transparent' }}>
                  <NavMini v={n.v} color={colors.primary} ink={on ? colors.text : colors.faint} />
                </View>
                <Text style={{ fontFamily: on ? font.sansSemi : font.sansMedium, fontSize: 12, color: on ? colors.text : colors.muted }}>{n.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Txt variant="small">{NAVS.find((n) => n.v === nav)?.hint}{nav === 'rad' ? ' – antippen, dann fächert sich das Menü im Halbkreis auf.' : nav === 'mulde' || nav === 'dock' || nav === 'reiter' ? ' – das Plus legt direkt eine neue Erinnerung an.' : ''}</Txt>
        {nav === 'leiste' || nav === 'mulde' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>Beschriftung unter den Symbolen</Text>
            <Switch value={s.navLabels !== false} onValueChange={(v) => updateSettings({ navLabels: v })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
          </View>
        ) : null}
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="label">Startseite</Txt>
        {HOMES.map((h) => {
          const on = home === h.v;
          return (
            <Pressable key={h.v} onPress={() => updateSettings({ homeStyle: h.v })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1.5, borderColor: on ? colors.text : 'transparent' }}>
              <Ionicons name={h.icon} size={20} color={on ? colors.primary : colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{h.label}</Text>
                <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{h.hint}</Text>
              </View>
              {on ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="label">Dunkler Modus</Txt>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {([['papier', 'Neutral', '#161314'], ['nacht', 'Nacht (Aubergine)', '#150E13']] as const).map(([v, label, c]) => {
            const on = (s.palette ?? 'papier') === v;
            return (
              <Pressable key={v} onPress={() => updateSettings({ palette: v })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1.5, borderColor: on ? colors.text : 'transparent' }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: v === 'nacht' ? '#2D1F28' : c, borderWidth: 2, borderColor: v === 'nacht' ? '#D4B577' : '#555' }} />
                <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13.5, flexShrink: 1 }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Txt variant="small">Gilt, wenn oben „Dunkel“ gewählt ist (oder das Handy dunkel ist). Am schönsten mit der Farbe {ACCENTS.find((a) => a.key === 'gold')?.label}.</Txt>
      </View>
    </View>
  );
}
