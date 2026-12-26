import Ionicons from '@expo/vector-icons/Ionicons';
import { isCapsuleLocked } from '../../lib/capsule';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Platform, Pressable, ScrollView, SectionList, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageBackground, PaperTexture } from '../../components/Background';
import { EmptyHome } from '../../components/EmptyHome';
import { MemoryCard } from '../../components/MemoryCard';
import { HuntCard, RunCard } from '../../components/HuntHost';
import { revealEgg, showEgg } from '../../components/EggOverlay';
import { PushCard } from '../../components/PushCard';
import { LostCard } from '../../components/LostCard';
import { MailButton } from '../../components/MailButton';
import { SigningBanner } from '../../components/SigningBanner';
import { StoryRow } from '../../components/StoryRow';
import { TogetherCard } from '../../components/TogetherCard';
import { AlbumCard, ThreadCard } from '../../components/MemoryStyles';
import { CapsuleCard } from '../../components/CapsuleCard';
import { nextTrip, TripCountdown } from '../../components/TripCountdown';
import { CountUp, DriftImage, Rise } from '../../components/Motion';
import { Chip, IconButton, Txt } from '../../components/ui';
import { countdown, dateKey, daysBetween, durationParts, formatLong, formatMonth, formatShort, greetingWord, nextAnniversary, relative } from '../../lib/date';
import { upcomingDays } from '../../lib/days';
import { KINDS } from '../../lib/kinds';
import { currentPlace, reverseGeocode } from '../../lib/geo';
import { normalize, pickMedia } from '../../lib/storage';
import { thumbUri, useThumbs } from '../../lib/thumbs';
import { matchExtra, matchSecret, tapKey } from '../../lib/eggs';
import { cue } from '../../lib/feedback';
import { sortMemories, usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import { isVideo, type CounterStyle, type Memory, type MemoryKind } from '../../lib/types';

const nowMs = () => Date.now();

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
  const { data, mergeData, addMemory, findEgg } = useStore();
  const eggMe = data.settings.me ?? 'a';
  // Easter Egg: 7× schnell auf "2512"
  const taps = useRef<number[]>([]);
  const onLogo = () => {
    const t = Date.now();
    taps.current = [...taps.current.filter((x) => t - x < 2500), t];
    if (taps.current.length >= 7) {
      taps.current = [];
      findEgg(eggMe, 'logo7');
      cue('heart', 'success');
      router.push('/secret');
    } else if (taps.current.length >= 4) cue('tick', 'light');
  };
  // Easter Egg: lange auf den Zähler drücken → Sekunden
  const [seconds, setSeconds] = useState(false);
  const onCounterHold = () => {
    if (!data.settings.togetherSince) return;
    setSeconds(true);
    cue('pop', 'medium');
    if (findEgg(eggMe, 'seconds')) showEgg({ small: true, title: '⏱️ Geheimnis entdeckt', message: 'jede Sekunde zählt' });
    setTimeout(() => setSeconds(false), 15000);
  };
  // Easter Egg: Klopfzeichen auf den Zähler (Gruppen von Taps, getrennt durch kurze Pausen)
  const knock = useRef<{ groups: number[]; last: number; timer?: ReturnType<typeof setTimeout> }>({ groups: [], last: 0 });
  const onCounterTap = () => {
    const k = knock.current;
    const t = Date.now();
    if (!k.groups.length || t - k.last > 700) k.groups.push(1);
    else k.groups[k.groups.length - 1]++;
    k.last = t;
    if (k.timer) clearTimeout(k.timer);
    k.timer = setTimeout(() => {
      const groups = k.groups;
      k.groups = [];
      if (groups.length < 2) return;
      const hit = matchExtra(data, data.settings.me, 'klopfen', [tapKey(groups)]);
      if (hit) revealEgg(findEgg, eggMe, `x:${hit.id}`, hit.payload, 'Klopf, klopf … 🥁');
    }, 1600);
  };
  // Easter Egg: Geheimwort in der Suche
  const onSearch = (t: string) => {
    setQuery(t);
    const hit = matchSecret(data, data.settings.me, t);
    if (!hit) return;
    setQuery('');
    setTools(false);
    revealEgg(findEgg, eggMe, hit.id === 'master' ? 'master' : `w:${hit.id}`, hit.payload, hit.id === 'master' ? 'Das Meisterwort! 👑' : 'Psst … 🤫');
  };
  const { colors } = useTheme();
  const people = usePeople();
  const [snapping, setSnapping] = useState(false);
  /** camera → memory with today's date and the current place; details can be added later */
  const snapshot = async () => {
    try {
      setSnapping(true);
      const picked = await pickMedia('camera');
      if (!picked.length) return;
      let place: string | undefined;
      let geo = picked[0].geo;
      try {
        const here = await currentPlace();
        place = here.label;
        geo = here.geo;
      } catch {
        if (geo) place = await reverseGeocode(geo);
      }
      const now = new Date();
      const id = addMemory({
        title: `Moment um ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        date: dateKey(now),
        kind: 'besonders',
        place,
        geo,
        photos: picked.map((m) => m.name),
        cover: 0,
        favorite: false,
        draft: true,
      });
      router.push({ pathname: '/memory/[id]', params: { id } });
    } catch (e) {
      if (Platform.OS === 'web') (globalThis as any).alert?.(e instanceof Error ? e.message : String(e));
      else Alert.alert('Kamera', e instanceof Error ? e.message : String(e));
    } finally {
      setSnapping(false);
    }
  };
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
  const position = useMemo(() => new Map(filtered.map((m, i) => [m.id, i])), [filtered]);
  const thumbs = useThumbs();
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
  const trip = nextTrip(data.ideas, today);
  const homeStyle = data.settings.homeStyle ?? 'klassisch';
  const readyCapsules = data.capsules.filter((c) => !c.openedAt && !isCapsuleLocked(c)).length;
  const drafts = all.filter((m) => m.draft);
  const soonDays = upcomingDays(data.days, data.settings.togetherSince, 7, today);
  const backupDue = Platform.OS !== 'web' && all.length >= 3 && !data.settings.autoBackup?.enabled && (!data.settings.lastBackupAt || daysBetween(dateKey(new Date(data.settings.lastBackupAt)), today) > 21);

  // calm: never more than three hints, the most important first
  const notices: React.ReactElement[] = [
    ...(readyCapsules > 1 ? [<Notice key="caps" icon="gift-outline" text={`${readyCapsules} Zeitkapseln können geöffnet werden`} onPress={() => router.push('/capsules')} accent />] : []),
    ...soonDays.slice(0, 2).map((d) => <Notice key={d.id} icon={d.kind === 'geburtstag' ? 'gift-outline' : 'heart-outline'} text={`${d.title} – ${d.when}`} sub={[d.label, d.dateText].filter(Boolean).join(' · ')} onPress={() => router.push('/days')} accent={d.inDays === 0} />),
    ...onThisDay.slice(0, 1).map((m) => <Notice key={m.id} icon="time-outline" text={`Heute ${relative(m.date)}: ${m.title}`} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} />),
    ...planned.slice(0, 1).map((m) => <Notice key={m.id} icon="calendar-outline" text={`${m.title} – ${countdown(m.date).replace('!', '')}`} sub={`${formatShort(m.date)}${m.time ? ` · ${m.time}` : ''}`} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} />),
    ...drafts.slice(0, 1).map((m) => <Notice key={m.id} icon="create-outline" text={`${m.title} – noch ergänzen`} sub={`${formatShort(m.date)}${m.place ? ` · ${m.place}` : ''}`} onPress={() => router.push({ pathname: '/edit', params: { id: m.id } })} />),
    ...(backupDue ? [<Notice key="backup" icon="cloud-upload-outline" text="Zeit für ein Backup" sub="Am besten automatisch – in den Einstellungen" onPress={() => router.push('/settings')} />] : []),
  ];

  const header = (
    <View style={{ paddingTop: insets.top + 14, gap: 30, paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={onLogo} hitSlop={10} style={{ flex: 1 }}>
          <Text style={{ alignSelf: 'flex-start', color: colors.text, fontFamily: font.serifItalic, fontSize: 22, letterSpacing: 0.5 }}>2512</Text>
        </Pressable>
        {!tools ? <MailButton /> : null}
        <IconButton icon={tools ? 'close' : 'search-outline'} onPress={() => { setTools(!tools); setQuery(''); setFilter('all'); }} label="Suchen & Filtern" />
      </View>

      {tools ? (
        <View style={{ gap: 12, marginTop: -14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14 }}>
            <Ionicons name="search-outline" size={17} color={colors.faint} />
            <TextInput autoFocus value={query} onChangeText={onSearch} placeholder="Titel, Ort oder Notiz" placeholderTextColor={colors.faint} style={{ flex: 1, minWidth: 0, color: colors.text, fontFamily: font.sans, fontSize: 16, paddingVertical: 12 }} />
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
          <Rise index={0}>
            <StoryRow />
          </Rise>

          <Rise index={0}>
          <View style={{ gap: 14 }}>
            {data.settings.greeting !== false ? (
              <Text style={{ color: colors.muted, fontFamily: font.serifItalic, fontSize: 19 }}>
                {greetingWord()}
                {data.settings.person1 || data.settings.person2 ? `, ${[data.settings.person1 ? people.a : null, data.settings.person2 ? people.b : null].filter(Boolean).join(' & ')}` : ''}
              </Text>
            ) : null}
            {data.settings.togetherSince || all.length ? (
              <Pressable onPress={onCounterTap} onLongPress={onCounterHold} delayLongPress={700}>
                {seconds && data.settings.togetherSince ? <Seconds since={data.settings.togetherSince} /> : <Counter since={data.settings.togetherSince} today={today} count={all.length} style={data.settings.counterStyle ?? 'days'} />}
              </Pressable>
            ) : null}
          </View>
          </Rise>

          <SigningBanner />

          <Rise index={1}>
            <PushCard />
            <LostCard />
            <RunCard />
            <HuntCard />
          </Rise>

          <Rise index={1}>
            <TogetherCard today={today} />
          </Rise>

          {trip ? (
            <Rise index={1}>
              <TripCountdown trip={trip} today={today} />
            </Rise>
          ) : null}

          {data.capsules.length ? (
            <Rise index={1}>
              <CapsuleCard />
            </Rise>
          ) : null}

          {hero ? (
            <Rise index={2}>
            <Pressable onPress={() => router.push({ pathname: '/memory/[id]', params: { id: hero.m.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
              <View style={{ borderRadius: radius.xl, overflow: 'hidden' }}>
                <DriftImage source={{ uri: thumbUri(hero.p) }} style={{ width: '100%', aspectRatio: 4 / 5, backgroundColor: colors.cardAlt }} contentFit="cover" transition={400} />
              </View>
              <LinearGradient colors={['transparent', 'rgba(15,12,13,0.55)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%', borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl }} />
              <View style={{ position: 'absolute', left: 20, right: 20, bottom: 20, gap: 4 }}>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontFamily: font.sansMedium, fontSize: 11, letterSpacing: 1.6 }}>FOTO DES TAGES  ·  {relative(hero.m.date).toUpperCase()}</Text>
                <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 26, lineHeight: 32 }} numberOfLines={2}>{hero.m.title}</Text>
              </View>
            </Pressable>
            </Rise>
          ) : null}

          {notices.length ? <Rise index={3}>{notices.slice(0, 3)}</Rise> : null}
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
    <EmptyHome onDemo={() => void loadDemo()} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <PaperTexture />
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
          extraData={thumbs}
          initialNumToRender={3}
          maxToRenderPerBatch={4}
          windowSize={7}
          renderItem={({ item }) => {
            const idx = position.get(item.id) ?? 0;
            return <MemoryRow memory={item} idx={idx} last={idx === filtered.length - 1} look={homeStyle} thumbs={thumbs} />;
          }}
        />
      ) : (
        <PhotoGrid memories={filtered} header={header} />
      )}
      {everything.length ? (
        <Pressable
          onPress={() => void snapshot()}
          disabled={snapping}
          accessibilityLabel="Schnell festhalten"
          style={({ pressed }) => ({ position: 'absolute', right: 26, bottom: (data.settings.nav ?? 'leiste') === 'leiste' ? 88 : (data.settings.nav === 'reiter' ? 26 : 24), width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, opacity: pressed || snapping ? 0.6 : 1 })}
        >
          <Ionicons name="camera-outline" size={21} color={colors.text} />
        </Pressable>
      ) : null}
      {everything.length && (data.settings.nav ?? 'leiste') === 'leiste' ? (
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

const openMemory = (id: string) => router.push({ pathname: '/memory/[id]', params: { id } });

/** ein Eintrag im Zeitstrahl – wird nur neu gezeichnet, wenn sich an ihm selbst etwas ändert */
const MemoryRow = memo(function MemoryRow({ memory, idx, last, look }: { memory: Memory; idx: number; last: boolean; look: string; /** neue Vorschaubilder sind da */ thumbs: number }) {
  const open = () => openMemory(memory.id);
  const style = { marginBottom: look === 'faden' ? 0 : look === 'album' ? 40 : 30 };
  const card =
    look === 'album' ? <AlbumCard memory={memory} index={idx} onPress={open} /> : look === 'faden' ? <ThreadCard memory={memory} index={idx} first={idx === 0} last={last} onPress={open} /> : <MemoryCard memory={memory} onPress={open} />;
  // nur die ersten schweben herein – beim Scrollen soll nichts bremsen
  return idx < 3 ? (
    <Rise index={4 + idx} style={style}>
      {card}
    </Rise>
  ) : (
    <View style={style}>{card}</View>
  );
});

/** Easter Egg: die gemeinsame Zeit in Sekunden – tickt live */
function Seconds({ since }: { since: string }) {
  const { colors } = useTheme();
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    const t = setInterval(() => setNow(nowMs()), 1000);
    return () => clearInterval(t);
  }, []);
  const secs = Math.max(0, Math.floor((now - new Date(`${since}T00:00:00`).getTime()) / 1000));
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.primary, fontFamily: font.serif, fontSize: 44, lineHeight: 52, letterSpacing: -1 }}>{secs.toLocaleString('de-DE')}</Text>
      <Text style={{ color: colors.muted, fontFamily: font.hand, fontSize: 20 }}>Sekunden zusammen – und jede zählt 💞</Text>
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
      <CountUp value={n} style={{ color: colors.text, fontFamily: font.serif, fontSize: 64, lineHeight: 70, letterSpacing: -2 }} />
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
  const thumbs = useThumbs();
  const items = useMemo(() => memories.flatMap((m) => m.photos.map((p, i) => ({ key: `${m.id}-${i}`, p, video: isVideo(p), id: m.id, index: i }))), [memories]);
  return (
    <FlatList
      data={items}
      extraData={thumbs}
      numColumns={3}
      keyExtractor={(i) => i.key}
      ListHeaderComponent={header}
      ListEmptyComponent={<Txt variant="small" style={{ textAlign: 'center', marginTop: 30 }}>Noch keine Fotos.</Txt>}
      columnWrapperStyle={{ gap: 3 }}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 3, paddingBottom: 110 }}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push({ pathname: '/viewer', params: { id: item.id, index: String(item.index) } })}>
          <Image source={{ uri: thumbUri(item.p) }} style={{ width: size, height: size, borderRadius: 4, backgroundColor: colors.cardAlt }} contentFit="cover" recyclingKey={item.key} transition={200} />
          {item.video ? <Ionicons name="play-circle" size={24} color="rgba(255,255,255,0.9)" style={{ position: 'absolute', right: 6, bottom: 6 }} /> : null}
        </Pressable>
      )}
    />
  );
}
