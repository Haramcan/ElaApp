import { addDays } from './date';
import { fromBase64Url, toBase64Url } from './planShare';
import { challengeProgress } from './selectors';
import type { AppState, Duel, DuelMetric } from './types';

export const DUEL_PREFIX = 'FITLIFE-DUEL1:';

export const DUEL_METRICS: Record<DuelMetric, { label: string; unit: string; icon: string }> = {
  pushups: { label: 'Liegestütze', unit: 'Wdh.', icon: 'arm-flex-outline' },
  squats: { label: 'Kniebeugen', unit: 'Wdh.', icon: 'human-handsdown' },
  steps: { label: 'Schritte', unit: 'Schritte', icon: 'shoe-print' },
  workouts: { label: 'Trainingstage', unit: 'Tage', icon: 'dumbbell' },
  water: { label: 'Tage mit Wasserziel', unit: 'Tage', icon: 'water-outline' },
  challenges: { label: 'Tage mit allen Challenges', unit: 'Tage', icon: 'check-circle-outline' },
};

function daysOf(d: Duel, today: string): string[] {
  const out: string[] = [];
  for (let c = d.start; c <= d.end && c <= today; c = addDays(c, 1)) out.push(c);
  return out;
}

/** reps of an exercise (activities + daily challenges) between two dates */
function repsBetween(state: AppState, exerciseId: string, days: Set<string>): number {
  let n = 0;
  for (const w of state.workouts) if (w.exerciseId === exerciseId && days.has(w.date)) n += w.reps ?? 0;
  const ids = new Set(state.challenges.filter((c) => c.exerciseId === exerciseId && c.unit === 'reps').map((c) => c.id));
  for (const [date, log] of Object.entries(state.challengeLog)) {
    if (!days.has(date)) continue;
    for (const [cid, v] of Object.entries(log)) if (ids.has(cid)) n += v;
  }
  return n;
}

export function myDuelScore(state: AppState, d: Duel, today: string): number {
  const days = daysOf(d, today);
  const set = new Set(days);
  switch (d.metric) {
    case 'pushups':
      return repsBetween(state, 'pushups', set);
    case 'squats':
      return repsBetween(state, 'squats', set);
    case 'steps':
      return days.reduce((s, k) => s + (state.steps[k] ?? 0), 0);
    case 'workouts':
      return new Set(state.workouts.filter((w) => set.has(w.date)).map((w) => w.date)).size;
    case 'water':
      return days.filter((k) => (state.water[k] ?? 0) >= state.goals.waterMl).length;
    case 'challenges':
      return days.filter((k) => {
        const p = challengeProgress(state, k);
        return p.total > 0 && p.completed === p.total;
      }).length;
  }
}

interface Payload {
  v: 1;
  id: string;
  m: DuelMetric;
  s: string;
  e: string;
  from: string;
  score: number;
  at: number;
}

export function encodeDuel(d: Duel, score: number): string {
  const p: Payload = { v: 1, id: d.id, m: d.metric, s: d.start, e: d.end, from: d.myName || 'Jemand', score, at: Date.now() };
  return DUEL_PREFIX + toBase64Url(JSON.stringify(p));
}

export function extractDuelCode(text: string): string | null {
  const m = text.match(/FITLIFE-DUEL1:([A-Za-z0-9\-_]+)/);
  return m ? DUEL_PREFIX + m[1] : null;
}

/** Applies a received code: creates the duel (invite) or updates the opponent's score */
export function applyDuelCode(state: AppState, text: string, myName: string): { duel: Duel; isNew: boolean } {
  const code = extractDuelCode(text);
  if (!code) throw new Error('Kein FitLife-Duell-Code gefunden.');
  let p: Payload;
  try {
    p = JSON.parse(fromBase64Url(code.slice(DUEL_PREFIX.length)));
  } catch {
    throw new Error('Der Code ist beschädigt oder unvollständig.');
  }
  if (!p || p.v !== 1 || !p.id || !(p.m in DUEL_METRICS) || !/^\d{4}-\d{2}-\d{2}$/.test(p.s) || !/^\d{4}-\d{2}-\d{2}$/.test(p.e)) {
    throw new Error('Unbekanntes Duell-Format.');
  }
  const existing = state.duels.find((d) => d.id === p.id);
  const score = Math.max(0, Math.round(Number(p.score) || 0));
  const from = String(p.from).slice(0, 30);
  if (existing) {
    if (existing.opponentUpdatedAt && existing.opponentUpdatedAt > p.at) return { duel: existing, isNew: false };
    return { duel: { ...existing, opponentName: from, opponentScore: score, opponentUpdatedAt: p.at }, isNew: false };
  }
  return {
    duel: { id: p.id, metric: p.m, start: p.s, end: p.e, myName, opponentName: from, opponentScore: score, opponentUpdatedAt: p.at, createdAt: Date.now() },
    isNew: true,
  };
}

export function duelMessage(code: string, d: Duel, score: number, invite: boolean): string {
  const m = DUEL_METRICS[d.metric];
  return [
    invite ? `${d.myName || 'Ich'} fordert dich zum FitLife-Duell heraus: Wer hat mehr ${m.label}? (${d.start} bis ${d.end})` : `Mein Duell-Stand: ${score} ${m.unit} ${m.label}`,
    '',
    'In FitLife öffnen: Training → Duelle → „Code einfügen“ (oder Nachricht kopieren, dann App öffnen).',
    '',
    code,
  ].join('\n');
}
