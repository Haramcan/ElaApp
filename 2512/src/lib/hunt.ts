import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { File, Paths } from 'expo-file-system';

import { bytesToUtf8, decrypt, encrypt, fromB64, randomBytes, toB64, utf8ToBytes } from './cloud';
import { uid, WEB } from './storage';
import type { Hunt, HuntAnswer, HuntFinal, HuntProgress, HuntStation, Person } from './types';

/**
 * Schatzsuche.
 * Jede Station ist mit einem eigenen Schlüssel verschlüsselt. Den Schlüssel der nächsten Station
 * bekommt man nur mit der richtigen Antwort – vorher ist ihr Inhalt nicht lesbar, auch nicht in den Daten.
 * Der Entwurf (mit Lösungen im Klartext) bleibt nur auf dem Handy, das die Suche baut.
 */

// ---------- Antworten vergleichbar machen

export function normalize(type: HuntAnswer, raw: string): string {
  const s = raw.trim();
  if (type === 'qr') {
    const m = s.match(/2512hunt:([a-z0-9]+)/i);
    return (m ? m[1] : s).toLowerCase();
  }
  if (type === 'number') return s.replace(/\D/g, '');
  if (type === 'date') return s;
  if (type === 'none') return '';
  // das türkische ı (ohne Punkt) zählt wie i – "Anlamazdın" = "Anlamazdin"
  return plain(s.replace(/[ıİ]/g, 'i'));
}

const plain = (s: string) =>
  s
    // manche Tastaturen schicken ä als a + Punkte
    .normalize('NFC')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

/** alle Schreibweisen, die für eine Eingabe gelten sollen (in dieser Reihenfolge probiert) */
export function variants(type: HuntAnswer, raw: string): string[] {
  const out = [normalize(type, raw)];
  if (type === 'text') {
    // so wurde bis Version 1.10 verschlüsselt (ı fiel weg)
    out.push(plain(raw.trim()));
    // "die Kaffeemaschine", "Im Extrablatt" → auch ohne das kleine Wort davor
    const m = raw.trim().match(/^(?:der|die|das|den|dem|des|ein|eine|einen|einem|einer|im|in|am|an|auf|bei|beim|vom|von|zum|zur)\s+(?:der|die|das|den|dem|einem|einer|ein|eine)?\s*(.{2,})$/i);
    if (m) out.push(normalize(type, m[1]));
  }
  if (type === 'number') {
    // "042" und "42", aber auch "1.250 €" ist nur die Zahl
    const n = out[0].replace(/^0+(?=\d)/, '');
    out.push(n);
  }
  return [...new Set(out)].filter(Boolean);
}

// ---------- Schlüssel

const hex = (b: Uint8Array) => bytesToHex(b);
const unhex = (h: string) => Uint8Array.from(h.match(/../g)!.map((x) => parseInt(x, 16)));
const firstKey = (id: string, version: number) => sha256(utf8ToBytes(`2512hunt|${id}|${version}`));
const answerKey = (key: Uint8Array, answer: string) => sha256(utf8ToBytes(`${hex(key)}|${answer}`));
const seal = (key: Uint8Array, value: unknown) => toB64(encrypt(key, utf8ToBytes(JSON.stringify(value))));
function open<T>(key: Uint8Array, box: string): T | null {
  try {
    return JSON.parse(bytesToUtf8(decrypt(key, fromB64(box)))) as T;
  } catch {
    return null;
  }
}

// ---------- Entwurf (nur auf diesem Handy)

/** Station im Entwurf: kann sich merken, dass der Ort noch vor Ort übernommen werden muss */
export type DraftStation = HuntStation & {
  needsPlace?: { radius: number; label?: string };
  /** Name für die Aufzeichnung unterwegs, z. B. „Unser Treffpunkt“ */
  name?: string;
};

export interface HuntDraft {
  id: string;
  title: string;
  intro: string;
  to: Person;
  from: Person;
  startsAt: number;
  stations: DraftStation[];
  final: HuntFinal & { needsPlace?: { radius: number; label?: string } };
  /** version of the last publish */
  published?: number;
  updatedAt: number;
}

const DRAFT_KEY = 'app2512-hunt-draft';
const draftFile = () => new File(Paths.document, 'hunt-draft.json');
const oldDraftFile = () => new File(Paths.document, 'hunt-draft.prev.json');

export function loadDraft(): HuntDraft | null {
  try {
    if (WEB) {
      const t = (globalThis as any).localStorage?.getItem(DRAFT_KEY);
      return t ? (JSON.parse(t) as HuntDraft) : null;
    }
    const f = draftFile();
    return f.exists ? (JSON.parse(f.textSync()) as HuntDraft) : null;
  } catch {
    return null;
  }
}

