import { useSyncExternalStore } from 'react';

import { cloudConfig, confirmPull, markCloudResult, onCloudChange, pullCloud, pushCloud, readKnown, syncMedia, writeKnown, type CloudConfig, type MediaProgress } from './cloud';
import { notifyNow, questionNews } from './notifications';
import { activeSub, sendPush } from './push';
import type { AppData, HuntProgress, Person, QuestionAnswer } from './types';

/** läuft gerade ein Abgleich, und wie weit ist er */
export interface CloudState {
  config: CloudConfig | null;
  running: boolean;
  phase: string;
  media: MediaProgress | null;
  /** was zuletzt vom anderen Handy kam */
  news: string;
}

let state: CloudState = { config: cloudConfig(), running: false, phase: '', media: null, news: '' };
const subs = new Set<() => void>();
function set(p: Partial<CloudState>) {
  state = { ...state, ...p };
  subs.forEach((s) => s());
}
onCloudChange(() => set({ config: cloudConfig() }));

export function useCloud(): CloudState {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    () => state,
    () => state,
  );
}

export interface SyncDeps {
  getData: () => AppData;
  mergeData: (incoming: AppData) => { data: AppData };
}

function partnerName(d: AppData): string {
  const me = d.settings.me;
  if (!me) return 'Dein Schatz';
  return (me === 'a' ? d.settings.person2 : d.settings.person1)?.trim() || 'Dein Schatz';
}

type Ids = { id: string }[];
/** das Nötigste, um später zu sehen, was neu ist */
interface Known {
  memories: Ids;
  capsules: Ids;
  ideas: Ids;
  letters?: { id: string; openedAt?: number }[];
  thoughts?: Ids;
  mails?: Ids;
  hunts?: { id: string; version: number; progress?: HuntProgress }[];
  reunion?: { updatedAt: number };
  answers: QuestionAnswer[];
}

/** was ist neu dazugekommen – für eine kleine Nachricht */
function describeNews(before: Known, after: AppData): { title?: string; body: string } | null {
  const me = after.settings.me;
  const partner = partnerName(after);
  const had = (list: { id: string }[] = []) => new Set(list.map((x) => x.id));
  const m = after.memories.filter((x) => !had(before.memories).has(x.id)).length;
  const c = after.capsules.filter((x) => !had(before.capsules).has(x.id)).length;
  const i = after.ideas.filter((x) => !had(before.ideas).has(x.id)).length;
  const oldLetters = had(before.letters);
  const letters = (after.letters ?? []).filter((l) => l.text && !oldLetters.has(l.id) && (!me || l.to === me)).length;
  const openedMine = me ? (after.letters ?? []).filter((l) => l.from === me && l.openedAt && !before.letters?.find((b) => b.id === l.id)?.openedAt) : [];
  const oldThoughts = had(before.thoughts);
  const hearts = me ? (after.thoughts ?? []).filter((t) => t.from !== me && !oldThoughts.has(t.id)).length : 0;

  // das Persönlichste zuerst als Überschrift
  if (hearts) return { title: `${partner} denkt an dich 💭`, body: hearts > 1 ? `${hearts}× an dich gedacht` : 'Tipp, um zurückzudenken 💞' };
  // Schatzsuche: der Ersteller sieht, wie weit es ist
  for (const h of after.hunts ?? []) {
    if (!me || h.from !== me) continue;
    const p = h.progress?.version === h.version ? h.progress : undefined;
    const old = before.hunts?.find((x) => x.id === h.id)?.progress;
    const was = old?.version === h.version ? old.step : 0;
    if (p?.finishedAt && was < h.count) return { title: `${partner} hat den Schatz gefunden! 🎁`, body: `Alle ${h.count} Stationen geschafft – mit ${p.hints} Hinweisen.` };
    if (p && p.step > was) return { title: `${partner} hat Station ${p.step} gelöst 🗺️`, body: `Noch ${h.count - p.step} bis zum Schatz.` };
    const oldStart = old?.version === h.version ? old.startedAt : undefined;
    if (p?.startedAt && !oldStart) return { title: `${partner} hat die Schatzsuche gestartet! 🧭`, body: `${h.count} Stationen – mal sehen, wie lange es dauert.` };
  }
  const oldMails = had(before.mails);
  const mails = (after.mails ?? []).filter((x) => !oldMails.has(x.id) && (!me || x.to === me)).length;
  if (mails) return { title: `Post von ${partner} 📬`, body: mails > 1 ? `${mails} neue Briefe im Briefkasten` : 'Ein neuer Brief liegt im Briefkasten' };
  const posted = after.memories.find((x) => x.story && !had(before.memories).has(x.id));
  if (posted) return { title: `${partner} hat eine neue Story ✨`, body: 'Tipp auf den Kreis oben auf der Startseite.' };
  if (letters) return { title: `Ein Brief von ${partner} 💌`, body: letters > 1 ? `${letters} neue „Öffne mich, wenn …“-Briefe` : 'Ein neuer „Öffne mich, wenn …“-Brief wartet' };
  if (openedMine.length) return { title: `${partner} hat deinen Brief geöffnet 💌`, body: 'Ob er gerade gebraucht wurde?' };
  const parts: string[] = [];
  if (m) parts.push(m === 1 ? '1 neue Erinnerung' : `${m} neue Erinnerungen`);
  if (c) parts.push(c === 1 ? '1 neue Zeitkapsel' : `${c} neue Zeitkapseln`);
  if (i) parts.push(i === 1 ? '1 neuer Plan' : `${i} neue Pläne`);
  if (after.reunion?.date && after.reunion.updatedAt !== before.reunion?.updatedAt) parts.push('Wiedersehen eingetragen');
  return parts.length ? { body: parts.join(' · ') } : null;
}

