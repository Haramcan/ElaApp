import { useSyncExternalStore } from 'react';

import { cloudConfig, markCloudResult, onCloudChange, pullCloud, pushCloud, syncMedia, type CloudConfig, type MediaProgress } from './cloud';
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
function describeNews(before: AppData, after: AppData): string {
  const had = (list: { id: string }[]) => new Set(list.map((x) => x.id));
  const m = after.memories.filter((x) => !had(before.memories).has(x.id)).length;
  const c = after.capsules.filter((x) => !had(before.capsules).has(x.id)).length;
  const i = after.ideas.filter((x) => !had(before.ideas).has(x.id)).length;
  const parts: string[] = [];
  if (m) parts.push(m === 1 ? '1 neue Erinnerung' : `${m} neue Erinnerungen`);
  if (c) parts.push(c === 1 ? '1 neue Zeitkapsel' : `${c} neue Zeitkapseln`);
  if (i) parts.push(i === 1 ? '1 neuer Plan' : `${i} neue Pläne`);
  return parts.join(' · ');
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
        if (incoming.length) {
          const news = describeNews(before, current);
          if (news) {
            set({ news: `${partnerName(current)}: ${news}` });
            if (!opts.quiet) void notifyNow(current, `Neu von ${partnerName(current)} 💞`, news, '/');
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
