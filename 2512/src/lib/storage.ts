import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { EMPTY_DATA, type AppData, type Settings } from './types';

export const WEB = Platform.OS === 'web';
const WEB_KEY = 'app2512-data';

export function uid(prefix = ''): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export type MediaFolder = 'photos' | 'audio';

export function mediaDir(folder: MediaFolder): Directory {
  const dir = new Directory(Paths.document, folder);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function dataFile(): File {
  return new File(Paths.document, 'memories.json');
}

function migrateSettings(s: Settings): Settings {
  if (s.names && !s.person1 && !s.person2) {
    const [p1, p2] = s.names.split(/\s*(?:&|\+|und|,)\s*/);
    return { ...s, person1: p1 || undefined, person2: p2 || undefined };
  }
  return s;
}

export function normalize(raw: unknown): AppData {
  const d = (raw ?? {}) as Partial<AppData>;
  const ok = <T extends { id?: unknown }>(list: unknown): T[] => (Array.isArray(list) ? (list as T[]).filter((x) => x && typeof x.id === 'string') : []);
  return {
    version: 1,
    memories: ok(d.memories),
    ideas: ok(d.ideas),
    capsules: ok(d.capsules),
    answers: Array.isArray(d.answers) ? d.answers.filter((a) => a && typeof a.date === 'string') : [],
    settings: migrateSettings(d.settings && typeof d.settings === 'object' ? d.settings : {}),
  };
}

export function loadData(): AppData {
  try {
    if (WEB) {
      const text = (globalThis as any).localStorage?.getItem(WEB_KEY);
      return text ? normalize(JSON.parse(text)) : EMPTY_DATA;
    }
    const f = dataFile();
    if (!f.exists) return EMPTY_DATA;
    return normalize(JSON.parse(f.textSync()));
  } catch {
    return EMPTY_DATA;
  }
}

export function saveData(data: AppData) {
  const json = JSON.stringify(data);
  if (WEB) {
    (globalThis as any).localStorage?.setItem(WEB_KEY, json);
    return;
  }
  // write to a temp file first so a crash mid-write never destroys the memories
  const tmp = new File(Paths.document, 'memories.tmp.json');
  if (tmp.exists) tmp.delete();
  tmp.create();
  tmp.write(json);
  const f = dataFile();
  if (f.exists) f.delete();
  tmp.move(f);
}

/** uri usable by <Image>/audio player for a stored file name */
export function mediaUri(name: string, folder: MediaFolder = 'photos'): string {
  if (WEB || name.includes('://') || name.startsWith('data:') || name.startsWith('blob:')) return name;
  return new File(mediaDir(folder), name).uri;
}

export const photoUri = (name: string) => mediaUri(name, 'photos');
export const audioUri = (name: string) => mediaUri(name, 'audio');

/** copies a file (picked photo, recording …) into the app's private folder; returns the stored file name */
export async function storeMedia(uri: string, folder: MediaFolder = 'photos'): Promise<string> {
  if (WEB) return folder === 'photos' ? shrinkForWeb(uri) : uri;
  const fallback = folder === 'audio' ? 'm4a' : 'jpg';
  const allowed = folder === 'audio' ? ['m4a', 'mp4', 'aac', '3gp', 'webm', 'ogg'] : ['jpg', 'jpeg', 'png', 'webp', 'heic'];
  const ext = (uri.split('?')[0].split('.').pop() ?? fallback).toLowerCase();
  const name = `${uid(folder === 'audio' ? 'a_' : 'p_')}.${allowed.includes(ext) ? ext : fallback}`;
  await new File(uri).copy(new File(mediaDir(folder), name));
  return name;
}

/** web preview: keep photos as small JPEG data URIs so they survive a reload (stored in the browser) */
function shrinkForWeb(uri: string, max = 1100): Promise<string> {
  const g = globalThis as any;
  if (!g.document || !g.Image) return Promise.resolve(uri);
  return new Promise((resolve) => {
    const img = new g.Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = g.document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      try {
        resolve(c.toDataURL('image/jpeg', 0.75));
      } catch {
        resolve(uri);
      }
    };
    img.onerror = () => resolve(uri);
    img.src = uri;
  });
}

