import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { File, Paths } from 'expo-file-system';

import { bytesToUtf8, decrypt, encrypt, fromB64, toB64, utf8ToBytes } from './cloud';
import { normalize, variants } from './hunt';
import { uid, WEB } from './storage';
import type { AppData, EggEffect, EggExtra, EggMilestone, EggSet, Person } from './types';

/**
 * Easter Eggs.
 * Feste Geheimnisse (stecken in der App) + eigene, die eine Person für die andere versteckt.
 * Geheimwörter: gespeichert wird nur ein Hash – die Überraschung ist mit dem Wort selbst verschlüsselt,
 * damit niemand sie vorher findet.
 */

export interface SecretPayload {
  message: string;
  photo?: string;
  voice?: string;
  voiceSec?: number;
  effect: EggEffect;
  /** Buchstaben des Meisterworts, die dieses Ei verrät */
  letters?: { pos: number; ch: string }[];
}

export type ExtraKind = EggExtra['kind'];

/** fest eingebaute Geheimnisse – mit Rätsel-Tipp fürs Sammelalbum */
export const BUILT_IN: { id: string; title: string; clue: string; emoji: string }[] = [
  { id: 'logo7', title: 'Sieben Mal', clue: 'Manchmal muss man öfter klopfen …', emoji: '🔢' },
  { id: 'seconds', title: 'Jede Sekunde', clue: 'Halt fest, was zählt.', emoji: '⏱️' },
  { id: 'time1225', title: 'Unsere Uhrzeit', clue: 'Schau mal zur richtigen Zeit vorbei.', emoji: '🕛' },
  { id: 'night', title: 'Nachteule', clue: 'Wenn alle anderen schlafen …', emoji: '🌙' },
  { id: 'heart100', title: 'Hundert Mal', clue: 'Ganz oft aneinander denken.', emoji: '💯' },
];

const secretKey = (setId: string, word: string) => sha256(utf8ToBytes(`2512egg|${setId}|${word}`));
export const secretHash = (setId: string, word: string) => bytesToHex(sha256(utf8ToBytes(`2512egghash|${setId}|${word}`)));
export const normWord = (w: string) => normalize('text', w);

/** prüft eine Sucheingabe gegen alle Geheimwörter für mich */
export function matchSecret(data: AppData, me: Person | undefined, query: string): { set: EggSet; id: string; payload: SecretPayload } | null {
  for (const word of variants('text', query)) {
    const hit = word.length < 3 ? null : matchWord(data, me, word);
    if (hit) return hit;
  }
  return null;
}

function matchWord(data: AppData, me: Person | undefined, word: string): { set: EggSet; id: string; payload: SecretPayload } | null {
  for (const set of data.eggs ?? []) {
    if (me && set.to !== me) continue;
    const hash = secretHash(set.id, word);
    if (set.master?.hash === secretHash(set.id, `master|${word}`)) {
      try {
        const payload = JSON.parse(bytesToUtf8(decrypt(secretKey(set.id, `master|${word}`), fromB64(set.master.box)))) as SecretPayload;
        return { set, id: 'master', payload };
      } catch {
        return null;
      }
    }
    const hit = set.secrets.find((s) => s.hash === hash);
    if (!hit) continue;
    try {
      const payload = JSON.parse(bytesToUtf8(decrypt(secretKey(set.id, word), fromB64(hit.box)))) as SecretPayload;
      return { set, id: hit.id, payload };
    } catch {
      return null;
    }
  }
  return null;
}

// ---------- schwere Eier: Klopfzeichen, geheimer Ort, geheimer Moment

/** Klopfzeichen "2-5-1-2" (Gruppen von Taps mit Pausen dazwischen) */
export const tapKey = (groups: number[]) => `klopfen|${groups.join('-')}`;
export function parseTaps(text: string): number[] {
  return text
    .split(/[^0-9]+/)
    .map(Number)
    .filter((n) => n > 0 && n < 20);
}
/** Ort auf ~100 m genau: Raster mit 3 Nachkommastellen */
const cell = (lat: number, lng: number) => `ort|${lat.toFixed(3)},${lng.toFixed(3)}`;
export function placeKeys(lat: number, lng: number): string[] {
  const out: string[] = [];
  for (const a of [-0.001, 0, 0.001]) for (const b of [-0.001, 0, 0.001]) out.push(cell(lat + a, lng + b));
  return out;
}
/** Moment: ein Tag – oder eine Stunde an einem Tag */
export const momentKey = (date: string, hour?: number) => `moment|${date}${hour != null ? `T${String(hour).padStart(2, '0')}` : ''}`;
export function momentKeys(now: Date): string[] {
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return [momentKey(d), momentKey(d, now.getHours())];
}

