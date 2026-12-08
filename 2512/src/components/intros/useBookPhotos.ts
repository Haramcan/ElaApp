import { useState } from 'react';

import { dateKey, parseKey } from '../../lib/date';
import { useStore } from '../../lib/store';
import { isVideo, type AppData, type Memory } from '../../lib/types';

export interface BookSlot {
  photo?: string;
  caption?: string;
}

export interface BookPhotos {
  gate?: string;
  /** six slots: 0–2 first page, 3–5 second page */
  pages: BookSlot[];
  polaroid: BookSlot & { date?: string };
}

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const dateLine = (key: string) => {
  const d = parseKey(key);
  return `${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

function coverOf(m: Memory): string | undefined {
  const c = m.photos[m.cover];
  return c && !isVideo(c) ? c : m.photos.find((p) => !isVideo(p));
}

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** decides which photos go into the album: the chosen ones, empty slots filled with your memories */
export function resolveBookPhotos(data: AppData, random = false): BookPhotos {
  const b = data.settings.introBook ?? {};
  const today = dateKey();
  const past = data.memories.filter((m) => m.date <= today && coverOf(m));
  // favourites first, then everything else – newest first; shuffled when wanted
  const ordered = random
    ? [...shuffled(past.filter((m) => m.favorite)), ...shuffled(past.filter((m) => !m.favorite))]
    : [...past].sort((x, y) => Number(y.favorite) - Number(x.favorite) || (x.date < y.date ? 1 : -1));

  // the polaroid: the chosen photo, else your very first memory (or a random favourite)
  let polaroid: BookPhotos['polaroid'];
  let used: Memory | undefined;
  if (b.polaroid) {
    polaroid = { photo: b.polaroid, caption: b.caption };
  } else {
    used = random ? ordered[0] : [...past].sort((x, y) => (x.date < y.date ? -1 : 1))[0];
    polaroid = { photo: used && coverOf(used), caption: b.caption ?? (used ? used.title : undefined) };
    if (used) polaroid.date = dateLine(used.date);
  }
  if (!polaroid.date && data.settings.togetherSince) polaroid.date = dateLine(data.settings.togetherSince);
  if (!polaroid.caption) polaroid.caption = 'unser Anfang';

  // covers first, then the other photos of the same memories, so a small album still fills up
  const rest = ordered.filter((m) => m !== used);
  const pool: BookSlot[] = [
    ...rest.map((m) => ({ photo: coverOf(m), caption: m.title })),
    ...rest.flatMap((m) => m.photos.filter((p) => !isVideo(p) && p !== coverOf(m)).map((p) => ({ photo: p, caption: m.title }))),
  ];
  if (used) pool.push(...used.photos.filter((p) => !isVideo(p) && p !== polaroid.photo).map((p) => ({ photo: p, caption: used.title })));
  const pages: BookSlot[] = [];
  for (let i = 0; i < 6; i++) {
    const chosen = b.pages?.[i];
    pages.push(chosen ? { photo: chosen } : (pool.shift() ?? {}));
  }
  return { gate: b.gate, pages, polaroid };
}

/** decided once per app start */
export function useBookPhotos(): BookPhotos {
  const { data } = useStore();
  const [photos] = useState(() => resolveBookPhotos(data, !!data.settings.introBook?.shuffle));
  return photos;
}
