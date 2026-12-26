import { poly1305 } from '@noble/ciphers/_poly1305.js';
import { xchacha20, xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { fetch as expoFetch } from 'expo/fetch';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { mediaDir, mediaFiles, normalize, WEB, type MediaFolder } from './storage';
import { isVideo, type AppData } from './types';

/**
 * Online-Abgleich über Supabase – Ende-zu-Ende verschlüsselt.
 *
 * Beide Handys teilen einen geheimen Schlüssel (einmal per QR-Code ausgetauscht).
 * Daraus entstehen:
 *  - der Zugangs-Schlüssel (Header x-space-key) – nur wer ihn kennt, sieht den Ordner,
 *  - der Verschlüsselungs-Schlüssel – verlässt nie das Handy.
 * Jedes Handy schreibt seinen eigenen Stand in eine eigene Zeile und liest die des anderen;
 * zusammengeführt wird lokal mit derselben Logik wie beim WLAN-Abgleich.
 * Fotos (verkleinert), Sprachnachrichten und Lieder liegen verschlüsselt im Speicher.
 * Videos bleiben dem WLAN-Abgleich vorbehalten (zu groß).
 */

// eigenes UTF-8, damit nichts von TextEncoder/TextDecoder der Plattform abhängt
export function utf8ToBytes(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c < 0xdc00 && i + 1 < str.length) {
      const d = str.charCodeAt(i + 1);
      if (d >= 0xdc00 && d < 0xe000) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}
export function bytesToUtf8(b: Uint8Array): string {
  let s = '';
  let chunk: number[] = [];
  const flush = () => {
    s += String.fromCharCode(...chunk);
    chunk = [];
  };
  for (let i = 0; i < b.length; ) {
    const x = b[i];
    let c: number;
    if (x < 0x80) {
      c = x;
      i += 1;
    } else if (x < 0xe0) {
      c = ((x & 31) << 6) | (b[i + 1] & 63);
      i += 2;
    } else if (x < 0xf0) {
      c = ((x & 15) << 12) | ((b[i + 1] & 63) << 6) | (b[i + 2] & 63);
      i += 3;
    } else {
      c = ((x & 7) << 18) | ((b[i + 1] & 63) << 12) | ((b[i + 2] & 63) << 6) | (b[i + 3] & 63);
      i += 4;
    }
    if (c >= 0x10000) {
      c -= 0x10000;
      chunk.push(0xd800 + (c >> 10), 0xdc00 + (c & 1023));
    } else chunk.push(c);
    if (chunk.length > 4096) flush();
  }
  flush();
  return s;
}

const URL_BASE = 'https://bereebqxoccmruwfcqzn.supabase.co';
// öffentlicher App-Schlüssel – Zugriff regeln die Datenbank-Regeln + der geheime Schlüssel
const API_KEY = 'sb_publishable_bR7h2tmkF33WmMJLUcLJPw_P5dYMwRU';
const CODE_PREFIX = '2512cloud:';

export interface CloudConfig {
  master: string; // hex, 32 Bytes
  device: string;
  connectedAt: number;
  lastSync?: number;
  lastError?: string;
  lastPushHash?: string;
  /** wann die Notfall-Karte gesichert wurde */
  rescueSavedAt?: number;
  /** updated_at der Partner-Zeilen, die schon zusammengeführt sind */
  seen?: Record<string, string>;
}

// ---------- lokale Ablage (nicht in den App-Daten, damit der Schlüssel nie mitgeschickt wird)

const WEB_KEY = 'app2512-cloud';
const cfgFile = () => new File(Paths.document, 'cloud.json');
const upFile = () => new File(Paths.document, 'cloud-uploaded.json');

function readJson<T>(file: () => File, webKey: string, fallback: T): T {
  try {
    if (WEB) {
      const t = (globalThis as any).localStorage?.getItem(webKey);
      return t ? (JSON.parse(t) as T) : fallback;
    }
    const f = file();
    return f.exists ? (JSON.parse(f.textSync()) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(file: () => File, webKey: string, value: unknown) {
  const text = JSON.stringify(value);
  if (WEB) {
    (globalThis as any).localStorage?.setItem(webKey, text);
    return;
  }
  const f = file();
  if (!f.exists) f.create();
  f.writeSync(text);
}

type Listener = () => void;
const listeners = new Set<Listener>();
export function onCloudChange(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
const emit = () => listeners.forEach((l) => l());

let cfgCache: CloudConfig | null | undefined;
export function cloudConfig(): CloudConfig | null {
  if (cfgCache === undefined) cfgCache = readJson<CloudConfig | null>(cfgFile, WEB_KEY, null);
  return cfgCache;
}
function saveConfig(c: CloudConfig | null) {
  cfgCache = c;
  if (c) writeJson(cfgFile, WEB_KEY, c);
  else if (WEB) (globalThis as any).localStorage?.removeItem(WEB_KEY);
  else if (cfgFile().exists) cfgFile().delete();
  emit();
}
function patchConfig(p: Partial<CloudConfig>) {
  const c = cloudConfig();
  if (c) saveConfig({ ...c, ...p });
}

// ---------- Zufall & Schlüssel

export function randomBytes(n: number): Uint8Array {
  const c = (globalThis as any).crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint8Array(n));
  // native UUIDs (SecureRandom / SecRandom) als Zufallsquelle, durch SHA-256 gemischt
  const native: (() => string) | undefined = (globalThis as any).expo?.uuidv4;
  if (!native) throw new Error('Kein sicherer Zufall verfügbar.');
  const out = new Uint8Array(n);
  let filled = 0;
  let round = 0;
  while (filled < n) {
    const seed = `${native()}${native()}${native()}|${round++}|${Date.now()}`;
    const block = sha256(utf8ToBytes(seed));
    out.set(block.slice(0, Math.min(32, n - filled)), filled);
    filled += 32;
  }
  return out;
}

const derive = (master: string, label: string) => sha256(utf8ToBytes(`2512|${label}|${master}`));

interface Keys {
  access: string; // Header-Wert
  space: string; // sha256(access) – so heißt die Zeile / der Ordner
  enc: Uint8Array;
}
let keyCache: { master: string; keys: Keys } | null = null;
function keys(c: CloudConfig): Keys {
  if (keyCache?.master === c.master) return keyCache.keys;
  const access = bytesToHex(derive(c.master, 'access'));
  const k = { access, space: bytesToHex(sha256(utf8ToBytes(access))), enc: derive(c.master, 'enc') };
  keyCache = { master: c.master, keys: k };
  return k;
}

/** Absender-Schlüssel für Mitteilungen – auf beiden Handys derselbe, verlässt sie nie */
export function pushSecret(): Uint8Array | null {
  const c = cloudConfig();
  return c ? derive(c.master, 'push') : null;
}

/** was das andere Handy schon gemeldet bekommen hat */
const knownFile = () => new File(Paths.document, 'push-known.json');
export const readKnown = <T,>(): T | null => readJson<T | null>(knownFile, 'app2512-known', null);
export const writeKnown = (v: unknown) => writeJson(knownFile, 'app2512-known', v);

export function encrypt(key: Uint8Array, plain: Uint8Array): Uint8Array {
  const nonce = randomBytes(24);
  const ct = xchacha20poly1305(key, nonce).encrypt(plain);
  const out = new Uint8Array(24 + ct.length);
  out.set(nonce);
  out.set(ct, 24);
  return out;
}
export function decrypt(key: Uint8Array, box: Uint8Array): Uint8Array {
  return xchacha20poly1305(key, box.subarray(0, 24)).decrypt(box.subarray(24));
}

const tick = () => new Promise((r) => setTimeout(r, 0));
/** so viel wird am Stück gerechnet, danach darf die App kurz etwas anderes tun (durch 64 teilbar) */
const CHUNK = 32768;

/** XChaCha20-Poly1305 in Häppchen – gleiches Ergebnis wie encrypt/decrypt, aber ohne die App anzuhalten */
async function sealing(key: Uint8Array, nonce: Uint8Array, input: Uint8Array, decrypting: boolean): Promise<{ out: Uint8Array; tag: Uint8Array }> {
  const mac = poly1305.create(xchacha20(key, nonce, new Uint8Array(32)));
  const out = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i += CHUNK) {
    const part = input.subarray(i, i + CHUNK);
    const target = out.subarray(i, i + part.length);
    xchacha20(key, nonce, part, target, 1 + i / 64);
    mac.update(decrypting ? part : target);
    await tick();
  }
  if (input.length % 16) mac.update(new Uint8Array(16 - (input.length % 16)));
  const lengths = new DataView(new ArrayBuffer(16));
  lengths.setUint32(8, input.length, true);
  mac.update(new Uint8Array(lengths.buffer));
  return { out, tag: mac.digest() };
}
export async function encryptSlowly(key: Uint8Array, plain: Uint8Array): Promise<Uint8Array> {
  const nonce = randomBytes(24);
  const { out, tag } = await sealing(key, nonce, plain, false);
  const box = new Uint8Array(40 + out.length);
  box.set(nonce);
  box.set(out, 24);
  box.set(tag, 24 + out.length);
  return box;
}
export async function decryptSlowly(key: Uint8Array, box: Uint8Array): Promise<Uint8Array> {
  if (box.length < 40) throw new Error('zu kurz');
  const { out, tag } = await sealing(key, box.slice(0, 24), box.subarray(24, box.length - 16), true);
  let diff = 0;
  for (let i = 0; i < 16; i++) diff |= tag[i] ^ box[box.length - 16 + i];
  if (diff) throw new Error('invalid tag');
  return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return s;
}
const B64_VALUE = Uint8Array.from({ length: 128 }, (_, c) => Math.max(0, B64.indexOf(String.fromCharCode(c))));
export function fromB64(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    // hinter dem Ende steht NaN – das zählt als 0
    const at = (k: number) => B64_VALUE[clean.charCodeAt(i + k)] | 0;
    const n = (at(0) << 18) | (at(1) << 12) | (at(2) << 6) | at(3);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

// ---------- Verbinden

/** dieses Handy erstellt den gemeinsamen Schlüssel */
export function createCloud(): CloudConfig {
  const c: CloudConfig = { master: bytesToHex(randomBytes(32)), device: bytesToHex(randomBytes(8)), connectedAt: Date.now() };
  saveConfig(c);
  return c;
}

/** Code für das andere Handy (QR oder als Text) */
export function pairCode(c: CloudConfig): string {
  return CODE_PREFIX + c.master;
}

export function isPairCode(text: string): boolean {
  return /2512cloud:[0-9a-f]{64}/i.test(text);
}

/** liest den Schlüssel aus QR-Text, geteilter Nachricht oder abgetipptem Code (mit Leerzeichen/Strichen) */
export function parseCode(text: string): string | null {
  const m = text.match(/2512cloud:([0-9a-f]{64})/i);
  if (m) return m[1].toLowerCase();
  const hex = text.replace(/[\s\-–·.]/g, '');
  return /^[0-9a-f]{64}$/i.test(hex) ? hex.toLowerCase() : null;
}

/** mit dem Schlüssel des anderen Handys verbinden */
export function joinCloud(text: string): CloudConfig {
  const master = parseCode(text);
  if (!master) throw new Error('Das ist kein gültiger 2512-Code. Er hat 64 Zeichen (0–9 und a–f).');
  const c: CloudConfig = { master, device: bytesToHex(randomBytes(8)), connectedAt: Date.now() };
  saveConfig(c);
  writeJson(upFile, `${WEB_KEY}-up`, []);
  return c;
}

export function leaveCloud() {
  saveConfig(null);
  writeJson(upFile, `${WEB_KEY}-up`, []);
}

// ---------- Server

async function call(path: string, init: RequestInit & { timeout?: number; binary?: boolean } = {}): Promise<Response> {
  const c = cloudConfig();
  if (!c) throw new Error('Nicht verbunden');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init.timeout ?? 30000);
  try {
    // Binärdaten (Fotos) über Expos eigenes fetch – zuverlässig mit Uint8Array auf iOS & Android
    const doFetch = (init.binary ? expoFetch : fetch) as typeof fetch;
    const { binary: _b, timeout: _t, ...rest } = init;
    return await doFetch(URL_BASE + path, {
      ...rest,
      signal: ctrl.signal,
      headers: { apikey: API_KEY, Authorization: `Bearer ${API_KEY}`, 'x-space-key': keys(c).access, ...(init.headers as Record<string, string>) },
    });
  } catch {
    throw new Error(ctrl.signal.aborted ? 'Zeitüberschreitung – Internet zu langsam?' : 'Keine Verbindung zum Internet');
  } finally {
    clearTimeout(t);
  }
}

/** was zum anderen Handy geht: wie beim Paket – ohne Wunschliste, ohne lokale Einstellungen */
export function cloudPayload(data: AppData): AppData {
  return {
    ...data,
    gifts: [],
    settings: { togetherSince: data.settings.togetherSince, person1: data.settings.person1, person2: data.settings.person2, introBook: data.settings.introBook },
  };
}

interface Row {
  device: string;
  body: string;
  updated_at: string;
}

/** holt neue Stände vom anderen Handy (null = nichts Neues) */
export async function pullCloud(): Promise<AppData[]> {
  const c = cloudConfig();
  if (!c) return [];
  const k = keys(c);
  const rowsOf = async (select: string): Promise<Row[]> => {
    const res = await call(`/rest/v1/sync_state?space=eq.${k.space}&device=neq.${c.device}&select=${select}`);
    if (!res.ok) throw new Error(`Server antwortet nicht (${res.status})`);
    return (await res.json()) as Row[];
  };
  const seen = { ...(c.seen ?? {}) };
  // erst nur schauen, ob es etwas Neues gibt – die ganzen Daten kommen nur dann
  const news = (await rowsOf('device,updated_at')).some((r) => seen[r.device] !== r.updated_at);
  const rows = news ? await rowsOf('device,body,updated_at') : [];
  const out: AppData[] = [];
  for (const r of rows) {
    if (seen[r.device] === r.updated_at) continue;
    try {
      const plain = await decryptSlowly(k.enc, fromB64(r.body));
      out.push(normalize(JSON.parse(bytesToUtf8(plain))));
      seen[r.device] = r.updated_at;
    } catch {
      throw new Error('Daten vom anderen Handy konnten nicht entschlüsselt werden – ist es derselbe Code?');
    }
  }
  pulled = out.length ? seen : null;
  return out;
}

let pulled: Record<string, string> | null = null;
/** erst nach dem Zusammenführen merken – sonst ginge ein Stand verloren, wenn dazwischen etwas schiefgeht */
export function confirmPull() {
  if (pulled) patchConfig({ seen: pulled });
  pulled = null;
}

let pushed: { data: AppData; master: string } | null = null;
/** schreibt den eigenen Stand, wenn er sich geändert hat */
export async function pushCloud(data: AppData): Promise<boolean> {
  const c = cloudConfig();
  if (!c) return false;
  // seit dem letzten Mal nichts geändert
  if (pushed?.data === data && pushed.master === c.master) return false;
  const k = keys(c);
  const json = utf8ToBytes(JSON.stringify(cloudPayload(data)));
  const hash = bytesToHex(sha256(json));
  if (hash === c.lastPushHash) {
    pushed = { data, master: c.master };
    return false;
  }
  const body = toB64(await encryptSlowly(k.enc, json));
  const res = await call('/rest/v1/sync_state', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ space: k.space, device: c.device, body }),
  });
  if (!res.ok) throw new Error(`Hochladen fehlgeschlagen (${res.status})`);
  patchConfig({ lastPushHash: hash });
  pushed = { data, master: c.master };
  return true;
}

