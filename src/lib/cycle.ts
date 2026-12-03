import { addDays, daysBetween } from './date';
import type { AppState } from './types';

export type CyclePhase = 'period' | 'follicular' | 'ovulation' | 'luteal';

export const PHASE_INFO: Record<CyclePhase, { label: string; icon: string; training: string; food: string }> = {
  period: {
    label: 'Periode',
    icon: 'water',
    training: 'Hör auf deinen Körper: lockeres Cardio, Yoga oder leichtes Krafttraining sind ideal.',
    food: 'Eisenreiche Lebensmittel (Linsen, Fleisch, Spinat) und genug trinken helfen.',
  },
  follicular: {
    label: 'Follikelphase',
    icon: 'sprout-outline',
    training: 'Energie steigt – gute Zeit für schwere Einheiten und neue Rekorde.',
    food: 'Der Appetit ist oft geringer – ideal, um dein Kalorienziel gut einzuhalten.',
  },
  ovulation: {
    label: 'Eisprung',
    icon: 'star-four-points-outline',
    training: 'Meist Leistungshoch – intensives Training und HIIT passen gut.',
    food: 'Viel Eiweiß und Gemüse unterstützen die Regeneration.',
  },
  luteal: {
    label: 'Lutealphase',
    icon: 'moon-waning-crescent',
    training: 'Gegen Ende eher moderat trainieren, mehr Pausen sind okay.',
    food: 'Mehr Hunger ist normal (+100–300 kcal Bedarf). Plane eiweißreiche Snacks ein.',
  },
};

/** average cycle length from logged periods (fallback: setting) */
export function averageCycleLength(state: AppState): number {
  const starts = [...state.cycle.periodStarts].sort();
  const gaps: number[] = [];
  for (let i = 1; i < starts.length; i++) {
    const g = daysBetween(starts[i - 1], starts[i]);
    if (g >= 18 && g <= 45) gaps.push(g);
  }
  if (gaps.length === 0) return state.cycle.cycleLength;
  const recent = gaps.slice(-6);
  return Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
}

export interface CycleStatus {
  /** 1-based day of the current cycle */
  day: number;
  phase: CyclePhase;
  length: number;
  nextPeriod: string;
  daysUntilNext: number;
}

export function cycleStatus(state: AppState, today: string): CycleStatus | null {
  const c = state.cycle;
  if (!c.enabled) return null;
  const last = [...c.periodStarts].filter((d) => d <= today).sort().pop();
  if (!last) return null;
  const length = averageCycleLength(state);
  const since = daysBetween(last, today);
  const day = (since % length) + 1;
  const ovulationDay = length - 14;
  const phase: CyclePhase =
    day <= c.periodLength ? 'period' : day < ovulationDay - 1 ? 'follicular' : day <= ovulationDay + 1 ? 'ovulation' : 'luteal';
  const nextPeriod = addDays(last, Math.ceil((since + 1) / length) * length);
  return { day, phase, length, nextPeriod, daysUntilNext: daysBetween(today, nextPeriod) };
}
