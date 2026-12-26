import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { AppState, Platform } from 'react-native';

import { EMPTY_DATA, isVideo, type AppData, type Capsule, type GeoPoint, type Idea, type IntroBook, type Memory, type Person, type Settings, type SpecialDay, type Track, type Welcome, type Letter, type Mail, type Reunion, type Thought, type Hunt, type EggSet } from './types';
import { ensurePermission } from './permissions';
import { fixRoute } from './route';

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

const str = (v: unknown, fb = '') => (typeof v === 'string' ? v : fb);
const num = (v: unknown, fb = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x) : []);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const day = (v: unknown) => (typeof v === 'string' && DATE.test(v) ? v : new Date().toISOString().slice(0, 10));

const optStr = (v: unknown) => (typeof v === 'string' ? v : undefined);
const optNum = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function fixGeo(g: unknown): GeoPoint | undefined {
  return isObj(g) && typeof g.lat === 'number' && typeof g.lng === 'number' && Number.isFinite(g.lat) && Number.isFinite(g.lng) ? { lat: g.lat, lng: g.lng } : undefined;
}
function fixSong(v: unknown): Memory['song'] {
  return isObj(v) && typeof v.url === 'string' ? { url: v.url, title: optStr(v.title), artist: optStr(v.artist), thumb: optStr(v.thumb) } : undefined;
}
function fixPerspectives(v: unknown): Memory['perspectives'] {
  if (!isObj(v)) return undefined;
  const out: NonNullable<Memory['perspectives']> = {};
  for (const who of ['a', 'b'] as const) {
    const p = v[who];
    if (isObj(p)) out[who] = { text: optStr(p.text), voice: optStr(p.voice), voiceSec: optNum(p.voiceSec) };
  }
  return out;
}

function fixTexts(v: unknown): Memory['storyTexts'] {
  if (!isObj(v)) return undefined;
  const out: NonNullable<Memory['storyTexts']> = {};
  for (const [photo, list] of Object.entries(v)) {
    const good = (Array.isArray(list) ? list : []).filter((t) => isObj(t) && typeof t.id === 'string' && typeof t.text === 'string');
    if (good.length) out[photo] = good.map((t) => ({ id: t.id, text: t.text, x: num(t.x, 0.5), y: num(t.y, 0.5), s: num(t.s, 1), r: num(t.r), color: str(t.color) || '#ffffff', box: t.box ? true : undefined, font: t.font === 'serif' || t.font === 'hand' ? t.font : 'sans' }));
  }
  return Object.keys(out).length ? out : undefined;
}
function fixStoryMusic(v: unknown): Memory['storyMusic'] {
  if (!isObj(v) || typeof v.title !== 'string' || (typeof v.url !== 'string' && typeof v.file !== 'string')) return undefined;
  return { title: v.title, artist: optStr(v.artist), cover: optStr(v.cover), url: optStr(v.url), track: optNum(v.track), file: optStr(v.file), start: optNum(v.start) };
}

/** repariert einzelne kaputte Einträge, statt dass sie später einen Bildschirm abstürzen lassen */
function fixMemory(m: Memory): Memory {
  const photos = strList(m.photos);
  return { ...m, place: optStr(m.place), note: optStr(m.note), time: optStr(m.time), geo: fixGeo(m.geo), song: fixSong(m.song), perspectives: fixPerspectives(m.perspectives), rating: optNum(m.rating), route: fixRoute(m.route), story: m.story ? true : undefined, storyTexts: fixTexts(m.storyTexts), storyMusic: fixStoryMusic(m.storyMusic), title: str(m.title), date: day(m.date), kind: (str(m.kind) || 'date') as Memory['kind'], photos, cover: Math.min(Math.max(0, Math.floor(num(m.cover))), Math.max(0, photos.length - 1)), favorite: !!m.favorite, createdAt: num(m.createdAt), updatedAt: num(m.updatedAt, num(m.createdAt)) };
}
function fixCapsule(c: Capsule): Capsule {
  return { ...c, message: optStr(c.message), openTime: optStr(c.openTime), title: str(c.title), photos: strList(c.photos), openAt: day(c.openAt), createdAt: num(c.createdAt) };
}
function fixIdea(i: Idea): Idea {
  return { ...i, geo: fixGeo(i.geo), text: str(i.text), done: !!i.done, createdAt: num(i.createdAt) };
}

