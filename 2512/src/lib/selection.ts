import { dateKey } from './date';
import { sortMemories } from './store';
import { isVideo, type AppData, type Memory } from './types';

export type Scope = { kind: 'memory'; id: string } | { kind: 'month'; key: string } | { kind: 'year'; year: number } | { kind: 'fav' } | { kind: 'all' };

/** parses route params into a scope */
export function scopeFromParams(p: { id?: string; m?: string; y?: string; fav?: string }): Scope {
  if (p.id) return { kind: 'memory', id: p.id };
  if (p.m) return { kind: 'month', key: p.m };
  if (p.y) return { kind: 'year', year: Number(p.y) };
  if (p.fav) return { kind: 'fav' };
  return { kind: 'all' };
}

/** past memories in a scope, oldest first */
export function memoriesIn(data: AppData, scope: Scope): Memory[] {
  const today = dateKey();
  const past = data.memories.filter((m) => m.date <= today);
  const list =
    scope.kind === 'memory'
      ? past.filter((m) => m.id === scope.id)
      : scope.kind === 'month'
        ? past.filter((m) => m.date.startsWith(scope.key))
        : scope.kind === 'year'
          ? past.filter((m) => m.date.startsWith(String(scope.year)))
          : scope.kind === 'fav'
            ? past.filter((m) => m.favorite)
            : past;
  return sortMemories(list).reverse();
}

/** every photo (no videos) of the memories, with its memory */
export function photosOf(list: Memory[]): { p: string; m: Memory }[] {
  return list.flatMap((m) => m.photos.filter((p) => !isVideo(p)).map((p) => ({ p, m })));
}
