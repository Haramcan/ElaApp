/** "Ohne Zahlen"-Modus: traffic-light status instead of calorie numbers */

export type CalorieLevel = 'start' | 'good' | 'target' | 'over' | 'way';

export interface CalorieLight {
  level: CalorieLevel;
  emoji: string;
  label: string;
  hint: string;
  /** colour role from the theme */
  tone: 'primary' | 'success' | 'warning' | 'danger' | 'water';
}

export function calorieLight(eaten: number, goal: number): CalorieLight {
  const r = goal > 0 ? eaten / goal : 0;
  if (r < 0.5) return { level: 'start', emoji: '🌱', label: 'Viel Platz', hint: 'Iss dich ruhig satt – heute ist noch viel drin.', tone: 'water' };
  if (r < 0.9) return { level: 'good', emoji: '🙂', label: 'Auf gutem Weg', hint: 'Eine normale Mahlzeit passt noch gut.', tone: 'primary' };
  if (r <= 1.1) return { level: 'target', emoji: '✅', label: 'Im Zielbereich', hint: 'Perfekt – genau richtig für heute.', tone: 'success' };
  if (r <= 1.25) return { level: 'over', emoji: '🟠', label: 'Etwas drüber', hint: 'Kein Problem – morgen ist ein neuer Tag.', tone: 'warning' };
  return { level: 'way', emoji: '🔴', label: 'Deutlich drüber', hint: 'Bewegung oder ein leichter Tag morgen gleichen das aus.', tone: 'danger' };
}

/** word for a macro progress instead of grams */
export function macroWord(value: number, goal: number): string {
  const r = goal > 0 ? value / goal : 0;
  if (r < 0.5) return 'wenig';
  if (r < 0.9) return 'fast';
  if (r <= 1.15) return 'erreicht ✓';
  return 'viel';
}
