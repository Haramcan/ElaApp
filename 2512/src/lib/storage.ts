import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { EMPTY_DATA, isVideo, type AppData, type GeoPoint, type IntroBook, type Settings } from './types';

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
    days: ok(d.days),
    gifts: ok(d.gifts),
    songs: ok(d.songs),
    deleted: d.deleted && typeof d.deleted === 'object' ? d.deleted : {},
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
  const allowed = folder === 'audio' ? ['m4a', 'mp4', 'aac', '3gp', 'webm', 'ogg', 'mp3', 'wav', 'flac', 'opus'] : ['jpg', 'jpeg', 'png', 'webp', 'heic', 'mp4', 'mov', 'm4v', 'webm', '3gp'];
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
    if (isVideo(name)) {
      const t = new File(mediaDir(folder), thumbName(name));
      if (t.exists) t.delete();
    }
  } catch {
    // ignore
  }
}

export const deletePhoto = (name: string) => deleteMedia(name, 'photos');

export type PhotoSource = 'camera' | 'library';

/** thumbnail file stored next to a video */
export const thumbName = (video: string) => `${video}.thumb.jpg`;

/** image to show for a stored photo or video */
export function previewUri(name: string): string {
  if (!isVideo(name)) return photoUri(name);
  if (WEB) return name;
  return photoUri(thumbName(name));
}

async function makeThumb(name: string) {
  if (WEB) return;
  try {
    const VT = await import('expo-video-thumbnails');
    const res = await VT.getThumbnailAsync(photoUri(name), { time: 500, quality: 0.7 });
    await new File(res.uri).copy(new File(mediaDir('photos'), thumbName(name)));
  } catch {
    // no thumbnail – the grid shows a placeholder
  }
}

export interface PickedMedia {
  name: string;
  /** where the photo was taken (from the photo's EXIF data) */
  geo?: GeoPoint;
  /** YYYY-MM-DD the photo was taken */
  date?: string;
}

function exifGeo(exif: Record<string, any> | null | undefined): GeoPoint | undefined {
  if (!exif) return undefined;
  let lat = Number(exif.GPSLatitude);
  let lng = Number(exif.GPSLongitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return undefined;
  if (String(exif.GPSLatitudeRef ?? '').toUpperCase() === 'S' && lat > 0) lat = -lat;
  if (String(exif.GPSLongitudeRef ?? '').toUpperCase() === 'W' && lng > 0) lng = -lng;
  return { lat, lng };
}

function exifDate(exif: Record<string, any> | null | undefined): string | undefined {
  const raw = String(exif?.DateTimeOriginal ?? exif?.DateTime ?? '');
  const m = raw.match(/^(\d{4})[:-](\d{2})[:-](\d{2})/);
  return m && m[1] !== '0000' ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
}

/** opens camera or gallery (photos and short videos) and stores the picks; also returns place/date read from the photos */
export async function pickMedia(source: PhotoSource, opts: { multiple?: boolean; videos?: boolean } = {}): Promise<PickedMedia[]> {
  const { multiple = true, videos = true } = opts;
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: videos ? ['images', 'videos'] : ['images'], quality: 0.85, exif: true, videoMaxDuration: 60 };
  let res: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Kein Zugriff auf die Kamera. Bitte in den Handy-Einstellungen erlauben.');
    res = await ImagePicker.launchCameraAsync(options);
  } else {
    res = await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: multiple, selectionLimit: multiple ? 0 : 1, orderedSelection: multiple });
  }
  if (res.canceled) return [];
  const out: PickedMedia[] = [];
  for (const a of res.assets) {
    const video = a.type === 'video';
    let name: string;
    if (WEB && video) name = `${a.uri}#video`;
    else name = await storeMedia(a.uri, 'photos');
    if (video && !WEB && !isVideo(name)) {
      // keep a video extension so the app knows it is a video
      const fixed = name.replace(/\.[a-z0-9]+$/i, '.mp4');
      new File(mediaDir('photos'), name).move(new File(mediaDir('photos'), fixed));
      name = fixed;
    }
    if (video) await makeThumb(name);
    out.push({ name, geo: exifGeo(a.exif), date: exifDate(a.exif) });
  }
  return out;
}