function fixWelcome(v: unknown): Welcome | undefined {
  if (!isObj(v) || typeof v.text !== 'string') return undefined;
  const who = (x: unknown): Person => (x === 'b' ? 'b' : 'a');
  return { from: who(v.from), to: who(v.to), text: v.text, photo: optStr(v.photo), voice: optStr(v.voice), voiceSec: optNum(v.voiceSec), updatedAt: num(v.updatedAt), seenAt: optNum(v.seenAt) };
}

const MOODS = ['traurig', 'vermisst', 'schlafen', 'streit', 'schlecht', 'gluecklich', 'mut', 'lachen', 'eigen'];
function fixLetter(l: Letter): Letter {
  return { ...l, from: l.from === 'b' ? 'b' : 'a', to: l.to === 'a' ? 'a' : 'b', mood: (MOODS.includes(l.mood) ? l.mood : 'eigen') as Letter['mood'], when: optStr(l.when), text: str(l.text), photo: optStr(l.photo), voice: optStr(l.voice), voiceSec: optNum(l.voiceSec), createdAt: num(l.createdAt), updatedAt: num(l.updatedAt), openedAt: optNum(l.openedAt) };
}
function fixMail(m: Mail): Mail {
  return { ...m, from: m.from === 'b' ? 'b' : 'a', to: m.to === 'a' ? 'a' : 'b', text: str(m.text), photos: strList(m.photos), voice: optStr(m.voice), voiceSec: optNum(m.voiceSec), stamp: optStr(m.stamp), createdAt: num(m.createdAt), updatedAt: num(m.updatedAt, num(m.createdAt)), readAt: optNum(m.readAt) };
}
function fixHunt(h: Hunt): Hunt | null {
  if (!Array.isArray(h.boxes) || !Array.isArray(h.wraps) || typeof h.count !== 'number') return null;
  return { ...h, title: str(h.title, 'Schatzsuche'), from: h.from === 'b' ? 'b' : 'a', to: h.to === 'a' ? 'a' : 'b', version: num(h.version), startsAt: num(h.startsAt), media: Array.isArray(h.media) ? h.media.filter((m) => isObj(m) && typeof m.name === 'string') : [], createdAt: num(h.createdAt), updatedAt: num(h.updatedAt) };
}
function fixReunion(v: unknown): Reunion | undefined {
  if (!isObj(v) || typeof v.date !== 'string') return undefined;
  return { date: DATE.test(v.date) ? v.date : '', time: optStr(v.time), place: optStr(v.place), updatedAt: num(v.updatedAt) };
}
function fixThoughts(v: unknown): Thought[] {
  return Array.isArray(v) ? v.filter((t): t is Thought => isObj(t) && typeof t.id === 'string' && typeof t.at === 'number').map((t) => ({ id: t.id, from: t.from === 'b' ? 'b' : 'a', at: t.at })) : [];
}

function fixPush(v: unknown): AppData['push'] {
  if (!isObj(v)) return undefined;
  const good = Object.entries(v).filter(([who, s]) => (who === 'a' || who === 'b') && isObj(s) && ['url', 'p', 's', 'k'].every((f) => typeof (s as Record<string, unknown>)[f] === 'string') && typeof (s as { at?: unknown }).at === 'number');
  return good.length ? (Object.fromEntries(good) as AppData['push']) : undefined;
}

