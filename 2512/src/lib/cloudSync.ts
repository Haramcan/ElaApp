import { useSyncExternalStore } from 'react';

import { cloudConfig, confirmPull, markCloudResult, onCloudChange, pullCloud, pushCloud, syncMedia, type CloudConfig, type MediaProgress } from './cloud';
import { notifyNow } from './notifications';
import type { AppData } from './types';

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

/** was ist neu dazugekommen – für eine kleine Nachricht */
function describeNews(before: AppData, after: AppData): { title?: string; body: string } | null {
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
  if (letters) return { title: `Ein Brief von ${partner} 💌`, body: letters > 1 ? `${letters} neue „Öffne mich, wenn …“-Briefe` : 'Ein neuer „Öffne mich, wenn …“-Brief wartet' };
  if (openedMine.length) return { title: `${partner} hat deinen Brief geöffnet 💌`, body: 'Ob er gerade gebraucht wurde?' };
  const parts: string[] = [];
  if (m) parts.push(m === 1 ? '1 neue Erinnerung' : `${m} neue Erinnerungen`);
  if (c) parts.push(c === 1 ? '1 neue Zeitkapsel' : `${c} neue Zeitkapseln`);
  if (i) parts.push(i === 1 ? '1 neuer Plan' : `${i} neue Pläne`);
  if (after.reunion?.date && after.reunion.updatedAt !== before.reunion?.updatedAt) parts.push('Wiedersehen eingetragen');
  return parts.length ? { body: parts.join(' · ') } : null;
}

let pending: Promise<void> | null = null;
let again = false;

/** holt, führt zusammen, schickt den eigenen Stand, gleicht Fotos ab. Läuft nie doppelt. */
export function runCloudSync(deps: SyncDeps, opts: { media?: boolean; quiet?: boolean } = {}): Promise<void> {
  if (!cloudConfig()) return Promise.resolve();
  if (pending) {
    again = true;
    return pending;
  }
  pending = (async () => {
    try {
      do {
        again = false;
        set({ running: true, phase: 'Abgleich …' });
        const before = deps.getData();
        let current = before;
        const incoming = await pullCloud();
        for (const d of incoming) current = deps.mergeData(d).data;
        confirmPull();
        if (incoming.length) {
          const news = describeNews(before, current);
          if (news) {
            set({ news: `${partnerName(current)}: ${news.title ?? news.body}` });
            if (!opts.quiet) void notifyNow(current, news.title ?? `Neu von ${partnerName(current)} 💞`, news.body, news.title?.startsWith('Post') ? '/mailbox' : news.title?.includes('Brief') ? '/letters' : /Schatz|Station/.test(news.title ?? '') ? '/hunt/edit' : '/');
          }
        }
        set({ phase: 'Senden …' });
        await pushCloud(current);
        if (opts.media !== false) {
          set({ phase: 'Fotos …' });
          await syncMedia(current, (media) => set({ media }));
        }
        markCloudResult(true);
      } while (again);
    } catch (e) {
      markCloudResult(false, e instanceof Error ? e.message : String(e));
    } finally {
      set({ running: false, phase: '', media: null });
      pending = null;
    }
  })();
  return pending;
}