export function saveDraft(d: HuntDraft | null) {
  const text = d ? JSON.stringify({ ...d, updatedAt: Date.now() }) : '';
  if (WEB) {
    if (d) (globalThis as any).localStorage?.setItem(DRAFT_KEY, text);
    else (globalThis as any).localStorage?.removeItem(DRAFT_KEY);
    return;
  }
  const f = draftFile();
  if (d) f.writeSync(text);
  else if (f.exists) {
    keepOldDraft();
    f.delete();
  }
}

/** legt den Entwurf zur Seite, bevor er ersetzt oder gelöscht wird – so geht nichts endgültig verloren */
export function keepOldDraft() {
  if (WEB) return;
  try {
    const f = draftFile();
    if (f.exists) oldDraftFile().writeSync(f.textSync());
  } catch {
    // dann eben ohne Sicherung
  }
}
export function loadOldDraft(): HuntDraft | null {
  try {
    return !WEB && oldDraftFile().exists ? (JSON.parse(oldDraftFile().textSync()) as HuntDraft) : null;
  } catch {
    return null;
  }
}

/** zufälliger, gut lesbarer Code für einen ausgedruckten QR-Code oder Zettel */
export function newSecret(): string {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(randomBytes(10), (b) => abc[b % abc.length]).join('');
}

export function newStation(answer: HuntAnswer = 'text'): HuntStation {
  return { prompt: '', answer, answers: answer === 'qr' ? [newSecret()] : [], hints: ['', '', ''] };
}

export function newDraft(from: Person, to: Person): HuntDraft {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(18, 0, 0, 0);
  return { id: uid('h_'), title: 'Die große Schatzsuche', intro: '', from, to, startsAt: start.getTime(), stations: [newStation('text')], final: { text: '' }, updatedAt: Date.now() };
}

/** was am Entwurf noch fehlt, bevor er veröffentlicht werden kann */
export function draftProblems(d: HuntDraft): string[] {
  const out: string[] = [];
  if (!d.stations.length) out.push('Mindestens eine Station anlegen.');
  d.stations.forEach((s, i) => {
    const n = `Station ${i + 1}`;
    if (!s.prompt.trim() && !s.photo && !s.voice) out.push(`${n}: Aufgabe fehlt.`);
    if (s.answer !== 'none' && !s.answers.some((a) => normalize(s.answer, a))) out.push(`${n}: Lösung fehlt.`);
    if (s.needsPlace && !s.nav) out.push(`${n}: Ort noch vor Ort übernehmen${s.needsPlace.label ? ` („${s.needsPlace.label}“)` : ''}.`);
    if (/\[[^\]]+\]/.test([s.prompt, ...s.hints, s.found ?? ''].join(' '))) out.push(`${n}: Platzhalter in [eckigen Klammern] noch ersetzen.`);
  });
  if (!d.final.text.trim() && !d.final.photo) out.push('Das Finale braucht einen Text oder ein Foto.');
  return out;
}

/** verschließt den Entwurf: jede Station mit dem Schlüssel aus der Lösung davor */
export function sealDraft(d: HuntDraft, version = Date.now()): Hunt {
  const keys: Uint8Array[] = [firstKey(d.id, version)];
  for (let i = 0; i < d.stations.length; i++) keys.push(randomBytes(32));
  // Entwurfs-Notizen nicht mitverschlüsseln
  const clean = ({ needsPlace: _n, name: _name, ...s }: DraftStation) => s;
  const boxes: string[] = d.stations.map((s, i) => seal(keys[i], clean(s)));
  const { needsPlace: _f, ...final } = d.final;
  boxes.push(seal(keys[d.stations.length], final));
  const wraps = d.stations.map((s, i) => {
    const accepted = s.answer === 'none' ? [''] : [...new Set(s.answers.flatMap((a) => (s.answer === 'number' ? variants(s.answer, a) : [normalize(s.answer, a)])).filter(Boolean))];
    return accepted.map((a) => toB64(encrypt(answerKey(keys[i], a), keys[i + 1])));
  });
  const media: Hunt['media'] = [];
  for (const s of [...d.stations, d.final]) {
    if (s.photo) media.push({ folder: 'photos', name: s.photo });
    if (s.voice) media.push({ folder: 'audio', name: s.voice });
  }
  for (const s of d.stations) {
    if (s.foundPhoto) media.push({ folder: 'photos', name: s.foundPhoto });
    for (const h of s.hintPhotos ?? []) if (h) media.push({ folder: 'photos', name: h });
  }
  return { id: d.id, version, title: d.title.trim() || 'Schatzsuche', intro: d.intro.trim() || undefined, from: d.from, to: d.to, startsAt: d.startsAt, count: d.stations.length, boxes, wraps, media, createdAt: version, updatedAt: version };
}