export function normalize(raw: unknown): AppData {
  const d = (raw ?? {}) as Partial<AppData>;
  const ok = <T extends { id?: unknown }>(list: unknown): T[] => (Array.isArray(list) ? (list as T[]).filter((x) => x && typeof x === 'object' && typeof x.id === 'string') : []);
  return {
    version: 1,
    memories: ok<Memory>(d.memories).map(fixMemory),
    ideas: ok<Idea>(d.ideas).map(fixIdea),
    capsules: ok<Capsule>(d.capsules).map(fixCapsule),
    answers: Array.isArray(d.answers) ? d.answers.filter((a) => a && typeof a.date === 'string') : [],
    days: ok<SpecialDay>(d.days).filter((x) => typeof x.date === 'string' && typeof x.title === 'string'),
    gifts: ok(d.gifts),
    songs: ok<Track>(d.songs).filter((t) => typeof t.file === 'string'),
    deleted: d.deleted && typeof d.deleted === 'object' ? d.deleted : {},
    welcome: fixWelcome(d.welcome),
    letters: ok<Letter>(d.letters).map(fixLetter),
    mails: ok<Mail>(d.mails).map(fixMail),
    hunts: ok<Hunt>(d.hunts).map(fixHunt).filter((h): h is Hunt => !!h),
    eggs: ok<EggSet>(d.eggs).filter((e) => Array.isArray(e.secrets) && Array.isArray(e.loves) && Array.isArray(e.milestones)).map((e) => ({ ...e, media: Array.isArray(e.media) ? e.media : [] })),
    eggLetters: isObj(d.eggLetters) ? (d.eggLetters as AppData['eggLetters']) : {},
    eggsFound: isObj(d.eggsFound) ? Object.fromEntries(Object.entries(d.eggsFound).filter(([, v]) => typeof v === 'number')) : {},
    reunion: fixReunion(d.reunion),
    thoughts: fixThoughts(d.thoughts),
    push: fixPush(d.push),
    settings: migrateSettings(d.settings && typeof d.settings === 'object' ? d.settings : {}),
  };
}

const backupFile = (name: string) => new File(Paths.document, name);

