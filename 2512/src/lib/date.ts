const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MONTHS_SHORT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function monthName(m: number) {
  return MONTHS[m];
}

/** "Samstag, 25. Dezember 2026" */
export function formatLong(key: string): string {
  const d = parseKey(key);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "25. Dez. 2026" */
export function formatShort(key: string): string {
  const d = parseKey(key);
  return `${d.getDate()}. ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Dezember 2026" */
export function formatMonth(key: string): string {
  const d = parseKey(key);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** whole days from a to b (b later = positive) */
export function daysBetween(a: string, b: string): number {
  const ms = parseKey(b).getTime() - parseKey(a).getTime();
  return Math.round(ms / 86_400_000);
}

/** "heute", "gestern", "vor 3 Tagen", "vor 2 Monaten", "vor 1 Jahr" */
export function relative(key: string, today: string = dateKey()): string {
  const days = daysBetween(key, today);
  if (days === 0) return 'heute';
  if (days === 1) return 'gestern';
  if (days < 0) return days === -1 ? 'morgen' : `in ${-days} Tagen`;
  if (days < 30) return `vor ${days} Tagen`;
  const a = parseKey(key);
  const b = parseKey(today);
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) months -= 1;
  if (months < 12) return months <= 1 ? 'vor 1 Monat' : `vor ${months} Monaten`;
  const years = Math.floor(months / 12);
  return years === 1 ? 'vor 1 Jahr' : `vor ${years} Jahren`;
}

/** next date (today or later) with the same day and month as `key` */
export function nextAnniversary(key: string, today: string = dateKey()): { date: string; years: number; inDays: number } {
  const start = parseKey(key);
  const t = parseKey(today);
  let year = t.getFullYear();
  let next = new Date(year, start.getMonth(), start.getDate());
  if (next.getTime() < t.getTime()) {
    year += 1;
    next = new Date(year, start.getMonth(), start.getDate());
  }
  const nextKey = dateKey(next);
  return { date: nextKey, years: year - start.getFullYear(), inDays: daysBetween(today, nextKey) };
}

/** "heute", "morgen", "in 23 Tagen" */
export function countdown(key: string, today: string = dateKey()): string {
  const d = daysBetween(today, key);
  if (d <= 0) return 'Heute!';
  if (d === 1) return 'Morgen!';
  return `in ${d} Tagen`;
}

/** whole years / months / days between two dates (month ends are clamped, e.g. 31 Jan + 1 month = 29 Feb) */
export function durationParts(from: string, to: string = dateKey()): { y: number; m: number; d: number } {
  const a = parseKey(from);
  const b = parseKey(to);
  const addMonths = (n: number) => {
    const y = a.getFullYear() + Math.floor((a.getMonth() + n) / 12);
    const mo = (a.getMonth() + n) % 12;
    const last = new Date(y, mo + 1, 0).getDate();
    return new Date(y, mo, Math.min(a.getDate(), last));
  };
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (months > 0 && addMonths(months).getTime() > b.getTime()) months -= 1;
  months = Math.max(0, months);
  const d = daysBetween(dateKey(addMonths(months)), to);
  return { y: Math.floor(months / 12), m: months % 12, d };
}

/** "Guten Morgen" / "Hallo" / "Guten Abend" / "Gute Nacht" */
export function greetingWord(h: number = new Date().getHours()): string {
  if (h >= 5 && h < 11) return 'Guten Morgen';
  if (h >= 11 && h < 17) return 'Hallo';
  if (h >= 17 && h < 23) return 'Guten Abend';
  return 'Gute Nacht';
}

/** next occurrence of a yearly date (YYYY-MM-DD, year may be 0000); count = how many times (birthday age, n-th anniversary) */
export function nextYearly(key: string, today: string = dateKey()): { date: string; inDays: number; count: number | null } {
  const [y, m, d] = key.split('-').map(Number);
  const t = parseKey(today);
  let year = t.getFullYear();
  let next = new Date(year, m - 1, d);
  if (next.getTime() < t.getTime()) {
    year += 1;
    next = new Date(year, m - 1, d);
  }
  const nk = dateKey(next);
  return { date: nk, inDays: daysBetween(today, nk), count: y > 0 ? year - y : null };
}
