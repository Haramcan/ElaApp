import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cue } from '../lib/feedback';
import { searchSongs } from '../lib/songSearch';
import { useStore } from '../lib/store';
import { font } from '../lib/theme';
import type { StoryMusic } from '../lib/types';

const same = (a: StoryMusic | undefined, b: StoryMusic) => !!a && (a.file ?? a.url) === (b.file ?? b.url);

/** Lied für die Story: suchen, antippen, hören */
export function StorySongPicker({ value, onChange, onClose }: { value?: StoryMusic; onChange: (m: StoryMusic | undefined) => void; onClose: () => void }) {
  const { data } = useStore();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ q: string; list: StoryMusic[]; error?: boolean } | null>(null);
  const term = q.trim();
  const busy = term.length > 1 && hits?.q !== term;

  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchSongs(term, ctrl.signal).then(
        (list) => setHits({ q: term, list }),
        () => {
          if (!ctrl.signal.aborted) setHits({ q: term, list: [], error: true });
        },
      );
    }, 400);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term]);

  const own: StoryMusic[] = [...(data.songs ?? []), ...(data.settings.music?.own ?? [])].map((t) => ({ title: t.name, file: t.file }));
  const list = term.length > 1 ? (hits?.list ?? []) : own;
  const move = (d: number) => value && onChange({ ...value, start: Math.max(0, (value.start ?? 0) + d) });

  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#161314', paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, paddingHorizontal: 12 }}>
          <Ionicons name="search" size={18} color="rgba(255,255,255,0.6)" />
          <TextInput value={q} onChangeText={setQ} autoFocus autoCorrect={false} placeholder="Lied oder Artist suchen" placeholderTextColor="rgba(255,255,255,0.5)" returnKeyType="search" style={{ flex: 1, minWidth: 0, paddingVertical: 13, color: '#fff', fontFamily: font.sans, fontSize: 16 }} />
        </View>
        <Pressable onPress={onClose} hitSlop={8} style={{ paddingVertical: 10 }}>
          <Text style={{ color: '#fff', fontFamily: font.sansSemi, fontSize: 16 }}>Fertig</Text>
        </Pressable>
      </View>

      {value ? (
        <View style={{ margin: 16, marginBottom: 4, padding: 12, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="musical-notes" size={20} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: '#fff', fontFamily: font.sansSemi, fontSize: 15 }}>{value.title}</Text>
              <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.7)', fontFamily: font.sans, fontSize: 13 }}>{value.artist ?? 'Euer Lied'}</Text>
            </View>
            <Pressable onPress={() => onChange(undefined)} hitSlop={10}>
              <Text style={{ color: '#ffb3c7', fontFamily: font.sansMedium, fontSize: 14.5 }}>Entfernen</Text>
            </Pressable>
          </View>
          {value.file ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Step label="− 10 s" onPress={() => move(-10)} />
              <Text style={{ color: '#fff', fontFamily: font.sans, fontSize: 14 }}>Beginnt bei {Math.floor((value.start ?? 0) / 60)}:{String((value.start ?? 0) % 60).padStart(2, '0')}</Text>
              <Step label="+ 10 s" onPress={() => move(10)} />
            </View>
          ) : null}
        </View>
      ) : null}

      <FlatList
        data={list}
        keyExtractor={(m, n) => `${m.file ?? m.url}${n}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30, gap: 4 }}
        ListHeaderComponent={term.length < 2 && own.length ? <Text style={{ color: 'rgba(255,255,255,0.6)', fontFamily: font.sansMedium, fontSize: 13, marginBottom: 6 }}>Eure Lieder</Text> : undefined}
        ListEmptyComponent={
          busy ? (
            <ActivityIndicator color="#fff" style={{ marginTop: 30 }} />
          ) : (
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontFamily: font.sans, fontSize: 15, textAlign: 'center', marginTop: 30 }}>{term.length < 2 ? 'Tippe den Namen eines Liedes ein.' : hits?.error ? 'Keine Verbindung zur Musiksuche.' : 'Nichts gefunden.'}</Text>
          )
        }
        renderItem={({ item }) => {
          const on = same(value, item);
          return (
            <Pressable
              onPress={() => {
                cue('tick', 'select');
                onChange(item);
              }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 12, backgroundColor: on ? 'rgba(255,255,255,0.14)' : pressed ? 'rgba(255,255,255,0.08)' : 'transparent' })}
            >
              <View style={{ width: 46, height: 46, borderRadius: 8, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                {item.cover ? <Image source={{ uri: item.cover }} style={{ width: 46, height: 46 }} /> : <Ionicons name="musical-note" size={18} color="#fff" />}
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ color: '#fff', fontFamily: font.sansMedium, fontSize: 15 }}>{item.title}</Text>
                {item.artist ? <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.65)', fontFamily: font.sans, fontSize: 13 }}>{item.artist}</Text> : null}
              </View>
              {on ? <Ionicons name="checkmark-circle" size={22} color="#fff" /> : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

function Step({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)', opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: '#fff', fontFamily: font.sansMedium, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}
