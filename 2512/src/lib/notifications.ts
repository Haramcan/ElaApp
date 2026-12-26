import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { dateKey, daysBetween, nextAnniversary, nextYearly, parseKey } from './date';
import { dayLabel } from './days';
import { questionFor } from './questions';
import { signingExpiry } from './signing';
import { DEFAULT_NOTIFY, type AppData } from './types';

const CHANNEL_ID = 'erinnerungen';
export const notificationsSupported = Platform.OS === 'android' || Platform.OS === 'ios';
const DAYS_AHEAD = 45;

let handlerSet = false;
let lastSig = '';

export function setupNotificationHandler() {
  if (!notificationsSupported || handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Erinnerungen',
    description: 'Heute vor einem Jahr, Jahrestage, geplante Dates, Zeitkapseln',
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: '#E0456B',
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!notificationsSupported) return false;
  await ensureChannel();
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

export interface Planned {
  date: Date;
  title: string;
  body: string;
  url: string;
}

const yearsWord = (n: number) => (n === 1 ? 'einem Jahr' : `${n} Jahren`);

/** all notifications for the next weeks (pure – easy to test) */
export function planNotifications(data: AppData, now: Date = new Date()): Planned[] {
  const cfg = { ...DEFAULT_NOTIFY, ...data.settings.notify };
  // iPhone mit Sideloadly: an das Erneuern erinnern – auch wenn die anderen Benachrichtigungen aus sind
  const signing: Planned[] = [];
  const exp = signingExpiry();
  if (exp) {
    const evening = new Date(exp.getTime() - 86_400_000);
    evening.setHours(19, 0, 0, 0);
    const body = 'Kurz das iPhone an den PC und mit Sideloadly erneuern – deine Daten bleiben.';
    signing.push({ date: evening, title: 'Morgen läuft 2512 ab ⏳', body, url: '/settings' });
    signing.push({ date: new Date(exp.getTime() - 3 * 3_600_000), title: '2512 läuft in 3 Stunden ab ⏳', body, url: '/settings' });
  }
  if (!cfg.enabled) return signing.filter((p) => p.date.getTime() > now.getTime() + 30_000);
  const out: Planned[] = [...signing];
  const today = dateKey(now);
  const at = (key: string, hour = cfg.hour, minute = 0) => {
    const d = parseKey(key);
    d.setHours(hour, minute, 0, 0);
    return d;
  };
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const key = dateKey(day);
    const mmdd = key.slice(5);

    if (cfg.onThisDay) {
      const past = data.memories.filter((m) => m.date.slice(5) === mmdd && m.date < key);
      if (past.length) {
        const m = past.sort((a, b) => (a.date < b.date ? 1 : -1))[0];
        const years = parseKey(key).getFullYear() - parseKey(m.date).getFullYear();
        out.push({ date: at(key), title: `Heute vor ${yearsWord(years)} 💭`, body: past.length > 1 ? `„${m.title}“ und ${past.length - 1} weitere Erinnerung(en)` : `„${m.title}“${m.place ? ` · ${m.place}` : ''}`, url: `/memory/${m.id}` });
      }
    }
    if (cfg.anniversary && data.settings.togetherSince) {
      const next = nextAnniversary(data.settings.togetherSince, key);
      if (next.inDays === 0 && next.years > 0) out.push({ date: at(key), title: `${next.years}. Jahrestag! ❤️`, body: 'Heute ist euer Tag – Zeit für eine neue Erinnerung.', url: '/' });
      if (next.inDays === 3 && next.years > 0) out.push({ date: at(key, cfg.hour, 5), title: 'In 3 Tagen ist Jahrestag', body: `Euer ${next.years}. Jahrestag – schon was geplant?`, url: '/ideas' });
      const days = daysBetween(data.settings.togetherSince, key);
      if (days > 0 && days % 100 === 0) out.push({ date: at(key, cfg.hour, 10), title: `${days} Tage zusammen 🎉`, body: 'Ein kleines Jubiläum!', url: '/' });
    }
    if (cfg.anniversary) {
      for (const d of data.days ?? []) {
        const n = nextYearly(d.date, key);
        if (n.inDays !== 0 && n.inDays !== 3) continue;
        const label = dayLabel(d, n.count);
        if (n.inDays === 0) out.push({ date: at(key, cfg.hour, 3), title: `Heute: ${d.title}`, body: label && label !== d.title ? `${label} – nicht vergessen!` : 'Nicht vergessen!', url: '/days' });
        else if (n.inDays === 3) out.push({ date: at(key, cfg.hour, 4), title: `In 3 Tagen: ${d.title}`, body: d.kind === 'geburtstag' ? 'Schon ein Geschenk? Schau in die Wunschliste.' : label || 'Bald ist es so weit.', url: d.kind === 'geburtstag' ? '/gifts' : '/days' });
      }
    }
    if (cfg.planned) {
      for (const m of data.memories.filter((x) => x.date === key && x.date >= today)) {
        out.push({ date: at(key, cfg.hour, 15), title: `Heute: ${m.title}`, body: m.time ? `Um ${m.time} Uhr${m.place ? ` · ${m.place}` : ''}` : (m.place ?? 'Euer geplantes Date ist heute!'), url: `/memory/${m.id}` });
      }
      for (const idea of data.ideas.filter((x) => !x.done && x.trip?.date === key)) {
        out.push({ date: at(key, cfg.hour, 20), title: `Heute geht’s los: ${idea.text}`, body: 'Packliste schon abgehakt?', url: `/idea/${idea.id}` });
      }
      // the evening before a trip / a departure, and a few hours before it
      const tomorrow = dateKey(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1));
      for (const idea of data.ideas.filter((x) => !x.done && x.trip)) {
        const t = idea.trip!;
        const open = t.checklist.filter((c) => !c.done).length;
        const departures = (t.bookings ?? []).filter((b) => b.kind === 'flug' || b.kind === 'zug' || b.kind === 'auto');
        for (const b of departures.filter((x) => x.date === tomorrow)) {
          const what = `${b.kind === 'flug' ? 'Flug' : b.kind === 'zug' ? 'Zug' : 'Mietwagen'}${b.title ? ` ${b.title}` : ''}`;
          out.push({ date: at(key, 19, 0), title: `Morgen${b.time ? ` ${b.time}` : ''}: ${what}`, body: `${b.from ? `Ab ${b.from}. ` : ''}${b.kind === 'flug' ? 'Reisepass & Bordkarte dabei?' : 'Tickets dabei?'}${open ? ` Noch ${open} Sachen auf der Packliste.` : ''}`, url: `/idea/${idea.id}` });
        }
        if (t.date === tomorrow && !departures.some((x) => x.date === tomorrow)) {
          out.push({ date: at(key, 19, 0), title: `Morgen geht’s nach ${idea.text} ✈️`, body: open ? `Noch ${open} Sachen auf der Packliste.` : 'Alles gepackt – gute Reise!', url: `/idea/${idea.id}` });
        }
        for (const b of departures.filter((x) => x.date === key && x.time)) {
          const [h, m] = b.time!.split(':').map(Number);
          const when = at(key, h, m);
          when.setHours(when.getHours() - 3);
          out.push({ date: when, title: `In 3 Stunden: ${b.kind === 'flug' ? 'Flug' : b.kind === 'zug' ? 'Zug' : 'Mietwagen'}${b.title ? ` ${b.title}` : ''}`, body: [b.from ? `Ab ${b.from}` : '', b.code ? `Buchung ${b.code}` : ''].filter(Boolean).join(' · ') || 'Gute Reise!', url: `/idea/${idea.id}` });
        }
      }
    }
    if (cfg.capsules) {
      for (const c of data.capsules.filter((x) => x.openAt === key && !x.openedAt)) {
        const [ch, cm] = (c.openTime ?? '').split(':').map(Number);
        out.push({ date: c.openTime ? at(key, ch || 0, cm || 0) : at(key, cfg.hour, 25), title: 'Eine Zeitkapsel ist bereit 🎁', body: `„${c.title}“ kann jetzt geöffnet werden.`, url: `/capsule/${c.id}` });
      }
    }
    if (cfg.question) {
      // only as long as you have not answered yet
      const me = data.settings.me;
      const entry = data.answers.find((a) => a.date === key);
      const mine = me ? entry?.[me] : entry?.a && entry?.b;
      if (!mine) {
        const partner = me ? (me === 'a' ? 'b' : 'a') : undefined;
        const name = partner ? ((partner === 'a' ? data.settings.person1 : data.settings.person2)?.trim() ?? '') : '';
        const theyDid = partner && entry?.[partner];
        out.push({
          date: at(key, 19),
          title: theyDid && name ? `${name} hat schon geantwortet 💬` : 'Die Frage des Tages wartet auf dich 💬',
          body: entry?.question ?? questionFor(key),
          url: '/question',
        });
      }
    }
  }
  // Schatzsuche: genau zur Startzeit eine Überraschung – unabhängig von den anderen Schaltern
  const me = data.settings.me;
  const hunts: typeof out = [];
  for (const h of data.hunts ?? []) {
    if (me && h.to !== me) continue;
    if (h.progress?.version === h.version && h.progress.startedAt) continue;
    hunts.push({ date: new Date(h.startsAt), title: 'Eine Schatzsuche wartet auf dich 🗺️', body: `„${h.title}“ – starte sie, wann du bereit bist.`, url: `/hunt/${h.id}` });
  }
  return [...hunts, ...out].filter((p) => p.date.getTime() > now.getTime() + 30_000).slice(0, 60);
}

