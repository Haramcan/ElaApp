import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { File, Paths } from 'expo-file-system';

import { bytesToUtf8, decrypt, encrypt, fromB64, toB64, utf8ToBytes } from './cloud';
import { normalize } from './hunt';
import { uid, WEB } from './storage';
import type { AppData, EggEffect, EggMilestone, EggSet, Person } from './types';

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
}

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
  const word = normWord(query);
  if (word.length < 3) return null;
  for (const set of data.eggs ?? []) {
    if (me && set.to !== me) continue;
    const hash = secretHash(set.id, word);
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

// ---------- Entwurf (nur auf diesem Handy)

export interface EggDraft {
  id: string;
  from: Person;
  to: Person;
  secrets: ({ id: string; word: string } & SecretPayload)[];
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
  const secrets = d.secrets
    .filter((s) => normWord(s.word).length >= 3 && (s.message.trim() || s.photo || s.voice))
    .map((s) => {
      const word = normWord(s.word);
      const payload: SecretPayload = { message: s.message.trim(), photo: s.photo, voice: s.voice, voiceSec: s.voiceSec, effect: s.effect };
      if (s.photo) media.push({ folder: 'photos', name: s.photo });
      if (s.voice) media.push({ folder: 'audio', name: s.voice });
      return { id: s.id, hash: secretHash(d.id, word), box: toB64(encrypt(secretKey(d.id, word), utf8ToBytes(JSON.stringify(payload)))) };
    });
  const milestones = d.milestones.filter((m) => m.days > 0 && (m.text.trim() || m.photo)).map((m) => ({ ...m, text: m.text.trim() }));
  milestones.forEach((m) => m.photo && media.push({ folder: 'photos', name: m.photo }));
  return { id: d.id, from: d.from, to: d.to, secrets, loves: d.loves.map((l) => l.trim()).filter(Boolean), milestones, media, updatedAt: Date.now() };
}

// ---------- Album

/** alle Geheimnisse, die es für mich gibt – mit Status */
export function eggAlbum(data: AppData, me: Person | undefined) {
  const found = data.eggsFound ?? {};
  const who = me ?? 'a';
  const sets = (data.eggs ?? []).filter((s) => !me || s.to === me);
  const items: { key: string; title: string; clue: string; emoji: string; foundAt?: number }[] = BUILT_IN.map((b) => ({ key: b.id, title: b.title, clue: b.clue, emoji: b.emoji, foundAt: found[`${who}:${b.id}`] }));
  sets.forEach((s) =>
    s.secrets.forEach((x, i) => items.push({ key: `w:${x.id}`, title: `Geheimwort ${i + 1}`, clue: 'Ein Wort, das nur ihr kennt – irgendwo kann man suchen …', emoji: '🔑', foundAt: found[`${who}:w:${x.id}`] })),
  );
  sets.forEach((s) => s.milestones.forEach((m) => items.push({ key: `m:${m.days}`, title: `${m.days} Tage`, clue: 'Kommt ganz von allein – mit der Zeit.', emoji: '🏆', foundAt: found[`${who}:m:${m.days}`] })));
  return { items, found: items.filter((i) => i.foundAt).length };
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
