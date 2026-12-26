import { Directory, File, Paths } from 'expo-file-system';

import { loadDraft, loadOldDraft, type HuntDraft } from './hunt';
import { mediaDir, mediaFiles, normalize, WEB } from './storage';
import { getRun } from './track';
import type { AppData, Memory } from './types';

/**
 * Verlorenes wiederfinden: Fotodateien, die in keinem Eintrag mehr vorkommen, und Erinnerungen,
 * die nur noch in einer der Sicherungen auf diesem Handy stehen. Hier wird nichts gelöscht.
 */
export interface LostPhoto {
  name: string;
  /** ms – wann das Foto in die App kam (0: unbekannt) */
  at: number;
}
export interface Lost {
  photos: LostPhoto[];
  memories: Memory[];
  /** Schatzsuche mit markierten Standorten, die gelöscht oder ersetzt wurde */
  oldDraft: HuntDraft | null;
}

const PHOTO = /\.(jpe?g|png|heic|heif|webp|mp4|mov)$/i;
const isExtra = (name: string) => name.endsWith('.s.jpg') || name.endsWith('.thumb.jpg');
export const places = (d: HuntDraft) => [...d.stations, d.final].filter((s) => s.nav).length;

function draftPhotos(d: HuntDraft | null): string[] {
  if (!d) return [];
  return [...d.stations.flatMap((s) => [s.photo, s.foundPhoto, ...(s.hintPhotos ?? [])]), d.final.photo].filter((n): n is string => !!n);
}

function files(): LostPhoto[] {
  if (WEB) return JSON.parse((globalThis as any).localStorage?.getItem('app2512-files') ?? '[]') as LostPhoto[];
  return mediaDir('photos')
    .list()
    .filter((f): f is File => f instanceof File)
    .map((f) => ({ name: f.name, at: f.modificationTime ?? 0 }));
}

function backups(): AppData[] {
  if (WEB) return [];
  const out: AppData[] = [];
  for (const f of new Directory(Paths.document).list()) {
    if (!(f instanceof File) || !/^memories\..+\.json$/.test(f.name)) continue;
    try {
      out.push(normalize(JSON.parse(f.textSync())));
    } catch {
      // unlesbar – überspringen
    }
  }
  return out;
}

export function findLost(data: AppData): Lost {
  try {
    const run = getRun();
    const used = new Set([...mediaFiles(data).map((m) => m.name), ...(run?.photos ?? []), ...draftPhotos(loadDraft())]);
    const photos = files()
      .filter((f) => PHOTO.test(f.name) && !isExtra(f.name) && !used.has(f.name))
      .sort((a, b) => a.at - b.at);
    const here = new Set(data.memories.map((m) => m.id));
    const memories = new Map<string, Memory>();
    // bewusst Gelöschtes bleibt gelöscht
    for (const b of backups()) for (const m of b.memories) if (!here.has(m.id) && !data.deleted?.[m.id]) memories.set(m.id, m);
    const old = loadOldDraft();
    return { photos, memories: [...memories.values()], oldDraft: old && places(old) ? old : null };
  } catch {
    return { photos: [], memories: [], oldDraft: null };
  }
}
export const hasLost = (l: Lost) => l.photos.length + l.memories.length > 0 || !!l.oldDraft;
