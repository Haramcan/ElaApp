import Ionicons from '@expo/vector-icons/Ionicons';
import { File } from 'expo-file-system';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, Switch, Text, View } from 'react-native';

import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { cue, feel } from '../lib/feedback';
import { next, playTrack, previewVolume, previous, subscribeMusic, type MusicState } from '../lib/music';
import { deleteMedia, storeMedia, uid } from '../lib/storage';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import type { MusicSettings as Music, Track } from '../lib/types';
import { Txt } from './ui';

const MAX_SHARED = 3;

async function pickSong(): Promise<Track | null> {
  if (Platform.OS === 'web') throw new Error('Lieder auswählen geht nur in der App auf dem Handy.');
  const res = await File.pickFileAsync({ mimeTypes: ['audio/*'] });
  if (res.canceled || !res.result) return null;
  const file = await storeMedia(res.result.uri, 'audio');
  const raw = res.result.name ?? 'Lied';
  return { id: uid('t_'), name: raw.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Lied', file, addedAt: Date.now() };
}

/** a real slider: drag or tap anywhere on the track; the music follows live while dragging */
function VolumeSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const pos = useSharedValue(value);
  const width = useSharedValue(0);
  const dragging = useSharedValue(0);
  useEffect(() => {
    if (!dragging.get()) pos.set(value);
  }, [value, pos, dragging]);
  const live = (v: number) => previewVolume(v);
  const commit = (v: number) => {
    onChange(Math.round(v * 1000) / 1000);
    feel('select');
  };
  const at = (x: number) => {
    'worklet';
    return Math.min(1, Math.max(0, x / Math.max(1, width.get())));
  };
  const pan = Gesture.Pan()
    .activeOffsetX([-4, 4])
    .failOffsetY([-14, 14])
    .onBegin((e) => {
      dragging.set(1);
      pos.set(at(e.x));
      scheduleOnRN(live, pos.get());
    })
    .onUpdate((e) => {
      pos.set(at(e.x));
      scheduleOnRN(live, pos.get());
    })
    .onFinalize(() => {
      dragging.set(0);
      scheduleOnRN(commit, pos.get());
    });
  const fill = useAnimatedStyle(() => ({ width: pos.get() * width.get() }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: pos.get() * width.get() - 13 }, { scale: dragging.get() ? withSpring(1.25) : withSpring(1) }] }));
  const pct = Math.round(value * 100);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Ionicons name="volume-mute-outline" size={18} color={colors.muted} />
        <GestureDetector gesture={pan}>
          <View
            onLayout={(e) => {
              setW(e.nativeEvent.layout.width);
              width.set(e.nativeEvent.layout.width);
            }}
            style={{ flex: 1, height: 36, justifyContent: 'center' }}
          >
            <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
              <Animated.View style={[{ height: 6, backgroundColor: colors.primary }, fill]} />
            </View>
            {w ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', borderWidth: 2, borderColor: colors.primary, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 }, knob]} /> : null}
          </View>
        </GestureDetector>
        <Ionicons name="volume-high-outline" size={18} color={colors.muted} />
      </View>
      <Text style={{ alignSelf: 'center', color: colors.muted, fontFamily: font.sans, fontSize: 12 }}>{pct === 0 ? 'Aus' : pct < 25 ? 'Ganz leise' : pct < 50 ? 'Leise' : pct < 75 ? 'Mittel' : pct < 95 ? 'Laut' : 'Voll'}</Text>
    </View>
  );
}

function SongRow({ t, playing, onPlay, onRemove }: { t: Track; playing: boolean; onPlay: () => void; onRemove: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      <Pressable onPress={onPlay} hitSlop={6} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: playing ? colors.primary : colors.cardAlt }}>
        <Ionicons name={playing ? 'musical-notes' : 'play'} size={15} color={playing ? '#fff' : colors.text} style={playing ? undefined : { marginLeft: 2 }} />
      </Pressable>
      <Text numberOfLines={1} style={{ flex: 1, color: colors.text, fontFamily: playing ? font.sansSemi : font.sans, fontSize: 15 }}>{t.name}</Text>
      <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel="Entfernen">
        <Ionicons name="close" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}

