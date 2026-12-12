import { countdown, dateKey, formatLong, formatShort, parseKey } from './date';
import type { Capsule } from './types';

/** the exact moment a capsule opens (date + optional time, else midnight) */
export function capsuleOpensAt(c: Pick<Capsule, 'openAt' | 'openTime'>): Date {
  const d = parseKey(c.openAt);
  if (c.openTime) {
    const [h, m] = c.openTime.split(':').map(Number);
    d.setHours(h || 0, m || 0, 0, 0);
  }
  return d;
}

export const isCapsuleLocked = (c: Pick<Capsule, 'openAt' | 'openTime'>, now: Date = new Date()) => capsuleOpensAt(c).getTime() > now.getTime();

/** "in 6 Tagen", "Morgen um 18:30", "in 2 Std. 15 Min." */
export function capsuleCountdown(c: Pick<Capsule, 'openAt' | 'openTime'>, now: Date = new Date()): string {
  const ms = capsuleOpensAt(c).getTime() - now.getTime();
  if (ms <= 0) return 'Jetzt!';
  if (c.openAt === dateKey(now)) {
    const min = Math.ceil(ms / 60000);
    if (min < 60) return `in ${min} Min.`;
    const h = Math.floor(min / 60);
    return `in ${h} Std.${min % 60 ? ` ${min % 60} Min.` : ''}`;
  }
  const base = countdown(c.openAt, dateKey(now));
  return c.openTime && base === 'Morgen!' ? `Morgen um ${c.openTime}` : base;
}

export const capsuleWhenLong = (c: Pick<Capsule, 'openAt' | 'openTime'>) => `${formatLong(c.openAt)}${c.openTime ? ` um ${c.openTime} Uhr` : ''}`;
export const capsuleWhenShort = (c: Pick<Capsule, 'openAt' | 'openTime'>) => `${formatShort(c.openAt)}${c.openTime ? `, ${c.openTime}` : ''}`;
