import type { Route, RouteStop } from './types';

/** Rechnen rund um einen aufgezeichneten Weg – ohne Handy-Funktionen, damit es sich testen lässt */

export type LatLng = { lat: number; lng: number };
/** [lat, lng, Sekunden seit dem Start] */
export type RoutePoint = [number, number, number];

export interface Fix extends LatLng {
  acc: number;
  /** ms */
  at: number;
}

const rad = (x: number) => (x * Math.PI) / 180;
export function metres(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const s = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(s)));
}

const r5 = (x: number) => Math.round(x * 1e5) / 1e5;

/**
 * Nimmt einen GPS-Punkt in den Weg auf – oder nicht: ungenaue, uralte und unmögliche Punkte
 * sowie das Zittern im Stehen würden sonst Zickzack und falsche Kilometer ergeben.
 */
export function addFix(points: RoutePoint[], startedAt: number, f: Fix): { points: RoutePoint[]; add: number } | null {
  const t = Math.round((f.at - startedAt) / 1000);
  if (![f.lat, f.lng, f.at].every(Number.isFinite) || t < -5) return null;
  const last = points[points.length - 1];
  if (!last) return f.acc <= 60 ? { points: [[r5(f.lat), r5(f.lng), Math.max(0, t)]], add: 0 } : null;
  const dt = t - last[2];
  if (dt <= 0 || f.acc > (dt > 120 ? 60 : 35)) return null;
  const p: RoutePoint = [r5(f.lat), r5(f.lng), t];
  const m = metres(last[0], last[1], p[0], p[1]);
  if (m < Math.max(7, f.acc * 0.6) || m / dt > 45) return null;
  return { points: [...points, p], add: m };
}

/** Weg vereinfachen (Douglas-Peucker): gerade Stücke brauchen keine Zwischenpunkte */
export function simplify(points: RoutePoint[], tolerance = 3): RoutePoint[] {
  if (points.length < 3) return points;
  const k = Math.cos(rad(points[0][0])) * 111320;
  const xy = points.map((p) => [p[1] * k, p[0] * 110540] as const);
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = xy[a];
    const dx = xy[b][0] - ax;
    const dy = xy[b][1] - ay;
    const len2 = dx * dx + dy * dy;
    let far = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const u = len2 ? Math.max(0, Math.min(1, ((xy[i][0] - ax) * dx + (xy[i][1] - ay) * dy) / len2)) : 0;
      const d = Math.hypot(xy[i][0] - ax - u * dx, xy[i][1] - ay - u * dy);
      if (d > far) [far, at] = [d, i];
    }
    if (at > 0 && far > tolerance) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** wo man zu dieser Sekunde ungefähr war */
export function pointAt(points: RoutePoint[], t: number): LatLng | undefined {
  let best = points[0];
  if (!best) return undefined;
  for (const p of points) if (Math.abs(p[2] - t) < Math.abs(best[2] - t)) best = p;
  return { lat: best[0], lng: best[1] };
}

/** Funde ganz ohne Ort (GPS war noch nicht so weit): den nächsten Punkt innerhalb von 3 Minuten nehmen */
export function placeStops(points: RoutePoint[], stops: RouteStop[]): RouteStop[] {
  return stops.map((s) => {
    if (s.lat != null && s.lng != null) return s;
    const near = points.filter((p) => Math.abs(p[2] - s.t) <= 180);
    const at = pointAt(near, s.t);
    return at ? { ...s, lat: at.lat, lng: at.lng } : s;
  });
}

/** Meter, die bis zu dieser Sekunde gelaufen waren */
export function walkedAt(points: RoutePoint[], t: number): number {
  let sum = 0;
  for (let i = 1; i < points.length && points[i][2] <= t; i++) sum += metres(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
  return sum;
}

/** "48 Min", "1 Std 12 Min" */
export function formatSpan(sec: number): string {
  const min = Math.round(sec / 60);
  if (min < 1) return 'unter 1 Min';
  return min < 60 ? `${min} Min` : `${Math.floor(min / 60)} Std${min % 60 ? ` ${min % 60} Min` : ''}`;
}

/** laufende Uhr: "4:07", "1:04:07" */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60) % 60;
  const ss = String(s % 60).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}

