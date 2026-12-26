import Ionicons from '@expo/vector-icons/Ionicons';
import { duckMusic, hearAloud, muteForRecording } from '../lib/music';
import { RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, Text, View } from 'react-native';

import { audioUri, storeMedia } from '../lib/storage';
import { font, radius, useTheme } from '../lib/theme';
import { ensurePermission } from '../lib/permissions';

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function notify(msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(msg);
  else Alert.alert('Sprachnachricht', msg);
}

/** records a voice note and hands back the stored file name */
export function VoiceRecorder({ onDone }: { onDone: (name: string, sec: number) => void }) {
  const { colors } = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    try {
      if (!(await ensurePermission('mikrofon'))) return;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      muteForRecording(true);
      recorder.record();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Aufnahme nicht möglich.');
    }
  };

  const stop = async () => {
    try {
      setBusy(true);
      const sec = Math.max(1, Math.round((state.durationMillis ?? 0) / 1000));
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!recorder.uri) throw new Error('Die Aufnahme ist leer.');
      onDone(await storeMedia(recorder.uri, 'audio'), sec);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Aufnahme konnte nicht gespeichert werden.');
    } finally {
      muteForRecording(false);
      setBusy(false);
    }
  };
  // Bildschirm verlassen während der Aufnahme: Musik wieder an
  useEffect(() => () => muteForRecording(false), []);

  const rec = state.isRecording;
  return (
    <Pressable
      onPress={() => void (rec ? stop() : start())}
      disabled={busy}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: rec ? colors.danger : colors.bg, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, opacity: pressed || busy ? 0.75 : 1 })}
    >
      <Ionicons name={rec ? 'stop-circle' : 'mic-outline'} size={20} color={rec ? '#fff' : colors.text} />
      <Text style={{ flex: 1, color: rec ? '#fff' : colors.text, fontFamily: font.sansMedium }}>{rec ? `Aufnahme läuft … ${fmt((state.durationMillis ?? 0) / 1000)} – zum Beenden tippen` : 'Sprachnachricht aufnehmen'}</Text>
    </Pressable>
  );
}

/** play / pause button for a stored voice note */
export function VoicePlayer({ name, sec, onDelete, tint }: { name: string; sec?: number; onDelete?: () => void; tint?: string }) {
  const { colors } = useTheme();
  const player = useAudioPlayer(audioUri(name));
  const status = useAudioPlayerStatus(player);
  const total = status.duration || sec || 0;
  const progress = total ? Math.min(1, status.currentTime / total) : 0;
  const color = tint ?? colors.text;
  // background music steps back while the voice note plays
  useEffect(() => {
    if (!status.playing) return;
    duckMusic(true);
    return () => {
      duckMusic(false);
      hearAloud(false);
    };
  }, [status.playing]);

  const toggle = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    hearAloud(true);
    if (status.didJustFinish || (total && status.currentTime >= total - 0.05)) void player.seekTo(0);
    player.play();
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 8 }}>
      <Pressable onPress={toggle} hitSlop={6} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={status.playing ? 'pause' : 'play'} size={16} color={colors.bg} style={status.playing ? undefined : { marginLeft: 2 }} />
      </Pressable>
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
          <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: color }} />
        </View>
        <Text style={{ fontFamily: font.sans, color: colors.muted, fontSize: 12 }}>{status.playing || status.currentTime > 0 ? `${fmt(status.currentTime)} / ${fmt(total)}` : `Sprachnachricht · ${fmt(total)}`}</Text>
      </View>
      {onDelete ? (
        <Pressable onPress={onDelete} hitSlop={8}>
          <Ionicons name="trash-outline" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}