/** opens camera or gallery and returns the stored photo names */
export async function addPhotos(source: PhotoSource, multiple = true): Promise<string[]> {
  return (await pickMedia(source, { multiple, videos: false })).map((m) => m.name);
}

/** photo files used by the book opening animation */
export function introBookPhotos(b: IntroBook | undefined): string[] {
  if (!b) return [];
  return [b.gate, b.polaroid, ...(b.pages ?? [])].filter((n): n is string => !!n);
}

/** every media file referenced by the data */
export function mediaFiles(data: Pick<AppData, 'memories' | 'capsules'> & { ideas?: AppData['ideas']; songs?: AppData['songs']; settings?: Settings }): { folder: MediaFolder; name: string }[] {
  const out: { folder: MediaFolder; name: string }[] = [];
  for (const bg of Object.values(data.settings?.backgrounds ?? {})) if (bg?.photo) out.push({ folder: 'photos', name: bg.photo });
  if (data.settings?.introPhoto) out.push({ folder: 'photos', name: data.settings.introPhoto });
  for (const name of introBookPhotos(data.settings?.introBook)) out.push({ folder: 'photos', name });
  for (const t of data.songs ?? []) out.push({ folder: 'audio', name: t.file });
  for (const t of data.settings?.music?.own ?? []) out.push({ folder: 'audio', name: t.file });
  for (const m of data.memories) {
    m.photos.forEach((name) => {
      out.push({ folder: 'photos', name });
      if (isVideo(name)) out.push({ folder: 'photos', name: thumbName(name) });
    });
    for (const p of Object.values(m.perspectives ?? {})) if (p?.voice) out.push({ folder: 'audio', name: p.voice });
  }
  for (const c of data.capsules) c.photos.forEach((name) => out.push({ folder: 'photos', name }));
  for (const i of data.ideas ?? []) for (const b of i.trip?.bookings ?? []) for (const name of b.docs ?? []) out.push({ folder: 'photos', name });
  return out;
}

// ---------- Backup (Android: into a folder the user picks, e.g. Download) ----------

function mimeOf(folder: MediaFolder, name: string) {
  return folder === 'audio' ? 'audio/mp4' : isVideo(name) ? 'video/mp4' : 'image/jpeg';
}

/** lets the user choose the folder for automatic backups */
export async function pickBackupFolder(): Promise<string | null> {
  if (WEB) return null;
  try {
    const dir = await Directory.pickDirectoryAsync();
    return dir?.uri ?? null;
  } catch {
    return null;
  }
}

/** readable name of a picked folder, e.g. "Download" */
export function folderLabel(uri?: string): string {
  if (!uri) return '';
  try {
    const decoded = decodeURIComponent(uri);
    const m = decoded.match(/tree\/[^:]*:(.*)$/);
    if (m) return m[1] || 'Hauptspeicher';
    return decoded.split('/').filter(Boolean).pop() ?? decoded;
  } catch {
    return uri;
  }
}

const AUTO_FOLDER = '2512-Backup';

/** incremental backup into <folder>/2512-Backup: data file is replaced, only new media is copied */
export async function runAutoBackup(data: AppData, folderUri: string): Promise<{ copied: number }> {
  if (WEB) throw new Error('Nur in der App auf dem Handy.');
  const parent = new Directory(folderUri);
  let dir = parent.list().find((e): e is Directory => e instanceof Directory && e.name === AUTO_FOLDER);
  if (!dir) dir = parent.createDirectory(AUTO_FOLDER);
  const existing = new Map(dir.list().filter((e): e is File => e instanceof File).map((f) => [f.name, f]));
  existing.get(BACKUP_FILE)?.delete();
  const json = dir.createFile(BACKUP_FILE, 'application/json');
  json.write(JSON.stringify({ app: '2512', exportedAt: new Date().toISOString(), data }));
  let copied = 0;
  for (const { folder, name } of mediaFiles(data)) {
    if (existing.has(name)) continue;
    const f = new File(mediaDir(folder), name);
    if (!f.exists) continue;
    const out = dir.createFile(name, mimeOf(folder, name));
    out.write(await f.bytes());
    copied++;
  }
  return { copied };
}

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
    const out = dir.createFile(name, mimeOf(folder, name));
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