function readDataFile(f: File): AppData | null {
  try {
    if (!f.exists) return null;
    const raw = JSON.parse(f.textSync());
    return raw && typeof raw === 'object' ? normalize(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Lädt die Erinnerungen. Ist die Hauptdatei beschädigt, kommt der letzte gute Stand
 * (Zwischenspeicher oder Sicherung vom letzten Start) – die kaputte Datei wird nie überschrieben,
 * sondern zur Seite gelegt.
 */
export function loadData(): AppData {
  try {
    if (WEB) {
      const text = (globalThis as any).localStorage?.getItem(WEB_KEY);
      return text ? normalize(JSON.parse(text)) : EMPTY_DATA;
    }
    const main = dataFile();
    const ok = readDataFile(main);
    if (ok) {
      // bekannt guter Stand → als Sicherung für den nächsten Start ablegen (in Ruhe, nicht beim Öffnen)
      const good = main.textSync();
      setTimeout(() => {
        try {
          backupFile('memories.prev.json').writeSync(good);
        } catch {
          // nicht schlimm
        }
      }, 20000);
      return ok;
    }
    const fallback = readDataFile(backupFile('memories.tmp.json')) ?? readDataFile(backupFile('memories.prev.json'));
    if (main.exists) {
      try {
        backupFile(`memories.kaputt-${Date.now()}.json`).writeSync(main.textSync());
      } catch {
        // nicht lesbar – dann bleibt sie, wie sie ist
      }
    }
    return fallback ?? EMPTY_DATA;
  } catch {
    return EMPTY_DATA;
  }
}

let unsaved: AppData | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let waitingSince = 0;

/** schreibt einen noch offenen Stand sofort */
export function flushSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  const data = unsaved;
  if (!data) return;
  try {
    saveData(data);
    unsaved = null;
  } catch (e) {
    console.warn('save failed', e);
  }
}

/** sammelt mehrere Änderungen kurz hintereinander, damit Tippen und Animationen nicht auf den Speicher warten */
export function saveSoon(data: AppData) {
  if (!unsaved) waitingSince = Date.now();
  unsaved = data;
  if (WEB || Date.now() - waitingSince > 1000) return flushSave();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 250);
}

// beim Verlassen der App bleibt nichts liegen
AppState.addEventListener('change', (s) => {
  if (s !== 'active') flushSave();
});

function saveData(data: AppData) {
  const json = JSON.stringify(data);
  if (WEB) {
    (globalThis as any).localStorage?.setItem(WEB_KEY, json);
    return;
  }
  // erst vollständig in den Zwischenspeicher, dann in die Hauptdatei – beides synchron,
  // damit nie eine halb geschriebene Datei übrig bleibt
  const tmp = backupFile('memories.tmp.json');
  tmp.writeSync(json);
  dataFile().writeSync(json);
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
    // Vorschaubild (Video) bzw. kleines Listenbild (Foto) mitlöschen
    for (const extra of [thumbName(name), `${name}.s.jpg`]) {
      const t = new File(mediaDir(folder), extra);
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

/** neue Fotos werden beim Hinzufügen auf diese Kantenlänge begrenzt (reicht für ein A4-Fotobuch) */
export const MAX_SIDE = 3200;

/** begrenzt ein frisch gespeichertes Foto auf MAX_SIDE (gleicher Dateiname) – spart Platz & macht den Abgleich schneller */
export async function shrinkStoredPhoto(name: string, w: number, h: number): Promise<void> {
  if (WEB || isVideo(name)) return;
  const long = Math.max(w, h);
  if (!long || long <= MAX_SIDE) return;
  try {
    const f = new File(mediaDir('photos'), name);
    const ctx = ImageManipulator.manipulate(f.uri);
    ctx.resize(w >= h ? { width: MAX_SIDE } : { height: MAX_SIDE });
    const img = await ctx.renderAsync();
    const res = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.88 });
    const tmp = new File(res.uri);
    const bytes = await tmp.bytes();
    if (bytes.length > 10000) f.writeSync(bytes); // nur ersetzen, wenn das Ergebnis plausibel ist
    try {
      tmp.delete();
    } catch {
      // egal
    }
  } catch {
    // dann bleibt das Original – auch gut
  }
}

/** opens camera or gallery (photos and short videos) and stores the picks; also returns place/date read from the photos */
export async function pickMedia(source: PhotoSource, opts: { multiple?: boolean; videos?: boolean } = {}): Promise<PickedMedia[]> {
  const { multiple = true, videos = true } = opts;
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: videos ? ['images', 'videos'] : ['images'], quality: 0.85, exif: true, videoMaxDuration: 60 };
  let res: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    if (!(await ensurePermission('kamera'))) return [];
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
      await new File(mediaDir('photos'), name).move(new File(mediaDir('photos'), fixed));
      name = fixed;
    }
    if (video) await makeThumb(name);
    else await shrinkStoredPhoto(name, a.width, a.height);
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
export function mediaFiles(data: Pick<AppData, 'memories' | 'capsules'> & { ideas?: AppData['ideas']; songs?: AppData['songs']; settings?: Settings; welcome?: Welcome; letters?: Letter[]; mails?: Mail[]; hunts?: Hunt[]; eggs?: EggSet[] }): { folder: MediaFolder; name: string }[] {
  const out: { folder: MediaFolder; name: string }[] = [];
  for (const e of data.eggs ?? []) out.push(...e.media);
  for (const h of data.hunts ?? []) out.push(...h.media);
  for (const m of data.mails ?? []) {
    m.photos.forEach((name) => out.push({ folder: 'photos', name }));
    if (m.voice) out.push({ folder: 'audio', name: m.voice });
  }
  for (const l of data.letters ?? []) {
    if (l.photo) out.push({ folder: 'photos', name: l.photo });
    if (l.voice) out.push({ folder: 'audio', name: l.voice });
  }
  if (data.welcome?.photo) out.push({ folder: 'photos', name: data.welcome.photo });
  if (data.welcome?.voice) out.push({ folder: 'audio', name: data.welcome.voice });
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
    if (m.storyMusic?.file) out.push({ folder: 'audio', name: m.storyMusic.file });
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
  json.writeSync(JSON.stringify({ app: '2512', exportedAt: new Date().toISOString(), data }));
  let copied = 0;
  for (const { folder, name } of mediaFiles(data)) {
    if (existing.has(name)) continue;
    const f = new File(mediaDir(folder), name);
    if (!f.exists) continue;
    const out = dir.createFile(name, mimeOf(folder, name));
    out.writeSync(await f.bytes());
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
  json.writeSync(JSON.stringify({ app: '2512', exportedAt: new Date().toISOString(), data }));
  let count = 0;
  for (const { folder, name } of mediaFiles(data)) {
    const f = new File(mediaDir(folder), name);
    if (!f.exists) continue;
    const out = dir.createFile(name, mimeOf(folder, name));
    out.writeSync(await f.bytes());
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
    target.writeSync(await source.bytes());
  }
  return data;
}
