import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, SectionList, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { coverOf, MemoryCard } from '../components/MemoryCard';
import { Button, Card, Chip, IconButton, Txt } from '../components/ui';
import { countdown, dateKey, daysBetween, formatMonth, formatShort, nextAnniversary, relative } from '../lib/date';
import { KINDS } from '../lib/kinds';
import { photoUri } from '../lib/storage';
import { sortMemories, useStore } from '../lib/store';
import { radius, useTheme } from '../lib/theme';
import type { Memory, MemoryKind } from '../lib/types';

type Filter = 'all' | 'fav' | MemoryKind;

export default function Home() {
  const { data } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<'timeline' | 'photos'>('timeline');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const today = dateKey();

  const everything = useMemo(() => sortMemories(data.memories), [data.memories]);
  const all = useMemo(() => everything.filter((m) => m.date <= today), [everything, today]);
  const planned = useMemo(() => everything.filter((m) => m.date > today).reverse(), [everything, today]);
  const readyCapsules = data.capsules.filter((c) => !c.openedAt && c.openAt <= today).length;
  const todayAnswer = data.answers.find((a) => a.date === today);
  const answeredToday = !!(todayAnswer?.a && todayAnswer?.b);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((m) => {
      if (filter === 'fav' && !m.favorite) return false;
      if (filter !== 'all' && filter !== 'fav' && m.kind !== filter) return false;
      if (q && !`${m.title} ${m.place ?? ''} ${m.note ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, filter, query]);

  const sections = useMemo(() => {
    const out: { title: string; data: Memory[] }[] = [];
    for (const m of filtered) {
      const title = formatMonth(m.date);
      if (out.at(-1)?.title === title) out.at(-1)!.data.push(m);
      else out.push({ title, data: [m] });
    }
    return out;
  }, [filtered]);

  // memories from this day in earlier years
  const onThisDay = useMemo(() => all.filter((m) => m.date.slice(5) === today.slice(5) && m.date < today), [all, today]);
  const usedKinds = useMemo(() => new Set(all.map((m) => m.kind)), [all]);
  const openIdeas = data.ideas.filter((i) => !i.done).length;
  const randomMemory = () => {
    const m = all[Math.floor(Math.random() * all.length)];
    if (m) router.push({ pathname: '/memory/[id]', params: { id: m.id } });
  };
  const photoCount = useMemo(() => all.reduce((n, m) => n + m.photos.length, 0), [all]);

  const header = (
    <View style={{ gap: 16, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: insets.top + 8 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="hero" color={colors.primary}>2512</Txt>
          <Txt variant="small">{data.settings.names ? `${data.settings.names} · ` : ''}{all.length === 1 ? '1 Erinnerung' : `${all.length} Erinnerungen`} · {photoCount} Fotos</Txt>
        </View>
        <IconButton icon={searching ? 'close' : 'search'} filled onPress={() => { setSearching(!searching); setQuery(''); }} label="Suchen" />
        <IconButton icon="settings-outline" filled onPress={() => router.push('/settings')} style={{ marginLeft: 8 }} label="Einstellungen" />
      </View>

      {searching ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput autoFocus value={query} onChangeText={setQuery} placeholder="Titel, Ort oder Notiz suchen" placeholderTextColor={colors.muted} style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 16, paddingVertical: 12 }} />
        </View>
      ) : null}

      {!searching && data.settings.togetherSince ? <TogetherCard since={data.settings.togetherSince} today={today} /> : null}
      {!searching && onThisDay.length ? <OnThisDay list={onThisDay} /> : null}

      {!searching && readyCapsules ? (
        <Pressable onPress={() => router.push('/capsules')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.text, borderRadius: radius.lg, padding: 16, opacity: pressed ? 0.85 : 1 })}>
          <Ionicons name="gift" size={26} color={colors.bg} />
          <Text style={{ flex: 1, color: colors.bg, fontWeight: '800', fontSize: 16 }}>{readyCapsules === 1 ? 'Eine Zeitkapsel kann geöffnet werden!' : `${readyCapsules} Zeitkapseln können geöffnet werden!`}</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.bg} />
        </Pressable>
      ) : null}

      {!searching && planned.length ? (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="hourglass" size={15} color={colors.primary} />
            <Txt variant="label" color={colors.primary}>Demnächst</Txt>
          </View>
          {planned.slice(0, 3).map((m) => (
            <Pressable key={m.id} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12, opacity: pressed ? 0.8 : 1 })}>
              <View style={{ minWidth: 58, alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 6 }}>
                <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 18 }}>{Math.max(0, daysBetween(today, m.date))}</Text>
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>{daysBetween(today, m.date) === 1 ? 'Tag' : 'Tage'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5 }} numberOfLines={1}>{m.title}</Text>
                <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{formatShort(m.date)}{m.time ? ` · ${m.time}` : ''}{m.place ? ` · ${m.place}` : ''}</Text>
              </View>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12.5 }}>{countdown(m.date)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {!searching ? (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <QuickAction icon="map" label="Karte" sub="Eure Orte" onPress={() => router.push('/map')} />
            <QuickAction icon="list" label="Bucketlist" sub={openIdeas ? `${openIdeas} offen` : 'Ideen & Reisen'} onPress={() => router.push('/ideas')} />
            <QuickAction icon="chatbubbles" label="Frage" sub={answeredToday ? 'Beantwortet ✓' : 'Frage des Tages'} onPress={() => router.push('/question')} dot={!answeredToday} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <QuickAction icon="gift" label="Zeitkapsel" sub={data.capsules.length ? `${data.capsules.length} Kapseln` : 'Für später'} onPress={() => router.push('/capsules')} />
            <QuickAction icon="stats-chart" label="Rückblick" sub="Statistik & Monate" onPress={() => router.push('/review')} disabled={!all.length} />
            <QuickAction icon="shuffle" label="Zufall" sub="Alte Erinnerung" onPress={randomMemory} disabled={all.length < 2} />
          </View>
        </View>
      ) : null}

      {all.length ? (
        <>
          <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: radius.md, padding: 4 }}>
            {(['timeline', 'photos'] as const).map((v) => (
              <Pressable key={v} onPress={() => setView(v)} style={{ flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: radius.sm + 2, backgroundColor: view === v ? colors.card : 'transparent' }}>
                <Ionicons name={v === 'timeline' ? 'list' : 'grid'} size={16} color={view === v ? colors.primary : colors.muted} />
                <Text style={{ color: view === v ? colors.text : colors.muted, fontWeight: '700' }}>{v === 'timeline' ? 'Zeitstrahl' : 'Alle Fotos'}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} style={{ marginHorizontal: -16 }}>
            <Chip label="Alle" active={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip label="Favoriten" icon="heart" active={filter === 'fav'} onPress={() => setFilter('fav')} />
            {KINDS.filter((k) => usedKinds.has(k.value)).map((k) => (
              <Chip key={k.value} label={k.label} icon={k.icon} active={filter === k.value} onPress={() => setFilter(filter === k.value ? 'all' : k.value)} />
            ))}
          </ScrollView>
        </>
      ) : null}
    </View>
  );

  const empty = all.length ? (
    <Txt variant="small" style={{ textAlign: 'center', marginTop: 30 }}>Keine Erinnerungen für diesen Filter.</Txt>
  ) : (
    <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 32, marginTop: 12 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="heart" size={34} color={colors.primary} />
      </View>
      <Txt variant="h2">Eure erste Erinnerung</Txt>
      <Txt variant="small" style={{ textAlign: 'center', maxWidth: 280 }}>Leg Dates, Treffen und besondere Momente mit Fotos an – alles bleibt nur auf diesem Handy.</Txt>
      <Button title="Erinnerung anlegen" icon="add" onPress={() => router.push('/edit')} />
    </Card>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {view === 'timeline' || !all.length ? (
        <SectionList
          sections={sections}
          keyExtractor={(m) => m.id}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}
          renderSectionHeader={({ section }) => <Txt variant="label" style={{ marginTop: 18, marginBottom: 10 }}>{section.title}</Txt>}
          renderItem={({ item }) => (
            <View style={{ marginBottom: 14 }}>
              <MemoryCard memory={item} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: item.id } })} />
            </View>
          )}
        />
      ) : (
        <PhotoGrid memories={filtered} header={header} bottom={insets.bottom} />
      )}
      {everything.length ? (
        <Pressable
          onPress={() => router.push('/edit')}
          accessibilityLabel="Neue Erinnerung"
          style={({ pressed }) => ({ position: 'absolute', right: 20, bottom: insets.bottom + 24, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primary, paddingHorizontal: 22, height: 58, borderRadius: 29, elevation: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, opacity: pressed ? 0.85 : 1 })}
        >
          <Ionicons name="add" size={26} color={colors.onPrimary} />
          <Text style={{ color: colors.onPrimary, fontWeight: '800', fontSize: 16 }}>Neu</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function QuickAction({ icon, label, sub, onPress, disabled, dot }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; sub: string; onPress: () => void; disabled?: boolean; dot?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({ flex: 1, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 6, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 })}
    >
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={18} color={colors.primary} />
        {dot ? <View style={{ position: 'absolute', top: 0, right: 0, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.card }} /> : null}
      </View>
      <View>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14.5 }}>{label}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>{sub}</Text>
      </View>
    </Pressable>
  );
}

function TogetherCard({ since, today }: { since: string; today: string }) {
  const { colors } = useTheme();
  const days = daysBetween(since, today);
  const next = nextAnniversary(since, today);
  return (
    <View style={{ backgroundColor: colors.primary, borderRadius: radius.lg, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Ionicons name="heart" size={34} color="#fff" />
      <View style={{ flex: 1 }}>
        <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800' }}>{days >= 0 ? `${days.toLocaleString('de-DE')} Tage` : `noch ${-days} Tage`}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14 }}>
          {days >= 0 ? 'zusammen' : 'bis es losgeht'}
          {next.years > 0 ? ` · ${next.inDays === 0 ? `heute ${next.years}. Jahrestag 🎉` : `${next.years}. Jahrestag in ${next.inDays} ${next.inDays === 1 ? 'Tag' : 'Tagen'}`}` : ''}
        </Text>
      </View>
    </View>
  );
}

function OnThisDay({ list }: { list: Memory[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="time" size={16} color={colors.primary} />
        <Txt variant="label" color={colors.primary}>Heute vor …</Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {list.map((m) => {
          const cover = coverOf(m);
          return (
            <Pressable key={m.id} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} style={{ width: 160, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
              {cover ? <Image source={{ uri: cover }} style={{ width: 160, height: 110 }} contentFit="cover" /> : <View style={{ height: 110, backgroundColor: colors.primarySoft }} />}
              <View style={{ padding: 10 }}>
                <Text style={{ color: colors.text, fontWeight: '700' }} numberOfLines={1}>{m.title}</Text>
                <Text style={{ color: colors.muted, fontSize: 12.5 }}>{relative(m.date)}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function PhotoGrid({ memories, header, bottom }: { memories: Memory[]; header: React.ReactElement; bottom: number }) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const size = (width - 32 - 8) / 3;
  const items = useMemo(() => memories.flatMap((m) => m.photos.map((p, i) => ({ key: `${m.id}-${i}`, uri: photoUri(p), id: m.id, index: i }))), [memories]);
  return (
    <FlatList
      data={items}
      numColumns={3}
      keyExtractor={(i) => i.key}
      ListHeaderComponent={header}
      ListEmptyComponent={<Txt variant="small" style={{ textAlign: 'center', marginTop: 30 }}>Noch keine Fotos.</Txt>}
      columnWrapperStyle={{ gap: 4 }}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 4, paddingBottom: bottom + 110 }}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push({ pathname: '/viewer', params: { id: item.id, index: String(item.index) } })}>
          <Image source={{ uri: item.uri }} style={{ width: size, height: size, borderRadius: 6, backgroundColor: colors.cardAlt }} contentFit="cover" recyclingKey={item.key} />
        </Pressable>
      )}
    />
  );
}