// ---------- Fotos & Tonaufnahmen

const objectPath = (space: string, folder: MediaFolder, name: string) => `${space}/${folder}/${encodeURIComponent(name)}`;
const mediaKey = (folder: MediaFolder, name: string) => `${folder}/${name}`;
const cloudable = (name: string) => !isVideo(name);

async function photoBytes(f: File): Promise<Uint8Array> {
  try {
    const ctx = ImageManipulator.manipulate(f.uri);
    ctx.resize({ width: 1600 });
    const img = await ctx.renderAsync();
    const res = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    const tmp = new File(res.uri);
    const bytes = await tmp.bytes();
    try {
      tmp.delete();
    } catch {
      // egal
    }
    return bytes;
  } catch {
    return f.bytes();
  }
}

export interface MediaProgress {
  up: number;
  upTotal: number;
  down: number;
  downTotal: number;
}

/** Pause zwischen zwei Fotos, damit die App dabei benutzbar bleibt */
const breathe = () => new Promise((r) => setTimeout(r, 120));
let mediaChecked: { data: AppData; master: string; until: number } | null = null;

/** lädt eigene neue Fotos hoch und holt die fehlenden vom anderen Handy */
export async function syncMedia(data: AppData, onProgress?: (p: MediaProgress) => void): Promise<{ uploaded: number; downloaded: number; waiting: number }> {
  const c = cloudConfig();
  if (!c || WEB) return { uploaded: 0, downloaded: 0, waiting: 0 };
  // nichts geändert und alles schon da: nicht wieder jede Datei einzeln prüfen
  if (mediaChecked?.data === data && mediaChecked.master === c.master && Date.now() < mediaChecked.until) return { uploaded: 0, downloaded: 0, waiting: 0 };
  const k = keys(c);
  const done = new Set(readJson<string[]>(upFile, `${WEB_KEY}-up`, []));
  const seen = new Set<string>();
  const all = mediaFiles(cloudPayload(data)).filter(({ folder, name }) => {
    const key = mediaKey(folder, name);
    if (seen.has(key) || !cloudable(name)) return false;
    seen.add(key);
    return true;
  });
  const local = (folder: MediaFolder, name: string) => new File(mediaDir(folder), name);
  const toUp = all.filter(({ folder, name }) => !done.has(mediaKey(folder, name)) && local(folder, name).exists);
  const toDown = all.filter(({ folder, name }) => !local(folder, name).exists);
  const p: MediaProgress = { up: 0, upTotal: toUp.length, down: 0, downTotal: toDown.length };
  onProgress?.(p);

  let uploaded = 0;
  for (const { folder, name } of toUp) {
    const f = local(folder, name);
    const plain = folder === 'photos' ? await photoBytes(f) : await f.bytes();
    await breathe();
    const box = await encryptSlowly(k.enc, plain);
    const res = await call(`/storage/v1/object/vault/${objectPath(k.space, folder, name)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: box as unknown as BodyInit,
      timeout: 120000,
      binary: true,
    });
    // schon vorhanden (z. B. nach Neuinstallation) zählt auch als erledigt
    const ok = res.ok || res.status === 409 || (res.status === 400 && /exists|Duplicate/i.test(await res.text()));
    if (ok) {
      done.add(mediaKey(folder, name));
      uploaded++;
      if (uploaded % 5 === 0) writeJson(upFile, `${WEB_KEY}-up`, [...done]);
    }
    p.up++;
    onProgress?.({ ...p });
  }
  writeJson(upFile, `${WEB_KEY}-up`, [...done]);

  let downloaded = 0;
  let waiting = 0;
  for (const { folder, name } of toDown) {
    const res = await call(`/storage/v1/object/authenticated/vault/${objectPath(k.space, folder, name)}`, { timeout: 120000, binary: true });
    p.down++;
    if (!res.ok) {
      waiting++; // das andere Handy hat es noch nicht hochgeladen
      onProgress?.({ ...p });
      continue;
    }
    const box = new Uint8Array(await res.arrayBuffer());
    await breathe();
    try {
      const plain = await decryptSlowly(k.enc, box);
      const target = local(folder, name);
      if (!target.exists) target.create();
      target.writeSync(plain);
      done.add(mediaKey(folder, name)); // liegt schon im Speicher
      downloaded++;
    } catch {
      waiting++;
    }
    onProgress?.({ ...p });
  }
  writeJson(upFile, `${WEB_KEY}-up`, [...done]);
  // fehlt drüben noch etwas, in einer Minute nochmal schauen – sonst nach zehn
  mediaChecked = { data, master: c.master, until: Date.now() + (waiting || uploaded < toUp.length ? 60000 : 600000) };
  return { uploaded, downloaded, waiting };
}

export function markRescueSaved() {
  patchConfig({ rescueSavedAt: Date.now() });
}

/** Code in 4er-Gruppen – gut lesbar zum Abschreiben */
export function codeGroups(c: CloudConfig): string[] {
  return c.master.match(/.{4}/g) ?? [];
}

export function markCloudResult(ok: boolean, error?: string) {
  patchConfig(ok ? { lastSync: Date.now(), lastError: undefined } : { lastError: error });
}
