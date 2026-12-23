import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type { DraftStation, HuntDraft } from './hunt';
import { addFix, metres, placeStops, pointAt, simplify, walkedAt, type Fix, type RoutePoint } from './route';
import { deletePhoto, uid, WEB } from './storage';
import type { HuntNav, Route, RouteStop } from './types';

/**
 * Schatzsuche mitschneiden: Weg, Zeiten und gefundene Stationen – nur auf diesem Handy,
 * bis daraus eine Erinnerung wird. Der laufende Stand liegt in einer eigenen Datei und
 * übersteht deshalb auch einen Neustart der App.
 */

/** Spickzettel für unterwegs */
export interface RunStep {
  name: string;
  task?: string;
  solution?: string;
  hints: string[];
  found?: string;
  nav?: HuntNav;
}

export interface HuntRun {
  id: string;
  title: string;
  /** Entwurf, aus dem die Stationen kommen (fehlt: frei mitgeschnitten) */
  draftId?: string;
  startedAt: number;
  /** ms – gesetzt, sobald die Aufzeichnung steht */
  endedAt?: number;
  steps: RunStep[];
  stops: RouteStop[];
  points: RoutePoint[];
  distance: number;
  /** letzter GPS-Punkt, auch wenn er nicht zum Weg gehört */
  here?: Fix;
  photos: string[];
}

export type TrackMode = 'aus' | 'tasche' | 'offen';

const TASK = 'app2512-weg';
const KEY = 'app2512-hunt-run';
/** vergessen auszuschalten? Nach 8 Stunden ist Schluss, sonst ist der Akku leer */
const MAX_MS = 8 * 3600000;

const file = (bak = false) => new File(Paths.document, bak ? 'hunt-run.bak.json' : 'hunt-run.json');

function parse(text: string | null | undefined): HuntRun | null {
  try {
    const r = text ? (JSON.parse(text) as HuntRun) : null;
    return r && typeof r.startedAt === 'number' && Array.isArray(r.points) && Array.isArray(r.stops) && Array.isArray(r.steps) ? { ...r, photos: r.photos ?? [] } : null;
  } catch {
    return null;
  }
}

function read(): HuntRun | null {
  if (WEB) return parse((globalThis as any).localStorage?.getItem(KEY));
  for (const bak of [false, true]) {
    try {
      const f = file(bak);
      const r = f.exists ? parse(f.textSync()) : null;
      if (r) return r;
    } catch {
      // Datei kaputt – die Sicherung versuchen
    }
  }
  return null;
}

function write(r: HuntRun | null, backup: boolean) {
  try {
    if (WEB) {
      if (r) (globalThis as any).localStorage?.setItem(KEY, JSON.stringify(r));
      else (globalThis as any).localStorage?.removeItem(KEY);
      return;
    }
    if (!r) {
      for (const bak of [false, true]) if (file(bak).exists) file(bak).delete();
      return;
    }
    const text = JSON.stringify(r);
    if (backup) file(true).writeSync(text);
    file().writeSync(text);
  } catch {
    // im Speicher geht es weiter, der nächste Punkt sichert erneut
  }
}

let run: HuntRun | null | undefined;
let mode: TrackMode = 'aus';
let snapshot: { run: HuntRun | null; mode: TrackMode } | null = null;
const listeners = new Set<() => void>();

export function getRun(): HuntRun | null {
  if (run === undefined) run = read();
  return run;
}
function emit() {
  snapshot = null;
  listeners.forEach((l) => l());
}
function commit(next: HuntRun | null, backup = true) {
  run = next;
  write(next, backup);
  emit();
}
function setMode(m: TrackMode) {
  if (m === mode) return;
  mode = m;
  emit();
}

const getSnapshot = () => (snapshot ??= { run: getRun(), mode });
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useRun = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

// ---------- Standort

function onLocations(list: Location.LocationObject[]) {
  const r = getRun();
  if (!r || r.endedAt) return void stopTracking();
  let next = r;
  for (const l of [...list].sort((a, b) => a.timestamp - b.timestamp)) {
    const f: Fix = { lat: l.coords.latitude, lng: l.coords.longitude, acc: l.coords.accuracy ?? 30, at: l.timestamp };
    // beim Einschalten liefert das Handy gern erst einen alten Punkt
    if (f.at < r.startedAt - 5000 || (next.here && f.at < next.here.at)) continue;
    const added = addFix(next.points, r.startedAt, f);
    next = { ...next, here: f, ...(added ? { points: added.points, distance: next.distance + added.add } : {}) };
  }
  if (next !== r) commit(next, false);
  if (Date.now() - r.startedAt > MAX_MS) endRun();
}

