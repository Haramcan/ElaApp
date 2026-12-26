import { File, Paths } from 'expo-file-system';
import { NavigationContext } from 'expo-router/react-navigation';
import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { WEB } from './storage';

/**
 * Hält die App flüssig: Dauer-Animationen laufen nur, wenn man sie auch sieht, und wird das Handy
 * langsam (älteres Gerät, Videoanruf nebenbei, Stromsparmodus), schaltet die App auf "leicht".
 */
export type Quality = 'auto' | 'schoen' | 'leicht';

interface Perf {
  /** die Start-Animation läuft noch */
  intro: boolean;
  /** die App ist im Vordergrund */
  active: boolean;
  /** dieses Handy ist generell eher langsam (gemessen bei der Start-Animation) */
  slowPhone: boolean;
  /** gerade ist es langsam, z. B. während eines Videoanrufs */
  slowNow: boolean;
  quality: Quality;
}

/** gemessen "langsam" gilt zwei Wochen, danach wird neu geschaut */
const REMEMBER_MS = 14 * 86400000;
const KEY = 'app2512-perf';
const file = () => new File(Paths.document, 'perf.json');

function readSlow(): boolean {
  try {
    const text = WEB ? (globalThis as any).localStorage?.getItem(KEY) : file().exists ? file().textSync() : null;
    const at = text ? (JSON.parse(text) as { slowAt?: number }).slowAt : 0;
    return !!at && Date.now() - at < REMEMBER_MS;
  } catch {
    return false;
  }
}
function writeSlow() {
  try {
    const text = JSON.stringify({ slowAt: Date.now() });
    if (WEB) (globalThis as any).localStorage?.setItem(KEY, text);
    else file().writeSync(text);
  } catch {
    // dann eben nächstes Mal wieder messen
  }
}

let state: Perf = { intro: true, active: true, slowPhone: readSlow(), slowNow: false, quality: 'auto' };
const subs = new Set<() => void>();
function set(p: Partial<Perf>) {
  if ((Object.keys(p) as (keyof Perf)[]).every((k) => state[k] === p[k])) return;
  state = { ...state, ...p };
  subs.forEach((s) => s());
}
const subscribe = (cb: () => void) => {
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
};

// "inactive" (Mitteilungszentrale, Anruf-Banner) zählt weiter als sichtbar
AppState.addEventListener('change', (s) => set({ active: s !== 'background' }));

const lite = (p: Perf) => p.quality === 'leicht' || (p.quality === 'auto' && (p.slowPhone || p.slowNow));
export const isLite = () => lite(state);
/** weniger Effekte? */
export const useLite = () => useSyncExternalStore(subscribe, isLite, isLite);
export const setQuality = (quality: Quality) => set({ quality });

export const introRunning = () => state.intro;
export const useIntroRunning = () => useSyncExternalStore(subscribe, introRunning, introRunning);
const waiting = new Set<() => void>();
/** die Start-Animation ist vorbei: jetzt darf alles andere loslegen */
export function introOver() {
  set({ intro: false });
  const jobs = [...waiting];
  waiting.clear();
  jobs.forEach((j) => j());
}
/** führt etwas Schweres erst nach der Start-Animation aus; gibt eine Funktion zum Abbrechen zurück */
export function afterIntro(job: () => void, delay = 0): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = () => {
    timer = setTimeout(job, delay);
  };
  if (state.intro) waiting.add(start);
  else start();
  return () => {
    waiting.delete(start);
    if (timer) clearTimeout(timer);
  };
}

// falls die Animation hängen bleibt (z. B. App im Hintergrund gestartet): der Abgleich darf nicht ewig warten
setTimeout(introOver, 45000);

/** Bilder pro Sekunde während der Start-Animation */
export function reportIntro(fps: number) {
  if (fps > 0 && fps < 42 && state.quality !== 'schoen') {
    writeSlow();
    set({ slowPhone: true });
  }
}

let bad = 0;
let good = 0;
/** kurze Messung zwischendurch: zweimal schlecht → leicht, dreimal gut → wieder schön */
export function reportNow(fps: number) {
  if (fps < 45) {
    bad++;
    good = 0;
  } else {
    good++;
    bad = 0;
  }
  if (bad >= 2) set({ slowNow: true });
  else if (good >= 3) set({ slowNow: false });
}

const mayLoop = () => !state.intro && state.active && !lite(state);
/**
 * Dürfen Dauer-Animationen (Pulsieren, Wackeln, langsamer Zoom) gerade laufen?
 * Nur bei sichtbarem Bildschirm, nach der Start-Animation und wenn das Handy Luft hat.
 */
export function useLoops(): boolean {
  const ok = useSyncExternalStore(subscribe, mayLoop, mayLoop);
  const nav = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => nav?.isFocused() ?? true);
  useEffect(() => {
    if (!nav) return;
    const a = nav.addListener('focus', () => setFocused(true));
    const b = nav.addListener('blur', () => setFocused(false));
    return () => {
      a();
      b();
    };
  }, [nav]);
  return ok && focused;
}