// ---------- Vorlagen (als Text einfügen)

interface TemplateStation {
  name?: string;
  prompt?: string;
  answer?: HuntAnswer;
  answers?: string[];
  hints?: string[];
  found?: string;
  onSite?: boolean;
  /** Ort: mit Koordinaten – oder nur Radius/Beschreibung, dann vor Ort übernehmen */
  place?: { lat?: number; lng?: number; radius?: number; label?: string };
}

/** liest eine Vorlage ("2512-vorlage") – null, wenn der Text keine ist */
export function parseTemplate(text: string, base: HuntDraft): HuntDraft | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  let t: { vorlage?: string; title?: string; intro?: string; stations?: TemplateStation[]; final?: { text?: string; place?: TemplateStation['place'] } };
  try {
    t = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (t.vorlage !== '2512' || !Array.isArray(t.stations) || !t.stations.length) return null;
  const TYPES: HuntAnswer[] = ['text', 'number', 'date', 'qr', 'none'];
  const navOf = (p?: TemplateStation['place']) => (p && typeof p.lat === 'number' && typeof p.lng === 'number' ? { lat: p.lat, lng: p.lng, radius: p.radius ?? 30, label: p.label } : undefined);
  const needOf = (p?: TemplateStation['place']) => (p && !navOf(p) ? { radius: p.radius ?? 30, label: p.label } : undefined);
  // schon gedruckte QR-Codes behalten, wenn die Vorlage nochmal eingefügt wird
  const oldCodes = base.stations.filter((s) => s.answer === 'qr' && s.answers[0]).map((s) => s.answers[0]);
  const stations: DraftStation[] = t.stations.map((s, i) => {
    // Fotos, Sprachnachrichten und vor Ort markierte Standorte aus dem Entwurf bleiben an ihrer Station
    const old = base.stations.find((o) => !!o.name && o.name === s.name) ?? (base.stations[i]?.prompt === s.prompt ? base.stations[i] : undefined);
    const answer = TYPES.includes(s.answer as HuntAnswer) ? (s.answer as HuntAnswer) : 'text';
    const hints = [...(s.hints ?? []).map(String), '', '', ''].slice(0, 3);
    return {
      name: s.name ? String(s.name) : undefined,
      prompt: String(s.prompt ?? ''),
      answer,
      answers: answer === 'qr' ? [oldCodes.shift() ?? newSecret()] : (s.answers ?? []).map(String).filter(Boolean),
      hints,
      found: s.found ? String(s.found) : undefined,
      onSite: s.onSite,
      nav: navOf(s.place) ?? old?.nav,
      needsPlace: old?.nav ? undefined : needOf(s.place),
      photo: old?.photo,
      voice: old?.voice,
      voiceSec: old?.voiceSec,
      foundPhoto: old?.foundPhoto,
      hintPhotos: old?.hintPhotos,
      opensAt: old?.opensAt,
    };
  });
  return {
    ...base,
    title: t.title ? String(t.title) : base.title,
    intro: t.intro ? String(t.intro) : base.intro,
    stations,
    final: { ...base.final, text: String(t.final?.text ?? ''), nav: navOf(t.final?.place) ?? base.final.nav, needsPlace: base.final.nav ? undefined : needOf(t.final?.place) },
    updatedAt: Date.now(),
  };
}

// ---------- Spielen

/**
 * draußen mit Zetteln gespielt: die Schatzsuche als schon gelöst in die App legen,
 * damit man alle Rätsel und das Finale dort nochmal nachlesen kann
 */
export function solvedHunt(d: HuntDraft, startedAt: number, solvedAt: number[], finishedAt: number): Hunt | null {
  if (!d.stations.length || d.stations.some((s) => s.answer !== 'none' && !s.answers.some((a) => normalize(s.answer, a)))) return null;
  const h = sealDraft({ ...d, startsAt: Math.min(d.startsAt, startedAt) });
  let p = startProgress(h);
  for (const s of d.stations) {
    const next = tryAnswer(h, p, s.answer, s.answers.find((a) => normalize(s.answer, a)) ?? '');
    if (!next) return null;
    p = next;
  }
  return { ...h, progress: { ...p, startedAt, solvedAt: d.stations.map((_, i) => solvedAt[i] ?? finishedAt), finishedAt, ack: p.step } };
}

/** Ausgangszustand – noch nicht begonnen */
export function startProgress(h: Hunt): HuntProgress {
  return { version: h.version, step: 0, key: hex(firstKey(h.id, h.version)), solvedAt: [], hints: 0 };
}