/** prüft Schlüssel-Kandidaten gegen die schweren Eier für mich */
export function matchExtra(data: AppData, me: Person | undefined, kind: ExtraKind, keys: string[]): { set: EggSet; id: string; payload: SecretPayload } | null {
  for (const set of data.eggs ?? []) {
    if (me && set.to !== me) continue;
    for (const k of keys) {
      const hash = secretHash(set.id, k);
      const hit = (set.extras ?? []).find((x) => x.kind === kind && x.hash === hash);
      if (!hit) continue;
      try {
        return { set, id: hit.id, payload: JSON.parse(bytesToUtf8(decrypt(secretKey(set.id, k), fromB64(hit.box)))) as SecretPayload };
      } catch {
        return null;
      }
    }
  }
  return null;
}

// ---------- Entwurf (nur auf diesem Handy)

export interface ExtraDraft extends SecretPayload {
  id: string;
  kind: ExtraKind;
  clue: string;
  taps?: string;
  lat?: number;
  lng?: number;
  date?: string;
  hour?: number;
}

export interface MasterDraft {
  word: string;
  clue: string;
  message: string;
  photo?: string;
  voice?: string;
  voiceSec?: number;
}

/** Schlüssel einer schweren Aufgabe – oder null, solange sie unvollständig ist */
export function extraKey(x: ExtraDraft): string | null {
  if (x.kind === 'klopfen') {
    const g = parseTaps(x.taps ?? '');
    return g.length >= 2 ? tapKey(g) : null;
  }
  if (x.kind === 'ort') return x.lat != null && x.lng != null ? cell(x.lat, x.lng) : null;
  return x.date ? momentKey(x.date, x.hour) : null;
}

export interface EggDraft {
  id: string;
  from: Person;
  to: Person;
  secrets: ({ id: string; word: string; clue?: string } & SecretPayload)[];
  extras?: ExtraDraft[];
  master?: MasterDraft;
  loves: string[];
  milestones: EggMilestone[];
  updatedAt: number;
}

const KEY = 'app2512-egg-draft';
const file = () => new File(Paths.document, 'eggs-draft.json');

export function loadEggDraft(me: Person): EggDraft {
  try {
    const t = WEB ? (globalThis as any).localStorage?.getItem(KEY) : file().exists ? file().textSync() : null;
    if (t) return JSON.parse(t) as EggDraft;
  } catch {
    // neu anfangen
  }
  return { id: uid('e_'), from: me, to: me === 'a' ? 'b' : 'a', secrets: [], loves: [], milestones: [], updatedAt: Date.now() };
}

export function saveEggDraft(d: EggDraft) {
  const t = JSON.stringify(d);
  if (WEB) (globalThis as any).localStorage?.setItem(KEY, t);
  else file().writeSync(t);
}

export function sealEggs(d: EggDraft): EggSet {
  const media: EggSet['media'] = [];
  const addMedia = (x: { photo?: string; voice?: string }) => {
    if (x.photo) media.push({ folder: 'photos', name: x.photo });
    if (x.voice) media.push({ folder: 'audio', name: x.voice });
  };
  const okSecrets = d.secrets.filter((s) => normWord(s.word).length >= 3 && (s.message.trim() || s.photo || s.voice));
  const okExtras = (d.extras ?? []).filter((x) => extraKey(x) && (x.message.trim() || x.photo || x.voice));

  // Meisterwort: Buchstaben reihum auf alle eigenen Eier verteilen
  const masterWord = normWord(d.master?.word ?? '');
  const chars = (d.master?.word ?? '').toUpperCase().replace(/[^A-ZÄÖÜ0-9]/g, '').split('');
  const eggCount = okSecrets.length + okExtras.length;
  const lettersOf = (i: number) => (masterWord.length >= 3 && eggCount ? chars.map((ch, pos) => ({ pos, ch })).filter((x) => x.pos % eggCount === i) : []);

  const sealOne = (key: string, payload: SecretPayload) => toB64(encrypt(secretKey(d.id, key), utf8ToBytes(JSON.stringify(payload))));
  const secrets = okSecrets.map((s, i) => {
    const word = normWord(s.word);
    const letters = lettersOf(i);
    addMedia(s);
    return { id: s.id, hash: secretHash(d.id, word), clue: s.clue?.trim() || undefined, positions: letters.map((l) => l.pos), box: sealOne(word, { message: s.message.trim(), photo: s.photo, voice: s.voice, voiceSec: s.voiceSec, effect: s.effect, letters }) };
  });
  const extras: EggExtra[] = okExtras.map((x, j) => {
    const key = extraKey(x)!;
    const letters = lettersOf(okSecrets.length + j);
    addMedia(x);
    return { id: x.id, kind: x.kind, hash: secretHash(d.id, key), clue: x.clue.trim() || undefined, positions: letters.map((l) => l.pos), box: sealOne(key, { message: x.message.trim(), photo: x.photo, voice: x.voice, voiceSec: x.voiceSec, effect: x.effect, letters }) };
  });
  let master: EggSet['master'];
  if (d.master && masterWord.length >= 3 && (d.master.message.trim() || d.master.photo)) {
    addMedia(d.master);
    master = { hash: secretHash(d.id, `master|${masterWord}`), length: chars.length, clue: d.master.clue.trim() || undefined, box: sealOne(`master|${masterWord}`, { message: d.master.message.trim(), photo: d.master.photo, voice: d.master.voice, voiceSec: d.master.voiceSec, effect: 'konfetti' }) };
  }
  const milestones = d.milestones.filter((m) => m.days > 0 && (m.text.trim() || m.photo)).map((m) => ({ ...m, text: m.text.trim() }));
  milestones.forEach((m) => addMedia(m));
  return { id: d.id, from: d.from, to: d.to, secrets, extras, master, loves: d.loves.map((l) => l.trim()).filter(Boolean), milestones, media, updatedAt: Date.now() };
}

