import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useSyncExternalStore } from 'react';

import { mediaDir, photoUri, previewUri, WEB } from './storage';
import { isVideo } from './types';

/**
 * Kleine Vorschaubilder für Listen & Kacheln.
 * Die Originale bleiben für Detailansicht, Diashow und Fotobuch – Listen laden nur das kleine Bild.
 * Werden einmal pro Handy im Hintergrund erzeugt (nicht abgeglichen).
 */

const THUMB_W = 1000;

export const smallName = (name: string) => `${name}.s.jpg`;

let known: Set<string> | null = null;
function knownThumbs(): Set<string> {
  if (known) return known;
  known = new Set();
  try {
    for (const f of mediaDir('photos').list()) if (f.name.endsWith('.s.jpg')) known.add(f.name);
  } catch {
    // leer lassen
  }
  return known;
}

// ---------- Warteschlange (eins nach dem anderen, ohne die App auszubremsen)

const queue: string[] = [];
const queued = new Set<string>();
const failed = new Set<string>();
let working = false;

let version = 0;
const subs = new Set<() => void>();
let emitTimer: ReturnType<typeof setTimeout> | null = null;
function emitSoon() {
  if (emitTimer) return;
  emitTimer = setTimeout(() => {
    emitTimer = null;
    version++;
    subs.forEach((s) => s());
  }, 1200);
}

/** neu zeichnen, wenn Vorschaubilder fertig geworden sind */
export function useThumbs(): number {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    () => version,
    () => version,
  );
}

async function makeSmall(name: string): Promise<boolean> {
  const src = new File(mediaDir('photos'), name);
  if (!src.exists) return false;
  const ctx = ImageManipulator.manipulate(src.uri);
  ctx.resize({ width: THUMB_W });
  const img = await ctx.renderAsync();
  const res = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const tmp = new File(res.uri);
  const out = new File(mediaDir('photos'), smallName(name));
  if (out.exists) out.delete();
  await tmp.copy(out);
  try {
    tmp.delete();
  } catch {
    // egal
  }
  return true;
}

async function work() {
  if (working) return;
  working = true;
  try {
    while (queue.length) {
      const name = queue.shift()!;
      try {
        if (await makeSmall(name)) {
          knownThumbs().add(smallName(name));
          emitSoon();
        } else failed.add(name);
      } catch {
        failed.add(name);
      }
      queued.delete(name);
      // kleine Pause, damit Scrollen & Animationen flüssig bleiben
      await new Promise((r) => setTimeout(r, 200));
    }
  } finally {
    working = false;
  }
}

function enqueue(name: string) {
  if (queued.has(name) || failed.has(name)) return;
  queued.add(name);
  queue.push(name);
  setTimeout(() => void work(), 400);
}

function eligible(name: string) {
  return !WEB && !!name && !isVideo(name) && !name.includes('://') && !name.startsWith('data:') && !name.endsWith('.s.jpg');
}

/** Bild für Listen/Kacheln: das kleine Vorschaubild, sobald es da ist – sonst das Original (und es wird erzeugt) */
export function thumbUri(name: string): string {
  if (!eligible(name)) return previewUri(name);
  if (knownThumbs().has(smallName(name))) return photoUri(smallName(name));
  enqueue(name);
  return photoUri(name);
}

/** beim Start: fehlende Vorschaubilder für alle Fotos nachholen */
export function backfillThumbs(names: string[]) {
  if (WEB) return;
  const have = knownThumbs();
  for (const n of names) if (eligible(n) && !have.has(smallName(n))) enqueue(n);
}
