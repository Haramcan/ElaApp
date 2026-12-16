import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HtmlView, type HtmlViewHandle } from '../../components/HtmlView';
import { IconButton } from '../../components/ui';
import { dateKey, formatShort } from '../../lib/date';
import { reverseGeocode, searchPlaces, useGeocodeIdeas, type Place } from '../../lib/geo';
import { listInfo } from '../../lib/ideas';
import { buildMapHtml, type MapPin } from '../../lib/mapHtml';
import { useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { BucketList, GeoPoint } from '../../lib/types';
import { revealEgg } from '../../components/EggOverlay';
import { matchExtra, placeKeys } from '../../lib/eggs';

export default function MapScreen() {
  const params = useLocalSearchParams<{ focus?: string }>();
  const { data, addIdeas, findEgg } = useStore();
  // für das Easter Egg "geheimer Ort" – aktuelle Daten im Callback
  const eggRef = useRef({ data, findEgg });
  useEffect(() => {
    eggRef.current = { data, findEgg };
  }, [data, findEgg]);
  const web = useRef<HtmlViewHandle>(null);
  const naming = useRef<Promise<string | undefined> | null>(null);
  const [added, setAdded] = useState<string | undefined>();
  const focus = added ?? params.focus;
  // search: type a city, jump there
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let alive = true;
    const timer = setTimeout(() => {
      setSearching(true);
      searchPlaces(q)
        .then((r) => alive && setResults(r.slice(0, 6)))
        .catch(() => alive && setResults([]))
        .finally(() => alive && setSearching(false));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);
  const goTo = (p: Place) => {
    Keyboard.dismiss();
    setQuery('');
    setResults([]);
    web.current?.run(`window.showPlace&&showPlace(${p.geo.lat},${p.geo.lng},11)`);
    setPicked({ geo: p.geo, name: p.label, loading: false });
  };
  // a spot tapped on the map: what should it become?
  const [picked, setPicked] = useState<{ geo: GeoPoint; name: string; loading: boolean } | null>(null);
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [show, setShow] = useState({ memory: true, idea: true });
  const [countriesOn, setCountriesOn] = useState(false);
  const [visited, setVisited] = useState<{ count: number; names: string[] } | null>(null);
  const visitPts = useMemo(() => data.memories.filter((m) => m.geo && m.date <= dateKey()).map((m) => ({ lat: m.geo!.lat, lng: m.geo!.lng })), [data.memories]);

  useGeocodeIdeas();

  const memPins = useMemo<MapPin[]>(
    () => data.memories.filter((m) => m.geo).map((m) => ({ id: m.id, type: 'memory', lat: m.geo!.lat, lng: m.geo!.lng, title: m.title, sub: `${formatShort(m.date)}${m.place ? ` · ${m.place}` : ''}` })),
    [data.memories],
  );
  const ideaPins = useMemo<MapPin[]>(
    () => data.ideas.filter((i) => !i.done && i.geo).map((i) => ({ id: i.id, type: 'idea', lat: i.geo!.lat, lng: i.geo!.lng, title: i.text, sub: `Noch offen · ${listInfo(i.list).label}` })),
    [data.ideas],
  );
  // places from the day plans of open trips
  const stopPins = useMemo<MapPin[]>(
    () =>
      data.ideas
        .filter((i) => !i.done)
        .flatMap((i) =>
          (i.trip?.days ?? []).flatMap((d) =>
            d.stops.filter((st) => st.geo).map((st) => ({ id: i.id, type: 'stop' as const, lat: st.geo!.lat, lng: st.geo!.lng, title: st.text, sub: `${formatShort(d.date)}${st.time ? ` · ${st.time}` : ''} · ${i.text}` })),
          ),
        ),
    [data.ideas],
  );
  const pins = useMemo(() => [...(show.memory ? memPins : []), ...(show.idea ? [...ideaPins, ...stopPins] : [])], [show, memPins, ideaPins, stopPins]);
  const html = useMemo(() => buildMapHtml(pins, { accent: colors.primary, dark: isDark, focus, countries: countriesOn ? visitPts : undefined }), [pins, colors.primary, isDark, focus, countriesOn, visitPts]);

  const onMessage = useCallback((raw: string) => {
    try {
      const m = JSON.parse(raw) as { type: string; kind?: string; id?: string; lat?: number; lng?: number; count?: number; names?: string[] };
      if (m.type === 'countries') {
        setVisited({ count: m.count ?? 0, names: m.names ?? [] });
        return;
      }
      if (m.type === 'pick' && typeof m.lat === 'number' && typeof m.lng === 'number') {
        const geo = { lat: m.lat, lng: m.lng };
        const { data: d, findEgg: find } = eggRef.current;
        const egg = matchExtra(d, d.settings.me, 'ort', placeKeys(m.lat, m.lng));
        if (egg) {
          revealEgg(find, d.settings.me ?? 'a', `x:${egg.id}`, egg.payload, 'Genau hier … 📍');
          return;
        }
        setPicked({ geo, name: '', loading: true });
        naming.current = reverseGeocode(geo);
        void naming.current.then((name) => setPicked((p) => (p && p.geo === geo ? { ...p, name: p.name || name || '', loading: false } : p)));
        return;
      }
      if (m.type !== 'open' || !m.id) return;
      if (m.kind === 'memory') router.push({ pathname: '/memory/[id]', params: { id: m.id } });
      else router.push({ pathname: '/idea/[id]', params: { id: m.id } });
    } catch {
      // ignore
    }
  }, [setPicked, setVisited]);

  const closePick = () => {
    web.current?.run('window.clearPick&&clearPick()');
    setPicked(null);
  };
  /** the typed name, or the looked-up one (waits for it if it is still on its way) */
  const placeName = async () => (picked?.name.trim() || (picked?.loading ? ((await naming.current) ?? '') : '')).trim();
  const saveIdea = async (list: BucketList) => {
    if (!picked) return;
    const name = await placeName();
    const [id] = addIdeas([{ text: name || 'Ort auf der Karte', list, kind: listInfo(list).kind, geo: picked.geo }]);
    setShow((s) => ({ ...s, idea: true }));
    setAdded(id);
    setPicked(null);
  };
  const saveMemory = async () => {
    if (!picked) return;
    const { geo } = picked;
    const name = await placeName();
    closePick();
    router.push({ pathname: '/edit', params: { place: name, lat: String(geo.lat), lng: String(geo.lng) } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <HtmlView ref={web} html={html} onMessage={onMessage} />
      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="chevron-back" filled onPress={() => router.back()} label="Zurück" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingRight: 4, paddingVertical: 4 }}>
        <Toggle on={show.memory} label={`Erinnerungen · ${memPins.length}`} icon="heart" onPress={() => setShow((s) => ({ ...s, memory: !s.memory }))} />
        <Toggle on={show.idea} label={`Offen · ${ideaPins.length}`} icon="star" onPress={() => setShow((s) => ({ ...s, idea: !s.idea }))} dashed />
        <Toggle on={countriesOn} label="Länder" icon="globe" onPress={() => { setVisited(null); setCountriesOn((v) => !v); }} />
        </ScrollView>
      </View>
      {countriesOn && visited ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 108, alignSelf: 'center', backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center', elevation: 4, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, maxWidth: '86%' }}>
          {visited.count >= 0 ? (
            <>
              <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 18 }}>{visited.count} von 195 Ländern</Text>
              <Text numberOfLines={2} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12, textAlign: 'center' }}>{visited.count ? 'zusammen bereist – jede Erinnerung mit Ort färbt ihr Land ein' : 'Erinnerungen mit Ort färben ihr Land ein'}</Text>
            </>
          ) : (
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>Länder konnten nicht geladen werden</Text>
          )}
        </View>
      ) : null}
      <View style={{ position: 'absolute', top: insets.top + 56, left: 12, right: 12, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, elevation: 4, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8 }}>
          <Ionicons name="search" size={17} color={colors.muted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Ort suchen, z. B. Osaka" placeholderTextColor={colors.muted} returnKeyType="search" onSubmitEditing={() => results[0] && goTo(results[0])} style={{ flex: 1, minWidth: 0, color: colors.text, fontFamily: font.sans, fontSize: 15.5, paddingVertical: 8 }} />
          {searching ? <ActivityIndicator size="small" color={colors.muted} /> : query ? (
            <Pressable onPress={() => { setQuery(''); setResults([]); }} hitSlop={10} accessibilityLabel="Suche leeren">
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        {results.length && query.trim().length >= 2 ? (
          <View style={{ borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', elevation: 6, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 10 }}>
            {results.map((r, i) => (
              <Pressable key={`${r.label}-${i}`} onPress={() => goTo(r)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: colors.hairline, backgroundColor: pressed ? colors.cardAlt : 'transparent' })}>
                <Ionicons name="location-outline" size={17} color={colors.primary} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 14.5 }}>{r.label}</Text>
                  {r.sub ? <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{r.sub}</Text> : null}
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      {picked ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 16 }}>
          <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.border, elevation: 8, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="location" size={18} color={colors.primary} />
              <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansSemi, fontSize: 15.5 }}>Diesen Ort merken</Text>
              <Pressable onPress={closePick} hitSlop={10} accessibilityLabel="Abbrechen">
                <Ionicons name="close" size={20} color={colors.muted} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12 }}>
              <TextInput value={picked.name} onChangeText={(name) => setPicked((p) => (p ? { ...p, name } : p))} placeholder={picked.loading ? 'Ort wird gesucht …' : 'Name des Ortes'} placeholderTextColor={colors.muted} style={{ flex: 1, minWidth: 0, color: colors.text, fontFamily: font.sans, fontSize: 15.5, paddingVertical: 11 }} />
              {picked.loading ? <ActivityIndicator size="small" color={colors.muted} /> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PickButton icon="airplane-outline" label="Reiseziel" onPress={() => void saveIdea('reisen')} />
              <PickButton icon="star-outline" label="Wunschort" onPress={() => void saveIdea('orte')} />
              <PickButton icon="heart-outline" label="Erinnerung" onPress={() => void saveMemory()} />
            </View>
          </View>
        </KeyboardAvoidingView>
      ) : null}
      {!picked && (memPins.length || ideaPins.length) ? (
        <View pointerEvents="none" style={{ position: 'absolute', bottom: insets.bottom + 34, alignSelf: 'center', backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, opacity: 0.92, elevation: 3, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6 }}>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Auf die Karte tippen, um einen Ort zu merken</Text>
        </View>
      ) : null}
      {!picked && !memPins.length && !ideaPins.length ? (
        <View style={{ position: 'absolute', bottom: insets.bottom + 24, left: 16, right: 16, backgroundColor: colors.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 4 }}>
          <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15.5 }}>Noch keine Orte auf der Karte</Text>
          <Text style={{ fontFamily: font.sans, color: colors.muted, fontSize: 13.5 }}>Tippe auf die Karte oder halte gedrückt, um einen Ort als Reiseziel, Wunschort oder Erinnerung zu merken. Reiseziele aus der Bucketlist erscheinen automatisch.</Text>
        </View>
      ) : null}
    </View>
  );
}

function PickButton({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.cardAlt, opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 12.5 }}>{label}</Text>
    </Pressable>
  );
}

function Toggle({ on, label, icon, onPress, dashed }: { on: boolean; label: string; icon: 'heart' | 'star' | 'globe'; onPress: () => void; dashed?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 38, borderRadius: 19, backgroundColor: on ? colors.card : colors.cardAlt, borderWidth: 1.5, borderStyle: dashed ? 'dashed' : 'solid', borderColor: on ? colors.primary : colors.border, elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6 }}>
      <Ionicons name={icon} size={14} color={on ? colors.primary : colors.muted} />
      <Text style={{ color: on ? colors.text : colors.muted, fontFamily: font.sansSemi, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
