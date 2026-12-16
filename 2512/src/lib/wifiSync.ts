import { File, Paths, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';

import { LocalSync } from '../../modules/local-sync';
import { mediaDir, mediaFiles, normalize, uid, type MediaFolder } from './storage';
import type { AppData } from './types';

export const SYNC_PORT = 25120;
/** this phone can show the code (needs the Android module) */
export const canHost = !!LocalSync;
/** this phone can scan the code and sync (Android and iPhone) */
export const canScan = Platform.OS === 'android' || Platform.OS === 'ios';

export interface SyncTarget {
  ips: string[];
  port: number;
  token: string;
}

interface SyncFile {
  app: '2512';
  kind: 'sync';
  data: AppData;
  media: { folder: MediaFolder; name: string }[];
}

/** what goes to the other phone: everything except gift ideas and personal app settings */
function payloadOf(data: AppData): SyncFile {
  const shared: AppData = { ...data, gifts: [], settings: { togetherSince: data.settings.togetherSince, person1: data.settings.person1, person2: data.settings.person2, introBook: data.settings.introBook } };
  return { app: '2512', kind: 'sync', data: shared, media: mediaFiles(shared) };
}

export function encodeTarget(t: SyncTarget): string {
  return `2512sync|${t.port}|${t.token}|${t.ips.join(',')}`;
}

export function decodeTarget(text: string): SyncTarget | null {
  const [tag, port, token, ips] = text.split('|');
  if (tag !== '2512sync' || !port || !token || !ips) return null;
  return { port: Number(port), token, ips: ips.split(',').filter(Boolean) };
}

/** local Wi-Fi / hotspot addresses (mobile data interfaces left out) */
function localIps(): string[] {
  const list = LocalSync?.getIpAddresses() ?? [];
  const usable = list.filter((a) => !/^(rmnet|ccmni|pdp|v4-rmnet|dummy|tun)/i.test(a.name));
  const score = (n: string) => (/^(wlan|swlan|ap|softap)/i.test(n) ? 0 : 1);
  return usable.sort((a, b) => score(a.name) - score(b.name)).map((a) => a.address);
}

/** host: serves this phone's data; returns what the QR code has to contain */
export function startHost(data: AppData): SyncTarget {
  if (!LocalSync) throw new Error('Der Abgleich geht nur in der Android-App.');
  const ips = localIps();
  if (!ips.length) throw new Error('Kein WLAN gefunden. Verbinde beide Handys mit demselben WLAN – oder schalte auf einem Handy den Hotspot ein.');
  const out = new File(Paths.document, 'sync-out.json');
  if (out.exists) out.delete();
  out.create();
  out.writeSync(JSON.stringify(payloadOf(data)));
  const token = uid('t');
  const port = LocalSync.start(Paths.document.uri, SYNC_PORT, token);
  return { ips, port, token };
}

/** host: refresh what is served (e.g. after merging what the partner sent) */
export function updateHostData(data: AppData) {
  const out = new File(Paths.document, 'sync-out.json');
  if (out.exists) out.delete();
  out.create();
  out.writeSync(JSON.stringify(payloadOf(data)));
}

export function stopHost() {
  LocalSync?.stop();
}

/** host: reads what the partner posted */
export function readReceived(): AppData | null {
  try {
    const f = new File(Paths.document, 'sync-in.json');
    if (!f.exists) return null;
    const parsed = JSON.parse(f.textSync()) as SyncFile;
    f.delete();
    return parsed?.app === '2512' ? normalize(parsed.data) : null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 4000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/** guest: finds the host address that answers */
async function reach(t: SyncTarget): Promise<string> {
  for (const ip of t.ips) {
    const base = `http://${ip}:${t.port}/${t.token}`;
    try {
      const r = await fetchWithTimeout(`${base}/ping`, {}, 2500);
      if (r.ok) return base;
    } catch {
      // try the next address
    }
  }
  throw new Error('Das andere Handy ist nicht erreichbar. Seid ihr im selben WLAN oder mit dem Hotspot des anderen Handys verbunden?');
}

export interface SyncResult {
  incoming: AppData;
  received: number;
  sent: number;
}

/** guest: download what's missing, upload what the host is missing, then send our data */
export async function syncWithHost(t: SyncTarget, local: AppData, onProgress: (text: string) => void): Promise<SyncResult> {
  onProgress('Verbinde …');
  const base = await reach(t);
  onProgress('Lade Daten …');
  const res = await fetchWithTimeout(`${base}/data`, {}, 20000);
  if (!res.ok) throw new Error('Das andere Handy hat keine Daten geschickt.');
  const remote = (await res.json()) as SyncFile;
  if (remote?.app !== '2512') throw new Error('Unbekannte Antwort vom anderen Handy.');

  // 1. download missing media
  const missing = remote.media.filter((m) => !new File(mediaDir(m.folder), m.name).exists);
  let received = 0;
  for (const m of missing) {
    onProgress(`Empfange Fotos & Videos … ${received + 1}/${missing.length}`);
    try {
      await File.downloadFileAsync(`${base}/media/${m.folder}/${encodeURIComponent(m.name)}`, new File(mediaDir(m.folder), m.name));
      received++;
    } catch {
      // skip a single broken file
    }
  }

  // 2. upload what the host does not have
  const mine = payloadOf(local);
  const theirs = new Set(remote.media.map((m) => `${m.folder}/${m.name}`));
  const toSend = mine.media.filter((m) => !theirs.has(`${m.folder}/${m.name}`) && new File(mediaDir(m.folder), m.name).exists);
  let sent = 0;
  for (const m of toSend) {
    onProgress(`Sende Fotos & Videos … ${sent + 1}/${toSend.length}`);
    try {
      await new File(mediaDir(m.folder), m.name).upload(`${base}/media/${m.folder}/${encodeURIComponent(m.name)}`, { httpMethod: 'POST', uploadType: UploadType.BINARY_CONTENT });
      sent++;
    } catch {
      // skip
    }
  }

  // 3. our data last – the host merges it once all files are there
  onProgress('Gleiche Erinnerungen ab …');
  const post = await fetchWithTimeout(`${base}/data`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(mine) }, 30000);
  if (!post.ok) throw new Error('Das andere Handy konnte die Daten nicht übernehmen.');
  return { incoming: normalize(remote.data), received, sent };
}
