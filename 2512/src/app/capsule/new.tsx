import Ionicons from '@expo/vector-icons/Ionicons';
import { CapsuleArt, LOOKS, randomLook } from '../../components/CapsuleArt';
import { cue } from '../../lib/feedback';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../../components/DatePicker';
import { Button, Chip, Field, Txt } from '../../components/ui';
import { dateKey, nextAnniversary } from '../../lib/date';
import { addPhotos, deletePhoto, photoUri } from '../../lib/storage';
import { usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { CapsuleLook, Person } from '../../lib/types';
import { useUnsaved } from '../../lib/unsaved';

function addDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
const two = (n: number) => String(n).padStart(2, '0');
/** now + h hours, minutes rounded up to the next quarter */
function inHours(h: number): { date: string; time: string } {
  const d = new Date(Date.now() + h * 3600000);
  const q = Math.ceil(d.getMinutes() / 15) * 15;
  d.setMinutes(q, 0, 0);
  return { date: dateKey(d), time: `${two(d.getHours())}:${two(d.getMinutes())}` };
}
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 15, 30, 45];

export default function NewCapsule() {
  const { data, addCapsule } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [openAt, setOpenAt] = useState(addDays(365));
  const [openTime, setOpenTime] = useState<string | undefined>();
  const [from, setFrom] = useState<Person | undefined>(data.settings.me);
  const [to, setTo] = useState<Person | undefined>();
  const [look, setLook] = useState<CapsuleLook | 'zufall'>('zufall');
  const [photos, setPhotos] = useState<string[]>([]);
  const saved = useRef(false);
  const allowLeave = useUnsaved('Zeitkapsel verwerfen?', [title, message, photos]);
  const photosRef = useRef<string[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => { if (!saved.current) photosRef.current.forEach(deletePhoto); }, []);

  const presets: { label: string; date: string; time?: string }[] = [
    { label: 'In 1 Stunde', ...inHours(1) },
    { label: 'Heute Abend', date: dateKey(), time: '20:00' },
    { label: 'In 1 Woche', date: addDays(7) },
    { label: 'In 1 Monat', date: addDays(30) },
    { label: 'In 6 Monaten', date: addDays(182) },
    { label: 'In 1 Jahr', date: addDays(365) },
    ...(data.settings.togetherSince ? [{ label: 'Nächster Jahrestag', date: nextAnniversary(data.settings.togetherSince).date }] : []),
  ];

  const pick = async (source: 'camera' | 'library') => {
    try {
      const names = await addPhotos(source);
      setPhotos((p) => [...p, ...names]);
    } catch (e) {
      Alert.alert('Fotos', e instanceof Error ? e.message : String(e));
    }
  };

  const save = () => {
    if (!title.trim() || (!message.trim() && !photos.length)) {
      const msg = 'Bitte einen Titel und eine Nachricht oder ein Foto hinzufügen.';
      if (Platform.OS === 'web') (globalThis as any).alert?.(msg);
      else Alert.alert('Zeitkapsel', msg);
      return;
    }
    const [h, m] = (openTime ?? '00:00').split(':').map(Number);
    const opens = new Date(Number(openAt.slice(0, 4)), Number(openAt.slice(5, 7)) - 1, Number(openAt.slice(8, 10)), openTime ? h : 0, openTime ? m : 0);
    if (opens.getTime() <= Date.now() + 60000) {
      const msg = 'Der Zeitpunkt muss in der Zukunft liegen.';
      if (Platform.OS === 'web') (globalThis as any).alert?.(msg);
      else Alert.alert('Zeitkapsel', msg);
      return;
    }
    addCapsule({ title: title.trim(), message: message.trim() || undefined, photos, openAt, openTime, from, to, look: look === 'zufall' ? randomLook() : look });
    cue('page', 'success');
    saved.current = true;
    allowLeave();
    router.back();
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Field label="Titel" value={title} onChangeText={setTitle} placeholder="z. B. Für unseren 2. Jahrestag" icon="gift-outline" />
      <Field label="Nachricht" value={message} onChangeText={setMessage} multiline placeholder="Was möchtest du eurem Zukunfts-Ich sagen?" icon="mail-outline" />
      <View style={{ gap: 8 }}>
        <Txt variant="label">Fotos (optional)</Txt>
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          {photos.map((p) => (
            <Pressable key={p} onPress={() => { deletePhoto(p); setPhotos((x) => x.filter((y) => y !== p)); }}>
              <Image source={{ uri: photoUri(p) }} style={{ width: 80, height: 100, borderRadius: radius.sm }} />
              <View style={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 10 }}>
                <Ionicons name="close" size={16} color="#fff" />
              </View>
            </Pressable>
          ))}
          {Platform.OS !== 'web' ? (
            <Pressable onPress={() => void pick('camera')} style={{ width: 80, height: 100, borderRadius: radius.sm, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.primarySoft }}>
              <Ionicons name="camera" size={24} color={colors.primary} />
              <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 11 }}>Kamera</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => void pick('library')} style={{ width: 80, height: 100, borderRadius: radius.sm, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.primarySoft }}>
            <Ionicons name="images" size={24} color={colors.primary} />
            <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 11 }}>Galerie</Text>
          </Pressable>
        </ScrollView>
      </View>
      <View style={{ gap: 8 }}>
        <Txt variant="label">Öffnet sich am</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {presets.map((p) => (
            <Chip key={p.label} label={p.label} active={openAt === p.date && openTime === p.time} onPress={() => { setOpenAt(p.date); setOpenTime(p.time); }} />
          ))}
        </View>
        <DateField label="" value={openAt} onChange={(v) => v && setOpenAt(v >= dateKey() ? v : addDays(1))} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name="time-outline" size={18} color={colors.muted} />
          <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{openTime ? `Um ${openTime} Uhr` : 'Ab Mitternacht'}</Text>
          <Pressable onPress={() => setOpenTime(openTime ? undefined : '20:00')} hitSlop={8}>
            <Text style={{ color: colors.primary, fontFamily: font.sansSemi, fontSize: 14 }}>{openTime ? 'Ohne Uhrzeit' : 'Uhrzeit wählen'}</Text>
          </Pressable>
        </View>
        {openTime ? (
          <View style={{ gap: 8 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {HOURS.map((h) => {
                const on = Number(openTime.slice(0, 2)) === h;
                return (
                  <Pressable key={h} onPress={() => setOpenTime(`${two(h)}:${openTime.slice(3)}`)} style={{ minWidth: 44, alignItems: 'center', paddingVertical: 9, borderRadius: radius.sm, backgroundColor: on ? colors.text : colors.card }}>
                    <Text style={{ color: on ? colors.bg : colors.text, fontFamily: font.sansSemi, fontSize: 14 }}>{two(h)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {MINUTES.map((m) => {
                const on = Number(openTime.slice(3)) === m;
                return (
                  <Pressable key={m} onPress={() => setOpenTime(`${openTime.slice(0, 2)}:${two(m)}`)} style={{ flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.sm, backgroundColor: on ? colors.text : colors.card }}>
                    <Text style={{ color: on ? colors.bg : colors.text, fontFamily: font.sansSemi, fontSize: 14 }}>:{two(m)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
      <View style={{ gap: 8 }}>
        <Txt variant="label">Von</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['a', 'b'] as Person[]).map((p) => (
            <Chip key={p} label={people[p]} active={from === p} onPress={() => setFrom(from === p ? undefined : p)} />
          ))}
          <Chip label="Von uns beiden" active={!from} onPress={() => setFrom(undefined)} />
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Txt variant="label">Für</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['a', 'b'] as Person[]).map((p) => (
            <Chip key={p} label={people[p]} active={to === p} onPress={() => setTo(to === p ? undefined : p)} />
          ))}
          <Chip label="Für uns beide" active={!to} onPress={() => setTo(undefined)} />
        </View>
        <Txt variant="small">{to ? `Nur ${people[to]} kann sie öffnen – auf dem eigenen Handy. Eine kleine Überraschung 💌` : 'Ihr könnt sie beide öffnen.'}</Txt>
      </View>
      <View style={{ gap: 8 }}>
        <Txt variant="label">Hülle</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[{ v: 'zufall' as const, label: 'Überrasch mich' }, ...LOOKS].map((l) => {
            const on = look === l.v;
            return (
              <Pressable key={l.v} onPress={() => setLook(l.v)} style={{ width: 96, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1.5, borderColor: on ? colors.text : 'transparent' }}>
                <View style={{ height: 76, alignItems: 'center', justifyContent: 'center' }}>
                  {l.v === 'zufall' ? <Ionicons name="dice-outline" size={34} color={colors.primary} /> : <CapsuleArt look={l.v} size={54} />}
                </View>
                <Text numberOfLines={1} style={{ color: on ? colors.text : colors.muted, fontFamily: on ? font.sansSemi : font.sansMedium, fontSize: 12 }}>{l.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Ionicons name="lock-closed" size={16} color={colors.muted} />
        <Text style={{ fontFamily: font.sans, flex: 1, color: colors.muted, fontSize: 13 }}>Nach dem Verschließen ist der Inhalt bis zu diesem Zeitpunkt nicht mehr sichtbar.</Text>
      </View>
      <Button title="Zeitkapsel verschließen" icon="lock-closed" onPress={save} />
    </ScrollView>
  );
}