export const storePhoto = (uri: string) => storeMedia(uri, 'photos');

export function deleteMedia(name: string | undefined, folder: MediaFolder = 'photos') {
  if (!name || WEB || name.includes('://')) return;
  try {
    const f = new File(mediaDir(folder), name);
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}

export const deletePhoto = (name: string) => deleteMedia(name, 'photos');

export type PhotoSource = 'camera' | 'library';

/** opens camera or gallery and returns the stored photo names */
export async function addPhotos(source: PhotoSource, multiple = true): Promise<string[]> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
  let res: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Kein Zugriff auf die Kamera. Bitte in den Handy-Einstellungen erlauben.');
    res = await ImagePicker.launchCameraAsync(options);
  } else {
    res = await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: multiple, selectionLimit: multiple ? 0 : 1, orderedSelection: multiple });
  }
  if (res.canceled) return [];
  const names: string[] = [];
  for (const a of res.assets) names.push(await storePhoto(a.uri));
  return names;
}

/** every media file referenced by the data */
export function mediaFiles(data: Pick<AppData, 'memories' | 'capsules'> & { settings?: Settings }): { folder: MediaFolder; name: string }[] {
  const out: { folder: MediaFolder; name: string }[] = [];
  for (const bg of Object.values(data.settings?.backgrounds ?? {})) if (bg?.photo) out.push({ folder: 'photos', name: bg.photo });
  for (const m of data.memories) {
    m.photos.forEach((name) => out.push({ folder: 'photos', name }));
    for (const p of Object.values(m.perspectives ?? {})) if (p?.voice) out.push({ folder: 'audio', name: p.voice });
  }
  for (const c of data.capsules) c.photos.forEach((name) => out.push({ folder: 'photos', name }));
  return out;
}

// ---------- Backup (Android: into a folder the user picks, e.g. Download) ----------

const BACKUP_FILE = '2512-daten.json';

/** writes data + all photos/voice notes into a new sub folder of a user-picked folder */
export async function exportBackup(data: AppData): Promise<{ folder: string; files: number }> {
  if (WEB) throw new Error('Backup geht nur in der App auf dem Handy.');
  const parent = await Directory.pickDirectoryAsync();
  if (!parent) throw new Error('Kein Ordner gewählt.');
  const stamp = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
  const folderName = `2512-Backup-${stamp}`;
  const dir = parent.createDirectory(folderName);
  const json = dir.createFile(BACKUP_FILE, 'application/json');
  json.write(JSON.stringify({ app: '2512', exportedAt: new Date().toISOString(), data }));
  let count = 0;
  for (const { folder, name } of mediaFiles(data)) {
    const f = new File(mediaDir(folder), name);
    if (!f.exists) continue;
    const out = dir.createFile(name, folder === 'audio' ? 'audio/mp4' : 'image/jpeg');
    out.write(await f.bytes());
    count++;
  }
  return { folder: folderName, files: count };
}

/** reads a backup folder (the "2512-Backup-…" folder itself) and returns its data, copying media into the app */
export async function importBackup(): Promise<AppData> {
  if (WEB) throw new Error('Wiederherstellen geht nur in der App auf dem Handy.');
  const dir = await Directory.pickDirectoryAsync();
  if (!dir) throw new Error('Kein Ordner gewählt.');
  const entries = dir.list();
  const jsonFile = entries.find((e): e is File => e instanceof File && e.name === BACKUP_FILE);
  if (!jsonFile) throw new Error('In diesem Ordner liegt kein 2512-Backup. Bitte den Ordner „2512-Backup-…“ selbst auswählen.');
  const parsed = JSON.parse(await jsonFile.text());
  if (parsed?.app !== '2512') throw new Error('Das ist kein 2512-Backup.');
  const data = normalize(parsed.data);
  const files = new Map(entries.filter((e): e is File => e instanceof File).map((f) => [f.name, f]));
  for (const { folder, name } of mediaFiles(data)) {
    const target = new File(mediaDir(folder), name);
    const source = files.get(name);
    if (target.exists || !source) continue;
    target.create();
    target.write(await source.bytes());
  }
  return data;
}
