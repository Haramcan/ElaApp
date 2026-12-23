import { useEffect, useSyncExternalStore } from 'react';

/**
 * Immer nur ein Popup: Willkommensbrief, Benachrichtigungs-Frage, Post und Schatzsuche stellen sich an.
 * Kleinere Zahl = wichtiger. Vor dem Ende der Start-Animation kommt keins.
 */
export const PRIO = { egg: 0, welcome: 1, notify: 2, mail: 3, hunt: 4 } as const;
type Id = keyof typeof PRIO;

const waiting = new Set<Id>();
const listeners = new Set<() => void>();
let holder: Id | null = null;
let ready = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const emit = () => listeners.forEach((l) => l());

/** kurz sammeln, damit bei gleichzeitigen Wünschen der wichtigste gewinnt */
function schedule() {
  if (timer || holder || !ready || !waiting.size) return;
  timer = setTimeout(() => {
    timer = undefined;
    if (holder || !waiting.size) return;
    holder = [...waiting].sort((a, b) => PRIO[a] - PRIO[b])[0];
    emit();
  }, 450);
}

function request(id: Id) {
  waiting.add(id);
  schedule();
}

function release(id: Id) {
  waiting.delete(id);
  if (holder !== id) return;
  holder = null;
  emit();
  schedule();
}

/** die Start-Animation ist vorbei */
export function popupsReady() {
  ready = true;
  schedule();
}

/** wird gerade etwas gezeigt oder steht etwas an? */
export const popupsBusy = () => !ready || !!holder || waiting.size > 0;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const current = () => holder;

/** true, sobald dieses Popup an der Reihe ist – es behält den Platz, solange `wanted` gilt */
export function usePopupSlot(id: Id, wanted: boolean): boolean {
  const now = useSyncExternalStore(subscribe, current, current);
  useEffect(() => {
    if (!wanted) return;
    request(id);
    return () => release(id);
  }, [id, wanted]);
  return wanted && now === id;
}

/** führt etwas aus (z. B. eine System-Frage), sobald kein Popup im Weg ist, und hält so lange den Platz */
export async function inPopupSlot(id: Id, run: () => Promise<void>) {
  if (waiting.has(id)) return;
  request(id);
  await new Promise<void>((resolve) => {
    const check = () => {
      if (holder !== id) return;
      listeners.delete(check);
      resolve();
    };
    listeners.add(check);
    check();
  });
  try {
    await run();
  } finally {
    release(id);
  }
}
