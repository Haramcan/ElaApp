import { addDays, startOfWeek } from './date';
import type { AppState } from './types';

export interface DrinkPreset {
  id: string;
  label: string;
  emoji: string;
  caffeineMg: number;
  alcoholG: number;
  /** builtin food logged in the diary (calories) */
  foodId?: string;
  amount?: number;
}

export const DRINK_PRESETS: DrinkPreset[] = [
  { id: 'espresso', label: 'Espresso', emoji: '☕', caffeineMg: 65, alcoholG: 0 },
  { id: 'coffee', label: 'Kaffee', emoji: '☕', caffeineMg: 95, alcoholG: 0, foodId: 'builtin:kaffee', amount: 200 },
  { id: 'cappuccino', label: 'Cappuccino', emoji: '🥛', caffeineMg: 80, alcoholG: 0, foodId: 'builtin:cappuccino', amount: 200 },
  { id: 'tea', label: 'Schwarzer Tee', emoji: '🍵', caffeineMg: 45, alcoholG: 0 },
  { id: 'energy', label: 'Energy Drink', emoji: '⚡', caffeineMg: 80, alcoholG: 0 },
  { id: 'cola', label: 'Cola 0,33 l', emoji: '🥤', caffeineMg: 35, alcoholG: 0, foodId: 'builtin:cola', amount: 330 },
  { id: 'beer', label: 'Bier 0,5 l', emoji: '🍺', caffeineMg: 0, alcoholG: 20, foodId: 'builtin:bier', amount: 500 },
  { id: 'wine', label: 'Wein 0,2 l', emoji: '🍷', caffeineMg: 0, alcoholG: 18, foodId: 'builtin:wein', amount: 200 },
  { id: 'shot', label: 'Schnaps 2 cl', emoji: '🥃', caffeineMg: 0, alcoholG: 6.5 },
  { id: 'longdrink', label: 'Longdrink', emoji: '🍹', caffeineMg: 0, alcoholG: 13 },
];

/** standard drinks (10 g alcohol) consumed in the week containing `today` */
export function weeklyStandardDrinks(state: AppState, today: string): number {
  const start = startOfWeek(today, state.settings.weekStartsMonday);
  let g = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    if (d > today) break;
    g += state.drinks[d]?.alcoholG ?? 0;
  }
  return Math.round((g / 10) * 10) / 10;
}
