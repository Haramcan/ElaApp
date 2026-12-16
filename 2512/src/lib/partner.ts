import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Sharing from 'expo-sharing';

import { mediaDir, mediaFiles, normalize, WEB, type MediaFolder } from './storage';
import { isVideo, type AppData, type Memory } from './types';

/**
 * A "2512 package": data + photos (downsized) + voice notes as base64 in one JSON file.
 * Sent via WhatsApp / Nearby Share / E-Mail and imported on the other phone.
 */
interface Package {
  app: '2512';
  kind: 'package';
  createdAt: string;
  data: AppData;
  media: { folder: MediaFolder; name: string; base64: string }[];
}

async function photoBase64(name: string): Promise<string | null> {
  const f = new File(mediaDir('photos'), name);
  if (!f.exists) return null;
  try {
    const ctx = ImageManipulator.manipulate(f.uri);
    ctx.resize({ width: 1600 });
    const img = await ctx.renderAsync();
    const res = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    return res.base64 ?? null;
  } catch {
    return f.base64();
  }
}

// ---------- what the partner already has (so the next file only carries new photos)

const knownFile = () => new File(Paths.document, 'partner-media.json');
function readKnown(): Set<string> {
  try {
    const f = knownFile();
    return new Set(f.exists ? (JSON.parse(f.textSync()) as string[]) : []);
  } catch {
    return new Set();
  }
}
function writeKnown(known: Set<string>) {
  try {
    const f = knownFile();
    if (!f.exists) f.create();
    f.writeSync(JSON.stringify([...known]));
  } catch {
    // not important – then the next file is just bigger
  }
}
const mediaKey = (folder: MediaFolder, name: string) => `${folder}/${name}`;

/** after a WLAN sync both phones have everything */
export function markAllKnown(data: AppData) {
  if (WEB) return;
  const known = readKnown();
  for (const { folder, name } of mediaFiles(data)) known.add(mediaKey(folder, name));
  writeKnown(known);
}

/** how many photos / voice notes the partner does not have yet */
export function newMediaCount(data: AppData): number {
  if (WEB) return 0;
  const known = readKnown();
  return mediaFiles(data).filter(({ folder, name }) => !known.has(mediaKey(folder, name))).length;
}

export async function sharePackage(data: AppData, opts: { only?: Memory; onlyNew?: boolean; onProgress?: (done: number, total: number) => void } = {}): Promise<void> {
  if (WEB) throw new Error('Senden geht nur in der App auf dem Handy.');
  const payload: AppData = opts.only
    ? { version: 1, memories: [opts.only], ideas: [], capsules: [], answers: [], days: [], gifts: [], settings: {} }
    : { ...data, gifts: [], settings: { togetherSince: data.settings.togetherSince, person1: data.settings.person1, person2: data.settings.person2, introBook: data.settings.introBook } };
  const known = opts.onlyNew ? readKnown() : new Set<string>();
  // texts are tiny and always complete; photos only if the partner does not have them yet
  const files = mediaFiles(payload).filter(({ folder, name }) => !known.has(mediaKey(folder, name)));
  const media: Package['media'] = [];
  let i = 0;
  for (const { folder, name } of files) {
    opts.onProgress?.(i++, files.length);
    const base64 = folder === 'photos' && !isVideo(name) ? await photoBase64(name) : await (async () => {
      const f = new File(mediaDir(folder), name);
      return f.exists ? f.base64() : null;
    })();
    if (base64) media.push({ folder, name, base64 });
  }
  opts.onProgress?.(files.length, files.length);
  const pkg: Package = { app: '2512', kind: 'package', createdAt: new Date().toISOString(), data: payload, media };
  const label = opts.only ? opts.only.title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 30) : opts.onlyNew ? `neu-${new Date().toISOString().slice(0, 10)}` : 'alles';
  const out = new File(Paths.cache, `2512-${label}.json`);
  if (out.exists) out.delete();
  out.create();
  out.writeSync(JSON.stringify(pkg));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
  await Sharing.shareAsync(out.uri, { mimeType: 'application/json', dialogTitle: 'An Partner senden' });
  if (!opts.only) {
    const all = readKnown();
    for (const m of media) all.add(mediaKey(m.folder, m.name));
    writeKnown(all);
  }
}

/** lets the user pick a received package file; copies its media and returns the data to merge */
export async function pickPackage(): Promise<AppData | null> {
  if (WEB) throw new Error('Empfangen geht nur in der App auf dem Handy.');
  const res = await File.pickFileAsync({ mimeTypes: ['application/json', 'application/octet-stream', 'text/plain', '*/*'] });
  if (res.canceled || !res.result) return null;
  let pkg: Package;
  try {
    pkg = JSON.parse(await res.result.text());
  } catch {
    throw new Error('Die Datei konnte nicht gelesen werden.');
  }
  if (pkg?.app !== '2512' || pkg.kind !== 'package') throw new Error('Das ist keine 2512-Datei.');
  const known = readKnown();
  for (const m of pkg.media ?? []) {
    known.add(mediaKey(m.folder, m.name));
    const target = new File(mediaDir(m.folder), m.name);
    if (target.exists) continue;
    target.create();
    target.writeSync(m.base64, { encoding: 'base64' });
  }
  writeKnown(known);
  return normalize(pkg.data);
}
