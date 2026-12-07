import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Group, Page } from '../../components/Page';
import { ListRow, Txt } from '../../components/ui';
import { countdown, dateKey, formatShort } from '../../lib/date';
import { upcomingDays } from '../../lib/days';
import { LISTS } from '../../lib/ideas';
import { questionFor } from '../../lib/questions';
import { sortMemories, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';

export default function Plans() {
  const { data } = useStore();
  const { colors } = useTheme();
  const today = dateKey();
  const planned = useMemo(() => sortMemories(data.memories.filter((m) => m.date > today)).reverse(), [data.memories, today]);
  const trips = data.ideas.filter((i) => !i.done && i.trip?.date && i.trip.date >= today).sort((a, b) => (a.trip!.date! < b.trip!.date! ? -1 : 1));
  const entry = data.answers.find((a) => a.date === today);
  const question = entry?.question ?? questionFor(today);
  const answered = !!(entry?.a && entry?.b);
  const nextDays = upcomingDays(data.days, data.settings.togetherSince, 366, today);
  const readyCaps = data.capsules.filter((c) => !c.openedAt && c.openAt <= today).length;
  const lockedCaps = data.capsules.filter((c) => c.openAt > today).length;

  return (
    <Page title="Pläne" kicker="Was noch kommt" bg="plans">
      <Pressable onPress={() => router.push('/question')} style={({ pressed }) => ({ backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 10, opacity: pressed ? 0.8 : 1 })}>
        <Txt variant="label" color={colors.primary}>Frage des Tages</Txt>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22, lineHeight: 29 }}>{question}</Text>
        <Txt variant="small">{answered ? 'Ihr habt beide geantwortet – ansehen' : entry?.a || entry?.b ? 'Eine Antwort fehlt noch' : 'Beide antworten verdeckt'}</Txt>
      </Pressable>

      {planned.length || trips.length ? (
        <Group title="Demnächst">
          {planned.slice(0, 4).map((m) => (
            <ListRow key={m.id} icon="calendar-outline" title={m.title} sub={`${formatShort(m.date)}${m.time ? ` · ${m.time}` : ''}${m.place ? ` · ${m.place}` : ''}`} onPress={() => router.push({ pathname: '/memory/[id]', params: { id: m.id } })} right={<Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13 }}>{countdown(m.date)}</Text>} />
          ))}
          {trips.slice(0, 3).map((i) => (
            <ListRow key={i.id} icon="airplane-outline" title={i.text} sub={formatShort(i.trip!.date!)} onPress={() => router.push({ pathname: '/idea/[id]', params: { id: i.id } })} right={<Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13 }}>{countdown(i.trip!.date!)}</Text>} />
          ))}
        </Group>
      ) : null}

      <Group title="Wichtige Tage">
        {nextDays.slice(0, 3).map((d) => (
          <ListRow key={d.id} icon={d.kind === 'geburtstag' ? 'gift-outline' : d.kind === 'jahrestag' ? 'heart-outline' : 'star-outline'} title={d.title} sub={[d.label, d.dateText].filter(Boolean).join(' · ')} onPress={() => router.push('/days')} right={<Text style={{ color: d.inDays <= 7 ? colors.primary : colors.muted, fontFamily: font.sansMedium, fontSize: 13 }}>{d.when}</Text>} />
        ))}
        <ListRow icon={nextDays.length ? 'calendar-outline' : 'add'} title={nextDays.length ? 'Alle Tage' : 'Geburtstage & Jahrestage eintragen'} onPress={() => router.push('/days')} />
      </Group>

      <Group title="Füreinander">
        <ListRow icon="gift-outline" title="Wunschliste" sub={data.gifts.length ? `${data.gifts.filter((g) => !g.done).length} Geschenkideen` : 'Heimlich Geschenkideen sammeln'} onPress={() => router.push('/gifts')} />
      </Group>

      <Group title="Bucketlist">
        {LISTS.map((l) => {
          const open = data.ideas.filter((i) => (i.list ?? 'dates') === l.value && !i.done).length;
          const done = data.ideas.filter((i) => (i.list ?? 'dates') === l.value && i.done).length;
          return <ListRow key={l.value} icon={`${l.icon}-outline` as never} title={l.label} sub={open || done ? `${open} offen · ${done} erlebt` : l.hint} onPress={() => router.push({ pathname: '/ideas', params: { list: l.value } })} />;
        })}
      </Group>

      <Group title="Zeitkapseln">
        <ListRow icon="gift-outline" title={readyCaps ? `${readyCaps} bereit zum Öffnen` : 'Zeitkapseln'} sub={data.capsules.length ? `${lockedCaps} verschlossen · ${data.capsules.filter((c) => c.openedAt).length} geöffnet` : 'Eine Nachricht an euer Zukunfts-Ich'} tint={readyCaps ? colors.primary : undefined} onPress={() => router.push('/capsules')} />
        <ListRow icon="add" title="Neue Zeitkapsel" onPress={() => router.push('/capsule/new')} />
      </Group>

      <View style={{ height: 10 }} />
    </Page>
  );
}
