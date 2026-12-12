import Ionicons from '@expo/vector-icons/Ionicons';
import { isCapsuleLocked } from '../../lib/capsule';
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
  const readyCaps = data.capsules.filter((c) => !c.openedAt && !isCapsuleLocked(c)).length;
  const lockedCaps = data.capsules.filter((c) => isCapsuleLocked(c)).length;

  return (
    <Page title="Pläne" kicker="Was noch kommt" bg="plans">
      <Pressable onPress={() => router.push('/question')} style={({ pressed }) => ({ backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 10, opacity: pressed ? 0.8 : 1 })}>
        <Txt variant="label" color={colors.primary}>Frage des Tages</Txt>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22, lineHeight: 29 }}>{question}</Text>
        <Txt variant="small">{answered ? 'Ihr habt beide geantwortet – ansehen' : entry?.a || entry?.b ? 'Eine Antwort fehlt noch' : 'Beide antworten verdeckt'}</Txt>
      </Pressable>

      {planned.length || trips.length ? (
        <View style={{ gap: 10 }}>
          <Txt variant="label">Demnächst</Txt>
          {[
            ...planned.slice(0, 4).map((m) => ({ key: m.id, date: m.date, title: m.title, sub: [m.time, m.place].filter(Boolean).join(' · '), icon: 'calendar-outline' as const, go: () => router.push({ pathname: '/memory/[id]', params: { id: m.id } }) })),
            ...trips.slice(0, 3).map((i) => ({ key: i.id, date: i.trip!.date!, title: i.text, sub: i.trip!.endDate ? `bis ${formatShort(i.trip!.endDate)}` : 'Reise', icon: 'airplane-outline' as const, go: () => router.push({ pathname: '/idea/[id]', params: { id: i.id } }) })),
          ]
            .sort((a, b) => (a.date < b.date ? -1 : 1))
            .map((t) => <Ticket key={t.key} date={t.date} title={t.title} sub={t.sub} icon={t.icon} onPress={t.go} />)}
        </View>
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

const MON = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** an upcoming date as a little admission ticket: date stub, perforation, handwritten countdown */
function Ticket({ date, title, sub, icon, onPress }: { date: string; title: string; sub: string; icon: 'calendar-outline' | 'airplane-outline'; onPress: () => void }) {
  const { colors } = useTheme();
  const d = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
  const notch = { position: 'absolute' as const, left: 74 - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.bg };
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      <View style={{ width: 74, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, backgroundColor: colors.cardAlt }}>
        <Text style={{ color: colors.primary, fontFamily: font.sansSemi, fontSize: 10.5, letterSpacing: 1.4 }}>{MON[d.getMonth()]}</Text>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 30, lineHeight: 34 }}>{d.getDate()}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 11 }}>{WD[d.getDay()]}</Text>
      </View>
      <View style={{ width: 0, borderLeftWidth: 1.5, borderColor: colors.border, borderStyle: 'dashed', marginVertical: 12 }} />
      <View style={{ flex: 1, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'center', gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name={icon} size={14} color={colors.muted} />
          <Text numberOfLines={1} style={{ flex: 1, color: colors.text, fontFamily: font.sansSemi, fontSize: 15.5 }}>{title}</Text>
        </View>
        {sub ? <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{sub}</Text> : null}
        <Text style={{ color: colors.primary, fontFamily: font.hand, fontSize: 20, marginTop: 1 }}>{countdown(date)}</Text>
      </View>
      <View style={[notch, { top: -9 }]} />
      <View style={[notch, { bottom: -9 }]} />
    </Pressable>
  );
}