type TaskManager = typeof import('expo-task-manager');
// fehlt in älteren installierten Versionen – dann wird nur bei offener App aufgezeichnet
// eslint-disable-next-line @typescript-eslint/no-require-imports
const tasks: TaskManager | null = !WEB && requireOptionalNativeModule('ExpoTaskManager') ? (require('expo-task-manager') as TaskManager) : null;
tasks?.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data }) => {
  if (data?.locations?.length) onLocations(data.locations);
});

/** kann diese installierte Version auch in der Tasche aufzeichnen? */
export const pocketReady = Platform.OS === 'ios' && !!tasks;

let watch: Location.LocationSubscription | null = null;
let starting: Promise<void> | null = null;

/** GPS einschalten (oder nach einem App-Neustart wieder aufnehmen) – die Freigabe muss schon da sein */
export function startTracking(): Promise<void> {
  return (starting ??= begin().finally(() => {
    starting = null;
  }));
}

async function begin() {
  if (Platform.OS === 'ios' && tasks) {
    try {
      if (!(await Location.hasStartedLocationUpdatesAsync(TASK)) || mode !== 'tasche') {
        await Location.startLocationUpdatesAsync(TASK, {
          accuracy: Location.Accuracy.Highest,
          distanceInterval: 5,
          activityType: Location.ActivityType.Fitness,
          pausesUpdatesAutomatically: false,
          showsBackgroundLocationIndicator: true,
        });
      }
      setMode('tasche');
      return finishIfOver();
    } catch {
      // Version ohne Hintergrund-Standort: weiter unten bei offener App
    }
  }
  if (!watch) {
    try {
      watch = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Highest, distanceInterval: 5, timeInterval: 3000 }, (l) => onLocations([l]));
    } catch {
      return setMode('aus');
    }
  }
  setMode('offen');
  finishIfOver();
}

/** während des Einschaltens schon wieder beendet? */
function finishIfOver() {
  const r = getRun();
  if (!r || r.endedAt) stopTracking();
}

export function stopTracking() {
  watch?.remove();
  watch = null;
  setMode('aus');
  if (Platform.OS === 'ios' && tasks) {
    void Location.hasStartedLocationUpdatesAsync(TASK)
      .then((on) => {
        const r = getRun();
        return on && (!r || r.endedAt) ? Location.stopLocationUpdatesAsync(TASK) : undefined;
      })
      .catch(() => {});
  }
}

/** beim App-Start: läuft noch eine Suche, geht es weiter – sonst sicher aus */
export async function resumeTracking() {
  const r = getRun();
  if (!r || r.endedAt) return stopTracking();
  if (Date.now() - r.startedAt > MAX_MS) return endRun();
  try {
    if ((await Location.getForegroundPermissionsAsync()).granted) await startTracking();
  } catch {
    // ohne Freigabe laufen die Zeiten trotzdem weiter
  }
}

// ---------- Ablauf

const text = (s: string | undefined) => s?.trim() || undefined;

function stepOf(s: DraftStation, i: number): RunStep {
  return {
    name: text(s.name) ?? text(s.nav?.label ?? s.needsPlace?.label) ?? `Station ${i + 1}`,
    task: text(s.prompt),
    solution: s.answer === 'qr' ? 'QR-Code scannen' : text(s.answers[0]),
    hints: s.hints.map((h) => h.trim()).filter(Boolean),
    found: text(s.found),
    nav: s.nav,
  };
}

/** leerer Entwurf zählt nicht – dann wird frei mitgeschnitten */
export const usableDraft = (d: HuntDraft | null): d is HuntDraft => !!d && d.stations.some((s) => s.prompt.trim() || s.photo || s.voice);

export function startRun(d: HuntDraft | null) {
  const from = usableDraft(d) ? d : null;
  const steps = from ? [...from.stations.map(stepOf), { name: text(from.final.nav?.label ?? from.final.needsPlace?.label) ?? 'Der Schatz', hints: [], found: text(from.final.text), nav: from.final.nav }] : [];
  commit({ id: uid('r_'), title: from?.title.trim() || 'Unsere Schatzsuche', draftId: from?.id, startedAt: Date.now(), steps, stops: [], points: [], distance: 0, photos: [] });
  void startTracking();
}