const newsUrl = (title?: string) => (title?.startsWith('Post') ? '/mailbox' : title?.includes('Brief') ? '/letters' : /Schatz|Station/.test(title ?? '') ? '/hunt/edit' : '/');

// ---------- dem anderen Handy Bescheid geben

const ids = (l: Ids = []): Ids => l.map(({ id }) => ({ id }));
const other = (p: Person): Person => (p === 'a' ? 'b' : 'a');
function knownOf(d: AppData): Known {
  return {
    memories: ids(d.memories),
    capsules: ids(d.capsules),
    ideas: ids(d.ideas),
    letters: (d.letters ?? []).map(({ id, openedAt }) => ({ id, openedAt })),
    thoughts: ids(d.thoughts),
    mails: ids(d.mails),
    hunts: (d.hunts ?? []).map(({ id, version, progress }) => ({ id, version, progress })),
    reunion: d.reunion && { updatedAt: d.reunion.updatedAt },
    answers: d.answers.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5),
  };
}
/** was vom anderen Handy kam, muss man dort nicht melden */
function addKnown(k: Known, d: AppData): Known {
  const n = knownOf(d);
  const plus = <T extends { id: string }>(a: T[] = [], b: T[] = []) => {
    const have = new Set(a.map((x) => x.id));
    return [...a, ...b.filter((x) => !have.has(x.id))];
  };
  const answers = new Map(k.answers.map((a) => [a.date, a]));
  for (const a of n.answers) answers.set(a.date, { ...a, ...answers.get(a.date) });
  return {
    memories: plus(k.memories, n.memories),
    capsules: plus(k.capsules, n.capsules),
    ideas: plus(k.ideas, n.ideas),
    letters: plus(k.letters, n.letters),
    thoughts: plus(k.thoughts, n.thoughts),
    mails: plus(k.mails, n.mails),
    hunts: plus(k.hunts, n.hunts),
    reunion: (n.reunion?.updatedAt ?? 0) > (k.reunion?.updatedAt ?? 0) ? n.reunion : k.reunion,
    answers: [...answers.values()],
  };
}

let known: Known | null | undefined;
let told: AppData | null = null;
let tellAgain = 0;
function saveKnown(k: Known) {
  known = k;
  writeKnown(k);
}

