import { countdown, dateKey, formatShort, nextYearly } from './date';
import type { SpecialDay } from './types';

export function dayLabel(d: Pick<SpecialDay, 'kind' | 'title' | 'date'>, count: number | null): string {
  if (count && count > 0) {
    if (d.kind === 'geburtstag') return `${count}. Geburtstag`;
    if (d.kind === 'jahrestag') return `${count}. Jahrestag`;
  }
  return d.kind === 'geburtstag' ? 'Geburtstag' : d.kind === 'jahrestag' ? 'Jahrestag' : '';
}

export function upcomingDays(days: SpecialDay[], together: string | undefined, within: number, today = dateKey()) {
  const all = [...days, ...(together ? [{ id: 'together', title: 'Euer Jahrestag', date: together, kind: 'jahrestag' as const, createdAt: 0 }] : [])];
  return all
    .map((d) => ({ d, n: nextYearly(d.date, today) }))
    .filter(({ n }) => n.inDays <= within)
    .sort((a, b) => a.n.inDays - b.n.inDays)
    .map(({ d, n }) => ({ ...d, inDays: n.inDays, label: dayLabel(d, n.count), when: n.inDays === 0 ? 'heute' : countdown(n.date), dateText: formatShort(n.date) }));
}