const sinceStart = (r: HuntRun, at = Date.now()) => Math.max(0, Math.round((at - r.startedAt) / 1000));

/** "Station gefunden" – mit final: der Schatz, die Aufzeichnung steht */
export function foundStop(final = false) {
  const r = getRun();
  if (!r || r.endedAt) return;
  const i = r.stops.length;
  const last = final || (r.steps.length > 0 && i === r.steps.length - 1);
  const t = sinceStart(r);
  const at = r.here && r.here.acc <= 60 ? { lat: r.here.lat, lng: r.here.lng } : pointAt(r.points, t);
  const name = last ? (r.steps[r.steps.length - 1]?.name ?? 'Der Schatz') : (r.steps[i]?.name ?? `Station ${i + 1}`);
  const stop: RouteStop = { name, t, d: Math.round(r.distance), ...(at ? { lat: at.lat, lng: at.lng } : {}), ...(last ? { final: true } : {}) };
  commit({ ...r, stops: [...r.stops, stop], endedAt: last ? Date.now() : undefined });
  if (last) stopTracking();
}

/** letzte Station zurücknehmen – war es der Schatz, läuft die Aufzeichnung weiter */
export function undoStop() {
  const r = getRun();
  if (!r) return;
  const wasFinal = r.stops[r.stops.length - 1]?.final;
  if (r.endedAt && !wasFinal) commit({ ...r, endedAt: undefined });
  else commit({ ...r, stops: r.stops.slice(0, -1), endedAt: undefined });
  if (r.endedAt) void startTracking();
}

/** zu spät getippt: die letzte Station um einige Minuten vorziehen */
export function shiftStop(minutes: number) {
  const r = getRun();
  const s = r?.stops[r.stops.length - 1];
  if (!r || !s) return;
  const before = r.stops[r.stops.length - 2]?.t ?? 0;
  const t = Math.max(before, s.t - minutes * 60);
  const at = pointAt(r.points, t);
  const moved: RouteStop = { ...s, t, d: Math.round(Math.min(s.d, walkedAt(r.points, t))), ...(at ? { lat: at.lat, lng: at.lng } : {}) };
  commit({ ...r, stops: [...r.stops.slice(0, -1), moved], endedAt: s.final ? r.startedAt + t * 1000 : r.endedAt });
}

/** aufhören, ohne dass der Schatz schon gefunden ist */
export function endRun() {
  const r = getRun();
  if (r && !r.endedAt) commit({ ...r, endedAt: Math.min(Date.now(), r.startedAt + MAX_MS) });
  stopTracking();
}

/** Foto zum letzten Fund (oder zum Start) */
export function addRunPhoto(name: string) {
  const r = getRun();
  if (!r) return;
  const i = r.stops.length - 1;
  const stops = i >= 0 && !r.stops[i].photo ? r.stops.map((s, n) => (n === i ? { ...s, photo: name } : s)) : r.stops;
  commit({ ...r, photos: [...r.photos, name], stops });
}

export const renameRun = (title: string) => {
  const r = getRun();
  if (r) commit({ ...r, title });
};

/** weg damit – beim Speichern als Erinnerung bleiben die Fotos natürlich da */
export function clearRun(keepPhotos: boolean) {
  const r = getRun();
  if (r && !keepPhotos) r.photos.forEach(deletePhoto);
  commit(null);
  stopTracking();
}

/** der Weg für die Erinnerung – endet beim Schatz */
export function routeOf(r: HuntRun): Route {
  const duration = sinceStart(r, r.endedAt);
  const points = r.points.filter((p) => p[2] <= duration);
  const lastStop = r.stops[r.stops.length - 1];
  const distance = lastStop?.final ? lastStop.d : r.distance;
  return { startedAt: r.startedAt, duration, distance: Math.round(distance), points: simplify(points), stops: placeStops(points, r.stops) };
}

/** Meter bis zum nächsten Versteck, falls dafür ein Ort eingetragen ist */
export function toNext(r: HuntRun): number | null {
  const nav = r.steps[r.stops.length]?.nav;
  return nav && r.here ? metres(r.here.lat, r.here.lng, nav.lat, nav.lng) : null;
}
