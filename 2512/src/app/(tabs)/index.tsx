import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, SectionList, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageBackground } from '../../components/Background';
import { MemoryCard } from '../../components/MemoryCard';
import { Button, Chip, IconButton, Txt } from '../../components/ui';
import { countdown, dateKey, daysBetween, durationParts, formatLong, formatMonth, formatShort, greetingWord, nextAnniversary, relative } from '../../lib/date';
import { KINDS } from '../../lib/kinds';
import { normalize, photoUri } from '../../lib/storage';
import { sortMemories, usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import type { CounterStyle, Memory, MemoryKind } from '../../lib/types';

type Filter = 'all' | 'fav' | MemoryKind;

/** the same photo all day, a different one tomorrow */
function photoOfTheDay(list: Memory[], today: string) {
  const all = list.flatMap((m) => m.photos.map((p) => ({ p, m })));
  if (!all.length) return null;
  let h = 0;
  for (const ch of today) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return all[h % all.length];
}

export default function Home() {
  const { data, mergeData } = useStore();
  const { colors } = useTheme();
  const people = usePeople();
  const loadDemo = async () => {
    try {
      const res = await fetch('./demo.json');
      mergeData(normalize(await res.json()));
    } catch {
      // no demo file in this build
    }
  };
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<'timeline' | 'photos'>('timeline');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [tools, setTools] = useState(false);
  const today = dateKey();

  const everything = useMemo(() => sortMemories(data.memories), [data.memories]);
  const all = useMemo(() => everything.filter((m) => m.date <= today), [everything, today]);
  const planned = useMemo(() => everything.filter((m) => m.date > today).reverse(), [everything, today]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((m) => {
      if (filter === 'fav' && !m.favorite) return false;
      if (filter !== 'all' && filter !== 'fav' && m.kind !== filter) return false;
      if (q && !`${m.title} ${m.place ?? ''} ${m.note ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, filter, query]);
  const filtering = filter !== 'all' || !!query.trim();

  const sections = useMemo(() => {
    const out: { title: string; data: Memory[] }[] = [];
    for (const m of filtered) {
      const title = formatMonth(m.date);
      if (out.at(-1)?.title === title) out.at(-1)!.data.push(m);
      else out.push({ title, data: [m] });
    }
    return out;
  }, [filtered]);

  const onThisDay = useMemo(() => all.filter((m) => m.date.slice(5) === today.slice(5) && m.date < today), [all, today]);
  const usedKinds = useMemo(() => new Set(all.map((m) => m.kind)), [all]);
  const hero = useMemo(() => photoOfTheDay(all, today), [all, today]);
  const readyCapsules = data.capsules.filter((c) => !c.openedAt && c.openAt <= today).length;

  const header = (
    <View style={{ paddingTop: insets.top + 14, gap: 30, paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, color: colors.text, fontFamily: font.serifItalic, fontSize: 22, letterSpacing: 0.5 }}>2512</Text>
        <IconButton icon={tools ? 'close' : 'search-outline'} onPress={() => { setTools(!tools); setQuery(''); setFilter('all'); }} label="Suchen & Filtern" />
      </View>

      {tools ? (
        <View style={{ gap: 12, marginTop: -14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14 }}>
            <Ionicons name="search-outline" size={17} color={colors.faint} />
            <TextInput autoFocus value={query} onChangeText={setQuery} placeholder="Titel, Ort oder Notiz" placeholderTextColor={colors.faint} style={{ flex: 1, minWidth: 0, color: colors.text, fontFamily: font.sans, fontSize: 16, paddingVertical: 12 }} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} style={{ marginHorizontal: -20 }}>
            <Chip label="Alle" active={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip label="Favoriten" icon="heart-outline" active={filter === 'fav'} onPress={() => setFilter('fav')} />
            {KINDS.filter((k) => usedKinds.has(k.value)).map((k) => (
              <Chip key={k.value} label={k.label} active={filter === k.value} onPress={() => setFilter(filter === k.value ? 'all' : k.value)} />
            ))}
          </ScrollView>
        </View>
      ) : (
        <>
          <View style={{ gap: 14 }}>
            {data.settings.greeting !== false ? (
              <Text style={{ color: colors.muted, fontFamily: font.serifItalic, fontSize: 19 }}>
                {greetingWord()}
                {data.settings.person1 || data.settings.person2 ? `, ${[data.settings.person1 ? people.a : null, data.settings.person2 ? people.b : null].filter(Boolean).join(' & ')}` : ''}
              </Text>
            ) : null}
            <Counter since={data.settings.togetherSince} today={today} count={all.length} style={data.settings.counterStyle ?? 'days'} />
          </View>

          {hero ? (
            <Pressable onPress={() => router.push({ pathname: '/memory/[id]', params: { id: hero.m.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
              <Image source={{ uri: photoUri(hero.p) }} style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: radius.xl, backgroundColor: colors.cardAlt }} contentFit="cover" transition={300} />
              <LinearGradient colors={['transparent', 'rgba(15,12,13,0.55)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%', borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl }} />
              <View style={{ position: 'absolute', left: 20, right: 20, bottom: 20, gap: 4 }}>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontFamily: font.sansMedium, fontSize: 11, letterSpacing: 1.6 }}>FOTO DES TAGES  ·  {relative(hero.m.date).toUpperCase()}</Text>
                <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 26, lineHeight: 32 }} numberOfLines={2}>{hero.m.title}</Text>
              </View>
            </Pressable>
          ) : null}

          {readyCapsules || planned.length || onThisDay.length ? (
            <View>
              {readyCapsules ? <Notice icon="gift-outline" text={readyCapsules === 1 ? 'Eine Zeitkapsel kann geöffnet werden' : `${readyCapsules} Zeitkapseln können geöffnet werden`} onPress={() => router.push('/capsules')} accent /> : null}
              {onThisDay.slice(0, 2).map((m) => (
                <Notice key={m.id} icon="time-outline" text={`Heute ${relative(m.date)}: ${m.title}`} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} />
              ))}
              {planned.slice(0, 2).map((m) => (
                <Notice key={m.id} icon="calendar-outline" text={`${m.title} – ${countdown(m.date).replace('!', '')}`} sub={`${formatShort(m.date)}${m.time ? ` · ${m.time}` : ''}`} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} />
              ))}
            </View>
          ) : null}
        </>
      )}

      {all.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginBottom: -8 }}>
          <Txt variant="title" style={{ flex: 1 }}>{filtering ? `${filtered.length} gefunden` : 'Eure Momente'}</Txt>
          <View style={{ flexDirection: 'row', gap: 2, paddingBottom: 4 }}>
            {(['timeline', 'photos'] as const).map((v) => (
              <IconButton key={v} icon={v === 'timeline' ? 'reorder-two-outline' : 'grid-outline'} size={19} color={view === v ? colors.text : colors.faint} onPress={() => setView(v)} label={v === 'timeline' ? 'Zeitstrahl' : 'Alle Fotos'} />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );

  const empty = all.length ? (
    <Txt variant="small" style={{ textAlign: 'center', marginTop: 30 }}>Nichts gefunden.</Txt>
  ) : (
    <View style={{ alignItems: 'center', gap: 14, paddingVertical: 40 }}>
      <Txt variant="title" style={{ textAlign: 'center' }}>Eure erste Erinnerung</Txt>
      <Txt variant="small" style={{ textAlign: 'center', maxWidth: 280 }}>Dates, Treffen und besondere Momente mit Fotos – alles bleibt nur auf diesem Handy.</Txt>
      <Button title="Erinnerung anlegen" icon="add" onPress={() => router.push('/edit')} />
      {Platform.OS === 'web' ? <Button title="Mit Beispielen ausprobieren" variant="ghost" onPress={() => void loadDemo()} /> : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <PageBackground page="home" />
      {view === 'timeline' || !all.length ? (
        <SectionList
          sections={sections}
          keyExtractor={(m) => m.id}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 110 }}
          renderSectionHeader={({ section }) => (
            <Text style={{ color: colors.muted, fontFamily: font.serifItalic, fontSize: 17, marginTop: 30, marginBottom: 16 }}>{section.title}</Text>
          )}
          renderItem={({ item }) => (
            <View style={{ marginBottom: 30 }}>
              <MemoryCard memory={item} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: item.id } })} />
            </View>
          )}
        />
      ) : (
        <PhotoGrid memories={filtered} header={header} />
      )}
      {everything.length ? (
        <Pressable
          onPress={() => router.push('/edit')}
          accessibilityLabel="Neue Erinnerung"
          style={({ pressed }) => ({ position: 'absolute', right: 20, bottom: 20, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.text, elevation: 4, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, opacity: pressed ? 0.8 : 1 })}
        >
          <Ionicons name="add" size={26} color={colors.bg} />
        </Pressable>
      ) : null}
    </View>
  );
}

function Counter({ since, today, count, style }: { since?: string; today: string; count: number; style: CounterStyle }) {
  const { colors } = useTheme();
  if (!since) {
    return (
      <View style={{ gap: 6 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 54, lineHeight: 60, letterSpacing: -1.5 }}>{count}</Text>
        <Txt variant="small">{count === 1 ? 'gemeinsame Erinnerung' : 'gemeinsame Erinnerungen'}</Txt>
      </View>
    );
  }
  const days = daysBetween(since, today);
  const next = nextAnniversary(since, today);
  const parts = days > 0 ? durationParts(since, today) : null;
  const big = (n: number, unit: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
      <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 64, lineHeight: 70, letterSpacing: -2 }}>{n.toLocaleString('de-DE')}</Text>
      <Text style={{ color: colors.text, fontFamily: font.serifItalic, fontSize: 24 }}>{unit}</Text>
    </View>
  );
  let main: React.ReactNode = big(Math.abs(days), days >= 0 ? (days === 1 ? 'Tag' : 'Tage') : 'Tage bis');
  if (parts && style === 'weeks') {
    const w = Math.floor(days / 7);
    main = big(w, w === 1 ? 'Woche' : 'Wochen');
  }
  if (parts && style === 'full') {
    const seg: [number, string, string][] = [[parts.y, 'Jahr', 'Jahre'], [parts.m, 'Monat', 'Monate'], [parts.d, 'Tag', 'Tage']];
    main = (
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 14 }}>
        {seg.filter(([n]) => n > 0).map(([n, one, many]) => (
          <View key={one} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 52, lineHeight: 60, letterSpacing: -1.5 }}>{n}</Text>
            <Text style={{ color: colors.text, fontFamily: font.serifItalic, fontSize: 20 }}>{n === 1 ? one : many}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      {main}
      <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 14 }}>
        zusammen seit {formatLong(since).replace(/^\w+, /, '')}
        {next.years > 0 ? (next.inDays === 0 ? ` · heute ${next.years}. Jahrestag` : ` · ${next.years}. Jahrestag in ${next.inDays} ${next.inDays === 1 ? 'Tag' : 'Tagen'}`) : ''}
      </Text>
    </View>
  );
}

function Notice({ icon, text, sub, onPress, accent }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string; sub?: string; onPress: () => void; accent?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.hairline, opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={icon} size={19} color={accent ? colors.primary : colors.muted} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: accent ? colors.primary : colors.text, fontFamily: font.sansMedium, fontSize: 15 }} numberOfLines={1}>{text}</Text>
        {sub ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={15} color={colors.faint} />
    </Pressable>
  );
}

function PhotoGrid({ memories, header }: { memories: Memory[]; header: React.ReactElement }) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const size = (width - 40 - 6) / 3;
  const items = useMemo(() => memories.flatMap((m) => m.photos.map((p, i) => ({ key: `${m.id}-${i}`, uri: photoUri(p), id: m.id, index: i }))), [memories]);
  return (
    <FlatList
      data={items}
      numColumns={3}
      keyExtractor={(i) => i.key}
      ListHeaderComponent={header}
      ListEmptyComponent={<Txt variant="small" style={{ textAlign: 'center', marginTop: 30 }}>Noch keine Fotos.</Txt>}
      columnWrapperStyle={{ gap: 3 }}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 3, paddingBottom: 110 }}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push({ pathname: '/viewer', params: { id: item.id, index: String(item.index) } })}>
          <Image source={{ uri: item.uri }} style={{ width: size, height: size, borderRadius: 4, backgroundColor: colors.cardAlt }} contentFit="cover" recyclingKey={item.key} transition={200} />
        </Pressable>
      )}
    />
  );
}