/** nach dem Senden: Mitteilung direkt an das andere Handy, auch wenn die App dort zu ist */
async function tellPartner(d: AppData, deps: SyncDeps) {
  const me = d.settings.me;
  if (!me || told === d || Date.now() < tellAgain) return;
  if (known === undefined) known = readKnown<Known>();
  const to = other(me);
  const sub = known ? activeSub(d, to) : null;
  if (known && sub) {
    const seenByThem: AppData = { ...d, settings: { ...d.settings, me: to } };
    const news = describeNews(known, seenByThem);
    const q = news ? null : questionNews(known, seenByThem);
    const sender = partnerName(seenByThem);
    const msg = news ? { title: news.title ?? `Neu von ${sender} 💞`, body: news.body, url: newsUrl(news.title) } : q ? { ...q, url: '/question' } : null;
    if (msg) {
      const r = await sendPush(sub, msg.title, msg.body, msg.url);
      if (r === 'later') {
        tellAgain = Date.now() + 30000; // gleich nochmal
        return;
      }
      if (r === 'gone') deps.mergeData({ ...d, push: { ...d.push, [to]: { ...sub, gone: true } } });
    }
  }
  saveKnown(knownOf(d));
  told = d;
}

let pending: Promise<void> | null = null;
let again = false;
let media: Promise<void> | null = null;
let mediaAt = 0;

/** Fotos laufen für sich – ein Herz oder Brief wartet nicht mehr auf sie */
function runMedia(deps: SyncDeps): Promise<void> {
  if (media) return media;
  mediaAt = Date.now();
  media = (async () => {
    try {
      let d: AppData;
      do {
        d = deps.getData();
        await syncMedia(d, (m) => set({ media: m.up < m.upTotal || m.down < m.downTotal ? m : null }));
      } while (deps.getData() !== d);
    } catch (e) {
      markCloudResult(false, e instanceof Error ? e.message : String(e));
    } finally {
      set({ media: null });
      media = null;
    }
  })();
  return media;
}

/**
 * Holt, führt zusammen, schickt den eigenen Stand – danach die Fotos. Läuft nie doppelt.
 * poll: das regelmäßige Nachsehen, meldet sich nur, wenn sich etwas tut.
 */
export async function runCloudSync(deps: SyncDeps, opts: { quiet?: boolean; poll?: boolean } = {}): Promise<void> {
  if (!cloudConfig()) return;
  if (pending) {
    if (opts.poll) return;
    again = true;
  } else pending = syncState(deps, opts);
  await pending;
  if (!opts.poll) await runMedia(deps);
  else if (Date.now() - mediaAt > 30000) void runMedia(deps);
}

async function syncState(deps: SyncDeps, opts: { quiet?: boolean; poll?: boolean }): Promise<void> {
  try {
    do {
      again = false;
      if (!opts.poll) set({ running: true, phase: 'Abgleich …' });
      const before = deps.getData();
      let current = before;
      const incoming = await pullCloud();
      if (incoming.length && known === undefined) known = readKnown<Known>();
      for (const d of incoming) {
        current = deps.mergeData(d).data;
        if (known) saveKnown(addKnown(known, d));
      }
      confirmPull();
      if (incoming.length) {
        const news = describeNews(before, current);
        if (news) {
          set({ news: `${partnerName(current)}: ${news.title ?? news.body}` });
          // ist dieses Handy für Sofort-Mitteilungen angemeldet, kam die Nachricht schon darüber
          if (!opts.quiet && !activeSub(current, current.settings.me)) void notifyNow(current, news.title ?? `Neu von ${partnerName(current)} 💞`, news.body, newsUrl(news.title));
        }
      }
      if (!opts.poll) set({ phase: 'Senden …' });
      const sent = await pushCloud(current);
      await tellPartner(current, deps);
      const c = cloudConfig();
      if (!opts.poll || sent || incoming.length || c?.lastError || Date.now() - (c?.lastSync ?? 0) > 60000) markCloudResult(true);
    } while (again);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!opts.poll || cloudConfig()?.lastError !== msg) markCloudResult(false, msg);
  } finally {
    if (state.running) set({ running: false, phase: '' });
    pending = null;
  }
}