/** cancels and re-plans all notifications when something relevant changed */
export async function syncNotifications(data: AppData): Promise<void> {
  if (!notificationsSupported) return;
  try {
    const plan = planNotifications(data);
    const sig = JSON.stringify(plan.map((p) => [p.date.getTime(), p.title, p.body]));
    if (sig === lastSig) return;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && plan.length) return;
    await ensureChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const p of plan) {
      await Notifications.scheduleNotificationAsync({
        content: { title: p.title, body: p.body, data: { url: p.url } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.date, channelId: CHANNEL_ID },
      });
    }
    lastSig = sig;
  } catch (e) {
    console.warn('Benachrichtigungen konnten nicht geplant werden', e);
  }
}

/** shows a notification right away (e.g. after a sync) – only if notifications are switched on */
export async function notifyNow(data: AppData, title: string, body: string, url: string): Promise<void> {
  if (!notificationsSupported || !{ ...DEFAULT_NOTIFY, ...data.settings.notify }.enabled) return;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({ content: { title, body, data: { url } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNEL_ID } });
  } catch {
    // not important
  }
}

/** after a sync: tell me when my partner answered today's question */
export function questionNews(before: Pick<AppData, 'answers'>, after: AppData): { title: string; body: string } | null {
  const me = after.settings.me;
  if (!me) return null;
  const partner = me === 'a' ? 'b' : 'a';
  const today = dateKey();
  const was = before.answers.find((a) => a.date === today);
  const now = after.answers.find((a) => a.date === today);
  if (!now?.[partner] || was?.[partner]) return null;
  const name = (partner === 'a' ? after.settings.person1 : after.settings.person2)?.trim() || 'Dein Schatz';
  if (now[me]) return { title: 'Ihr habt beide geantwortet 💞', body: `Schau dir an, was ${name} geschrieben hat.` };
  return { title: `${name} hat die Frage des Tages beantwortet 💬`, body: `Jetzt du – dann seht ihr beide Antworten: „${now.question}“` };
}

export async function sendTestNotification(): Promise<boolean> {
  if (!(await requestNotificationPermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Heute vor einem Jahr 💭', body: 'So sehen die Erinnerungen von 2512 aus.', data: { url: '/' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL_ID },
  });
  return true;
}