/** "Musik" in Aussehen */
export function MusicSettings() {
  const { data, updateSettings, addSong, removeSong } = useStore();
  const { colors } = useTheme();
  const m: Music = data.settings.music ?? {};
  const set = (patch: Partial<Music>) => updateSettings({ music: { ...m, ...patch } });
  const shared = data.songs ?? [];
  const own = m.own ?? [];
  const [now, setNow] = useState<MusicState>({ playing: false });
  const [busy, setBusy] = useState(false);
  useEffect(() => subscribeMusic(setNow), []);

  const add = async (where: 'shared' | 'own') => {
    try {
      setBusy(true);
      const t = await pickSong();
      if (!t) return;
      if (where === 'shared') addSong(t);
      else set({ own: [...own, t] });
      if (!m.enabled) set({ enabled: true, ...(where === 'own' ? { own: [...own, t] } : {}) });
      cue('heart', 'success');
    } catch (e) {
      Alert.alert('Lied', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const removeOwn = (t: Track) => {
    // steckt das Lied noch in einer Story, bleibt die Datei
    if (!data.memories.some((x) => x.storyMusic?.file === t.file)) deleteMedia(t.file, 'audio');
    set({ own: own.filter((x) => x.id !== t.id) });
  };

  const card = { backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 6 } as const;

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }}>Musik im Hintergrund</Text>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Leise, solange die App offen ist</Text>
        </View>
        <Switch value={!!m.enabled} onValueChange={(enabled) => set({ enabled })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
      </View>

      {m.enabled ? (
        <>
          <VolumeSlider value={m.volume ?? 0.55} onChange={(volume) => set({ volume })} />
          {now.track ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.cardAlt }}>
              <Ionicons name="musical-notes" size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 11.5 }}>Gerade läuft</Text>
                <Text numberOfLines={1} style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 14.5 }}>{now.track.name}</Text>
              </View>
              <Pressable onPress={previous} hitSlop={8} accessibilityLabel="Vorheriges Lied"><Ionicons name="play-skip-back" size={18} color={colors.text} /></Pressable>
              <Pressable onPress={next} hitSlop={8} accessibilityLabel="Nächstes Lied"><Ionicons name="play-skip-forward" size={18} color={colors.text} /></Pressable>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>Zufällige Reihenfolge</Text>
            <Switch value={!!m.shuffle} onValueChange={(shuffle) => set({ shuffle })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
          </View>
        </>
      ) : null}

      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Txt variant="label">Unsere Lieder</Txt>
          <Text style={{ color: colors.primary, fontFamily: font.hand, fontSize: 18 }}>für euch beide</Text>
        </View>
        <View style={card}>
          {shared.map((t, i) => (
            <View key={t.id} style={i ? { borderTopWidth: 1, borderTopColor: colors.hairline } : undefined}>
              <SongRow t={t} playing={now.playing && now.track?.id === t.id} onPlay={() => { if (!m.enabled) set({ enabled: true }); setTimeout(() => playTrack(t.id), 80); }} onRemove={() => Alert.alert('Lied entfernen?', `„${t.name}“ wird bei euch beiden entfernt (nach dem nächsten Abgleich).`, [{ text: 'Abbrechen', style: 'cancel' }, { text: 'Entfernen', style: 'destructive', onPress: () => removeSong(t.id) }])} />
            </View>
          ))}
          {shared.length < MAX_SHARED ? (
            <Pressable onPress={() => void add('shared')} disabled={busy} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: shared.length ? 1 : 0, borderTopColor: colors.hairline }}>
              <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
              <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{busy ? 'Wird geladen …' : `Lied hinzufügen (${shared.length}/${MAX_SHARED})`}</Text>
            </Pressable>
          ) : null}
        </View>
        <Txt variant="small">Diese Lieder kommen beim Abgleich (WLAN oder WhatsApp) auch auf das andere Handy.</Txt>
        {shared.length ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ flex: 1, color: colors.text, fontFamily: font.sans, fontSize: 14 }}>Auf diesem Handy mitspielen</Text>
            <Switch value={!m.skipShared} onValueChange={(v) => set({ skipShared: !v })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
          </View>
        ) : null}
      </View>

      <View style={{ gap: 6 }}>
        <Txt variant="label">Nur auf diesem Handy</Txt>
        <View style={card}>
          {own.map((t, i) => (
            <View key={t.id} style={i ? { borderTopWidth: 1, borderTopColor: colors.hairline } : undefined}>
              <SongRow t={t} playing={now.playing && now.track?.id === t.id} onPlay={() => { if (!m.enabled) set({ enabled: true }); setTimeout(() => playTrack(t.id), 80); }} onRemove={() => removeOwn(t)} />
            </View>
          ))}
          <Pressable onPress={() => void add('own')} disabled={busy} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: own.length ? 1 : 0, borderTopColor: colors.hairline }}>
            <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
            <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{busy ? 'Wird geladen …' : 'Eigenes Lied hinzufügen'}</Text>
          </Pressable>
        </View>
        <Txt variant="small">MP3 oder M4A vom Handy, z. B. aus „Dateien“ oder „Downloads“. Bei Sprachnachrichten und Videos wird die Musik automatisch leiser.</Txt>
      </View>
    </View>
  );
}