/** "Schatzsuche beginnen" */
export const beginHunt = (p: HuntProgress): HuntProgress => ({ ...p, startedAt: p.startedAt ?? Date.now(), pausedAt: undefined, at: Date.now() });

export function pauseHunt(p: HuntProgress): HuntProgress {
  return p.pausedAt || p.finishedAt ? p : { ...p, pausedAt: Date.now(), at: Date.now() };
}

export function resumeHunt(p: HuntProgress): HuntProgress {
  if (!p.pausedAt) return p;
  return { ...p, pausedMs: (p.pausedMs ?? 0) + (Date.now() - p.pausedAt), pausedAt: undefined, at: Date.now() };
}

/** reine Suchzeit in Minuten (ohne Pausen) */
export function huntMinutes(p: HuntProgress): number | null {
  if (!p.startedAt || !p.finishedAt) return null;
  return Math.max(1, Math.round((p.finishedAt - p.startedAt - (p.pausedMs ?? 0)) / 60000));
}

export type HuntState = 'neu' | 'laeuft' | 'pause' | 'fertig';
export function huntState(p: HuntProgress): HuntState {
  if (p.finishedAt) return 'fertig';
  if (!p.startedAt) return 'neu';
  return p.pausedAt ? 'pause' : 'laeuft';
}

/** aktueller Stand – passt er nicht zur Version, geht es von vorne los */
export function progressOf(h: Hunt): HuntProgress {
  return h.progress && h.progress.version === h.version ? h.progress : startProgress(h);
}

export function readStation(h: Hunt, p: HuntProgress): HuntStation | null {
  return p.step < h.count ? open<HuntStation>(unhex(p.key), h.boxes[p.step]) : null;
}

export function readFinal(h: Hunt, p: HuntProgress): HuntFinal | null {
  return p.step >= h.count ? open<HuntFinal>(unhex(p.key), h.boxes[h.count]) : null;
}

/** prüft eine Antwort – richtig: der neue Stand, falsch: null */
export function tryAnswer(h: Hunt, p: HuntProgress, type: HuntAnswer, input: string): HuntProgress | null {
  const key = unhex(p.key);
  for (const answer of type === 'none' ? [''] : variants(type, input)) {
    const k = answerKey(key, answer);
    for (const w of h.wraps[p.step] ?? []) {
      let next: Uint8Array;
      try {
        next = decrypt(k, fromB64(w));
      } catch {
        continue; // nächste Variante
      }
      const step = p.step + 1;
      const now = Date.now();
      const past = Array.from({ length: step }, (_, i) => (i === p.step ? p.key : (p.past?.[i] ?? null)));
      return { ...p, step, at: now, key: hex(next), shown: 0, solvedAt: [...p.solvedAt, now], finishedAt: step >= h.count ? now : undefined, past, ack: p.step };
    }
  }
  return null;
}

/** eine schon gelöste Station nochmal lesen (null, wenn ihr Schlüssel nicht gemerkt wurde) */
export function readPast(h: Hunt, p: HuntProgress, i: number): HuntStation | null {
  const key = p.past?.[i];
  return key && i < p.step ? open<HuntStation>(unhex(key), h.boxes[i]) : null;
}

/** gerade gelöst, aber der Text danach wurde noch nicht weggetippt – auch nach einem Neustart der App */
export function pendingSolved(h: Hunt, p: HuntProgress): HuntStation | null {
  return p.ack != null && p.ack < p.step ? readPast(h, p, p.step - 1) : null;
}

/** "Zur nächsten Station" */
export const ackSolved = (p: HuntProgress): HuntProgress => ({ ...p, ack: p.step, at: Date.now() });

// ---------- Navigation

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Richtung von a nach b in Grad (0 = Norden) */
export function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (x: number) => (x * Math.PI) / 180;
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** "heiß / warm / kalt" */
export function warmth(m: number, radius: number): { label: string; color: string } {
  if (m <= radius) return { label: 'Du bist da! 🎯', color: '#d9534f' };
  if (m < 60) return { label: 'Ganz heiß 🔥', color: '#e2643e' };
  if (m < 200) return { label: 'Heiß', color: '#e88a3c' };
  if (m < 600) return { label: 'Warm', color: '#d9a441' };
  if (m < 2000) return { label: 'Lauwarm', color: '#8fa86b' };
  return { label: 'Kalt 🧊', color: '#5b8fbf' };
}

export function formatDistance(m: number): string {
  return m < 999.5 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`;
}

/** eingefügte Koordinaten verstehen: "52.52, 13.40" oder ein Google-Maps-Link */
export function parseCoords(text: string): { lat: number; lng: number } | null {
  const m = text.match(/(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)/) ?? text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export const qrPayload = (secret: string) => `2512hunt:${secret}`;
