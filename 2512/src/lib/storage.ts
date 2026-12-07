import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { EMPTY_DATA, type AppData } from './types';

const WEB = Platform.OS === 'web';
const WEB_KEY = 'app2512-data';

export function uid(prefix = ''): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function photosDir(): Directory {
  const dir = new Directory(Paths.document, 'photos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function dataFile(): File {
  return new File(Paths.document, 'memories.json');
}

export function normalize(raw: unknown): AppData {
  const d = (raw ?? {}) as Partial<AppData>;
  return {
    version: 1,
    memories: Array.isArray(d.memories) ? d.memories.filter((m) => m && typeof m.id === 'string') : [],
    ideas: Array.isArray(d.ideas) ? d.ideas.filter((i) => i && typeof i.id === 'string') : [],
    settings: d.settings && typeof d.settings === 'object' ? d.settings : {},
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

/** uri usable by <Image> for a stored photo name */
export function photoUri(name: string): string {
  if (WEB || name.includes('://') || name.startsWith('data:')) return name;
  return new File(photosDir(), name).uri;
}

/** copies a picked image into the app's private photo folder; returns the stored file name */
export async function storePhoto(uri: string): Promise<string> {
  if (WEB) return uri;
  const ext = (uri.split('?')[0].split('.').pop() ?? 'jpg').toLowerCase();
  const name = `${uid('p_')}.${['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext) ? ext : 'jpg'}`;
  await new File(uri).copy(new File(photosDir(), name));
  return name;
}

export function deletePhoto(name: string) {
  if (WEB || name.includes('://')) return;
  try {
    const f = new File(photosDir(), name);
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}

export type PhotoSource = 'camera' | 'library';

/** opens camera or gallery and returns the stored photo names */
export async function addPhotos(source: PhotoSource): Promise<string[]> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
  let res: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Kein Zugriff auf die Kamera. Bitte in den Handy-Einstellungen erlauben.');
    res = await ImagePicker.launchCameraAsync(options);
  } else {
    res = await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: true, selectionLimit: 0, orderedSelection: true });
  }
  if (res.canceled) return [];
  const names: string[] = [];
  for (const a of res.assets) names.push(await storePhoto(a.uri));
  return names;
}

// ---------- Backup (Android: into a folder the user picks, e.g. Download) ----------

const BACKUP_FILE = '2512-daten.json';

/** writes data + all photos into a new sub folder of a user-picked folder */
export async function exportBackup(data: AppData): Promise<{ folder: string; photos: number }> {
  if (WEB) throw new Error('Backup geht nur in der App auf dem Handy.');
  const parent = await Directory.pickDirectoryAsync();
  if (!parent) throw new Error('Kein Ordner gewählt.');
  const stamp = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
  const folderName = `2512-Backup-${stamp}`;
  const dir = parent.createDirectory(folderName);
  const json = dir.createFile(BACKUP_FILE, 'application/json');
  json.write(JSON.stringify({ app: '2512', exportedAt: new Date().toISOString(), data }));
  let count = 0;
  const src = photosDir();
  for (const m of data.memories) {
    for (const name of m.photos) {
      const f = new File(src, name);
      if (!f.exists) continue;
      const out = dir.createFile(name, 'image/jpeg');
      out.write(await f.bytes());
      count++;
    }
  }
  return { folder: folderName, photos: count };
}

/** reads a backup folder (the "2512-Backup-…" folder itself) and returns its data, copying photos into the app */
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
  const dest = photosDir();
  for (const m of data.memories) {
    for (const name of m.photos) {
      const target = new File(dest, name);
      const source = files.get(name);
      if (target.exists || !source) continue;
      target.create();
      target.write(await source.bytes());
    }
  }
  return data;
}
