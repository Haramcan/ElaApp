import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, Txt } from '../components/ui';
import { dateKey, daysBetween, formatShort, monthName, parseKey, relative } from '../lib/date';
import { KINDS } from '../lib/kinds';
import { sortMemories, useStore } from '../lib/store';
import { radius, useTheme } from '../lib/theme';

export default function Review() {
  const { data } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const all = useMemo(() => sortMemories(data.memories.filter((m) => m.date <= dateKey())), [data.memories]);

  const stats = useMemo(() => {
    const photos = all.reduce((n, m) => n + m.photos.length, 0);
    const byKind = KINDS.map((k) => ({ ...k, n: all.filter((m) => m.kind === k.value).length })).filter((k) => k.n > 0).sort((a, b) => b.n - a.n);
    const byYear = new Map<number, number>();
    const byMonth = new Array(12).fill(0) as number[];
    const places = new Map<string, number>();
    for (const m of all) {
      const d = parseKey(m.date);
      byYear.set(d.getFullYear(), (byYear.get(d.getFullYear()) ?? 0) + 1);
      byMonth[d.getMonth()]++;
      if (m.place) {
        const p = m.place.trim();
        places.set(p, (places.get(p) ?? 0) + 1);
      }
    }
    const topMonth = byMonth.indexOf(Math.max(...byMonth));
    const topPlaces = [...places.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const rated = all.filter((m) => m.rating);
    const best = [...rated].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (a.date < b.date ? 1 : -1)).slice(0, 3);
    const first = all.at(-1);
    const ideasDone = data.ideas.filter((i) => i.done).length;
    const travelDone = data.ideas.filter((i) => i.done && i.list === 'reisen').length;
    const lastMonth = all[0]?.date.slice(0, 7) ?? dateKey().slice(0, 7);
    return { lastMonth, photos, byKind, byYear: [...byYear.entries()].sort((a, b) => b[0] - a[0]), topMonth, topPlaces, best, first, ideasDone, travelDone };
  }, [all, data.ideas]);

  if (!all.length) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 10 }}>
        <Ionicons name="stats-chart" size={40} color={colors.primary} />
        <Txt variant="h2">Noch nichts zum Zurückblicken</Txt>
        <Txt variant="small" style={{ textAlign: 'center' }}>Sobald ihr Erinnerungen anlegt, seht ihr hier eure Statistik.</Txt>
      </View>
    );
  }

  const maxKind = Math.max(...stats.byKind.map((k) => k.n));
  const maxYear = Math.max(...stats.byYear.map(([, n]) => n));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 30 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat icon="heart" value={all.length} label="Erinnerungen" />
        <Stat icon="images" value={stats.photos} label="Fotos" />
        <Stat icon="checkmark-done" value={stats.ideasDone} label="Bucketlist erledigt" />
      </View>

      <Pressable onPress={() => router.push({ pathname: '/month', params: { m: stats.lastMonth } })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primary, borderRadius: radius.lg, padding: 16, opacity: pressed ? 0.85 : 1 })}>
        <Ionicons name="grid" size={24} color="#fff" />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Monatsrückblick</Text>
          <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>Collage aus den Fotos eines Monats – zum Teilen</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#fff" />
      </Pressable>

      {stats.first ? (
        <Pressable onPress={() => router.push({ pathname: '/memory/[id]', params: { id: stats.first!.id } })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="flag" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Txt variant="label">Eure erste Erinnerung</Txt>
              <Txt variant="h2">{stats.first.title}</Txt>
              <Txt variant="small">{formatShort(stats.first.date)} · {relative(stats.first.date)} · seitdem {daysBetween(stats.first.date, dateKey())} Tage</Txt>
            </View>
          </Card>
        </Pressable>
      ) : null}

      <Card style={{ gap: 10 }}>
        <Txt variant="label">Was ihr am meisten macht</Txt>
        {stats.byKind.map((k) => (
          <Bar key={k.value} icon={k.icon} label={k.label} n={k.n} max={maxKind} />
        ))}
      </Card>

      <Card style={{ gap: 10 }}>
        <Txt variant="label">Pro Jahr</Txt>
        {stats.byYear.map(([y, n]) => (
          <Bar key={y} icon="calendar" label={String(y)} n={n} max={maxYear} />
        ))}
        <Txt variant="small">Euer aktivster Monat: {monthName(stats.topMonth)}</Txt>
      </Card>

      {stats.topPlaces.length ? (
        <Card style={{ gap: 8 }}>
          <Txt variant="label">Lieblingsorte</Txt>
          {stats.topPlaces.map(([p, n], i) => (
            <View key={p} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ width: 22, color: colors.primary, fontWeight: '800' }}>{i + 1}.</Text>
              <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 15.5 }} numberOfLines={1}>{p}</Text>
              <Text style={{ color: colors.muted }}>{n}×</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {stats.best.length ? (
        <Card style={{ gap: 8 }}>
          <Txt variant="label">Am schönsten bewertet</Txt>
          {stats.best.map((m) => (
            <Pressable key={m.id} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
              <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 15.5 }} numberOfLines={1}>{m.title}</Text>
              <View style={{ flexDirection: 'row' }}>
                {Array.from({ length: m.rating ?? 0 }, (_, i) => <Ionicons key={i} name="heart" size={14} color={colors.primary} />)}
              </View>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {stats.travelDone ? <Txt variant="small" style={{ textAlign: 'center' }}>✈️ {stats.travelDone} Reiseziele von der Bucketlist schon erlebt</Txt> : null}
    </ScrollView>
  );
}

function Stat({ icon, value, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; value: number; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 4 }}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>{value}</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={2}>{label}</Text>
    </View>
  );
}

function Bar({ icon, label, n, max }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; n: number; max: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon} size={14} color={colors.primary} />
        <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 14.5 }}>{label}</Text>
        <Text style={{ color: colors.muted, fontWeight: '700' }}>{n}</Text>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(4, (n / max) * 100)}%`, height: '100%', backgroundColor: colors.primary, borderRadius: 4 }} />
      </View>
    </View>
  );
}