export function formatMetres(m: number): string {
  return m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0).replace('.', ',')} km`;
}

/** aus einer Datei oder vom anderen Handy: nur ein vollständiger Weg kommt durch */
export function fixRoute(v: unknown): Route | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const r = v as Partial<Route>;
  const n = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  if (!n(r.startedAt) || !n(r.duration) || !Array.isArray(r.points) || !Array.isArray(r.stops)) return undefined;
  const points = r.points.filter((p): p is RoutePoint => Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(n));
  const stops = r.stops
    .filter((s): s is RouteStop => !!s && typeof s === 'object' && n(s.t))
    .map((s) => ({ name: typeof s.name === 'string' ? s.name : '', t: s.t, d: n(s.d) ? s.d : 0, ...(n(s.lat) && n(s.lng) ? { lat: s.lat, lng: s.lng } : {}), ...(typeof s.photo === 'string' ? { photo: s.photo } : {}), ...(s.final ? { final: true } : {}) }));
  return { startedAt: r.startedAt, duration: r.duration, distance: n(r.distance) ? r.distance : 0, points, stops };
}

// ---------- Zeichnen

export interface Projected {
  height: number;
  line: { x: number; y: number }[];
  stops: { x: number; y: number; /** Punkt auf dem Weg, falls das Schild verschoben wurde */ ax: number; ay: number; i: number }[];
}

/** Weg in eine Fläche einpassen; eng liegende Schilder rücken auseinander */
export function project(route: Pick<Route, 'points' | 'stops'>, width: number, pad = 40, gap = 32): Projected | null {
  const placed = route.stops.map((s, i) => ({ s, i })).filter((x) => x.s.lat != null && x.s.lng != null);
  const all: LatLng[] = [...route.points.map((p) => ({ lat: p[0], lng: p[1] })), ...placed.map(({ s }) => ({ lat: s.lat!, lng: s.lng! }))];
  if (!all.length) return null;
  const k = Math.cos(rad(all[0].lat));
  const X = all.map((p) => p.lng * k * 111320);
  const Y = all.map((p) => -p.lat * 110540);
  const [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
  // mindestens 60 m Ausschnitt, sonst sähe Stehen wie eine Wanderung aus
  const w = Math.max(60, x1 - x0);
  const h = Math.max(60, y1 - y0);
  const inner = width - pad * 2;
  const height = Math.round(Math.max(190, Math.min(width * 1.15, (h / w) * inner + pad * 2)));
  const scale = Math.min(inner / w, (height - pad * 2) / h);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const P = X.map((x, i) => ({ x: width / 2 + (x - cx) * scale, y: height / 2 + (Y[i] - cy) * scale }));
  const line = P.slice(0, route.points.length);
  const stops = placed.map(({ i }, n) => ({ ...P[route.points.length + n], ax: P[route.points.length + n].x, ay: P[route.points.length + n].y, i }));
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (let a = 0; a < stops.length; a++)
      for (let b = a + 1; b < stops.length; b++) {
        const dx = stops[b].x - stops[a].x;
        const dy = stops[b].y - stops[a].y;
        const d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        moved = true;
        const ang = d < 0.5 ? a + b * 2.4 : Math.atan2(dy, dx);
        const push = (gap - d) / 2 + 0.3;
        stops[a].x -= Math.cos(ang) * push;
        stops[a].y -= Math.sin(ang) * push;
        stops[b].x += Math.cos(ang) * push;
        stops[b].y += Math.sin(ang) * push;
      }
    for (const s of stops) {
      s.x = Math.max(24, Math.min(width - 24, s.x));
      s.y = Math.max(24, Math.min(height - 24, s.y));
    }
    if (!moved) break;
  }
  return { height, line, stops };
}