// ---------- Album

/** alle Geheimnisse, die es für mich gibt – mit Status */
export function eggAlbum(data: AppData, me: Person | undefined) {
  const found = data.eggsFound ?? {};
  const who = me ?? 'a';
  const sets = (data.eggs ?? []).filter((s) => !me || s.to === me);
  const items: { key: string; title: string; clue: string; emoji: string; foundAt?: number }[] = BUILT_IN.map((b) => ({ key: b.id, title: b.title, clue: b.clue, emoji: b.emoji, foundAt: found[`${who}:${b.id}`] }));
  const KIND: Record<ExtraKind, { title: string; emoji: string; tip: string }> = {
    klopfen: { title: 'Klopfzeichen', emoji: '🥁', tip: 'Manche Zahlen muss man klopfen …' },
    ort: { title: 'Geheimer Ort', emoji: '📍', tip: 'Irgendwo auf der Karte, lange drücken …' },
    moment: { title: 'Geheimer Moment', emoji: '⏳', tip: 'Zur richtigen Zeit vorbeischauen …' },
  };
  sets.forEach((s) =>
    s.secrets.forEach((x, i) => items.push({ key: `w:${x.id}`, title: `Geheimwort ${i + 1}`, clue: x.clue ?? 'Ein Wort, das nur ihr kennt – irgendwo kann man suchen …', emoji: '🔑', foundAt: found[`${who}:w:${x.id}`] })),
  );
  sets.forEach((s) =>
    (s.extras ?? []).forEach((x) => items.push({ key: `x:${x.id}`, title: KIND[x.kind].title, clue: x.clue ?? KIND[x.kind].tip, emoji: KIND[x.kind].emoji, foundAt: found[`${who}:x:${x.id}`] })),
  );
  sets.forEach((s) => s.milestones.forEach((m) => items.push({ key: `m:${m.days}`, title: `${m.days} Tage`, clue: 'Kommt ganz von allein – mit der Zeit.', emoji: '🏆', foundAt: found[`${who}:m:${m.days}`] })));
  sets.forEach((s) => s.master && items.push({ key: 'master', title: 'Das Meisterwort', clue: s.master.clue ?? 'Sammle alle Buchstaben – und such nach dem Wort.', emoji: '👑', foundAt: found[`${who}:master`] }));
  return { items, found: items.filter((i) => i.foundAt).length };
}

/** Buchstaben-Felder des Meisterworts: gefundene Buchstaben, sonst null */
export function masterSlots(data: AppData, me: Person | undefined): (string | null)[] | null {
  const set = (data.eggs ?? []).find((s) => (!me || s.to === me) && s.master);
  if (!set?.master) return null;
  const who = me ?? 'a';
  const slots: (string | null)[] = Array.from({ length: set.master.length }, () => null);
  for (const [k, letters] of Object.entries(data.eggLetters ?? {})) {
    if (!k.startsWith(`${who}:`)) continue;
    for (const l of letters) if (l.pos < slots.length) slots[l.pos] = l.ch;
  }
  return slots;
}

/** "Was ich an dir liebe" – vom anderen für mich */
export function lovesFor(data: AppData, me: Person | undefined): { from: Person; loves: string[] } | null {
  const set = (data.eggs ?? []).find((s) => (!me || s.to === me) && s.loves.length);
  return set ? { from: set.from, loves: set.loves } : null;
}

/** Meilenstein, der heute (oder in den letzten 3 Tagen) erreicht wurde und noch nicht gefeiert ist */
export function dueMilestone(data: AppData, me: Person | undefined, days: number): { m: EggMilestone; from: Person } | null {
  const who = me ?? 'a';
  for (const s of data.eggs ?? []) {
    if (me && s.to !== me) continue;
    for (const m of s.milestones) {
      if (days >= m.days && days - m.days <= 3 && !data.eggsFound?.[`${who}:m:${m.days}`]) return { m, from: s.from };
    }
  }
  return null;
}
