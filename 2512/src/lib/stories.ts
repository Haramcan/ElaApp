import { dateKey, formatLong, monthName, parseKey } from './date';
import { kindInfo } from './kinds';
import { sortMemories } from './store';
import { isVideo, type AppData, type Memory, type MemoryKind, type Person } from './types';

/** one story bubble on the home screen */
export interface StoryBubble {
  key: string;
  label: string;
  cover?: string;
  /** changes when new memories join – then it counts as unseen again */
  sig: string;
  params: { s: string };
  /** selbst angelegte Story: die Erinnerung dazu */
  own?: string;
}

export interface StorySlide {
  key: string;
  memoryId: string;
  /** der Anlass bestimmt die Animation */
  kind: MemoryKind;
  photo?: string;
  /** big title page / quiet photo page / handwritten quote page */
  type: 'title' | 'photo' | 'quote';
  kicker?: string;
  title?: string;
  sub?: string;
  quote?: string;
  by?: string;
}

const pastOf = (data: AppData) => {
  const today = dateKey();
  return data.memories.filter((m) => m.date <= today);
};
const coverOf = (m: Memory) => m.photos.find((p) => !isVideo(p)) ?? undefined;

/** "s" route param → the memories of that story, oldest first */
export function storyMemories(data: AppData, s: string): { title: string; list: Memory[] } {
  const past = pastOf(data);
  const today = dateKey();
  let title = 'Story';
  let list: Memory[] = [];
  if (s === 'day') {
    const md = today.slice(5);
    list = past.filter((m) => m.date.slice(5) === md && m.date < today);
    title = 'Heute vor …';
  } else if (s === 'fav') {
    list = past.filter((m) => m.favorite);
    title = 'Eure Favoriten';
  } else if (s.startsWith('m:')) {
    const key = s.slice(2);
    list = past.filter((m) => m.date.startsWith(key));
    title = `${monthName(parseKey(`${key}-01`).getMonth())} ${key.slice(0, 4)}`;
  } else if (s.startsWith('id:')) {
    list = past.filter((m) => m.id === s.slice(3));
    title = list[0]?.title ?? 'Story';
  }
  return { title, list: sortMemories(list).reverse() };
}

/** bubbles for the home screen: own stories, on this day, favourites, the last months */
export function storyBubbles(data: AppData): StoryBubble[] {
  const past = pastOf(data);
  if (!past.length) return [];
  const out: StoryBubble[] = [];
  const sig = (list: Memory[]) => `${list.length}:${list.reduce((n, m) => Math.max(n, m.updatedAt ?? 0), 0)}`;
  const add = (key: string, label: string, list: Memory[]) => {
    if (!list.length) return;
    const sorted = sortMemories(list);
    out.push({ key, label, cover: sorted.map(coverOf).find(Boolean), sig: sig(list), params: { s: key } });
  };
  const own = past.filter((m) => m.story).sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
  for (const m of own) out.push({ key: `id:${m.id}`, label: m.title || 'Story', cover: coverOf(m), sig: '1', params: { s: `id:${m.id}` }, own: m.id });
  const today = dateKey();
  add('day', 'Heute vor …', past.filter((m) => m.date.slice(5) === today.slice(5) && m.date < today));
  const fav = past.filter((m) => m.favorite);
  if (fav.length >= 2) add('fav', 'Favoriten', fav);
  const months = [...new Set(sortMemories(past).map((m) => m.date.slice(0, 7)))].slice(0, 6);
  const thisYear = today.slice(0, 4);
  for (const k of months) {
    const name = monthName(parseKey(`${k}-01`).getMonth());
    // ältere Jahre mit Jahreszahl, damit zweimal "Dezember" nicht verwirrt
    const label = k.startsWith(thisYear) ? name : `${name.slice(0, 3)}. ${k.slice(0, 4)}`;
    add(`m:${k}`, label, past.filter((m) => m.date.startsWith(k)));
  }
  return out;
}

/** slides: per memory a title page, up to 3 more photos (own stories: 11), and a quote page when there are words */
export function storySlides(list: Memory[], names: Record<Person, string>): StorySlide[] {
  const slides: StorySlide[] = [];
  for (const m of list) {
    const photos = m.photos.filter((p) => !isVideo(p));
    const cover = photos[Math.min(m.cover, photos.length - 1)] ?? photos[0];
    const rest = photos.filter((p) => p !== cover).slice(0, m.story ? 11 : 3);
    slides.push({ key: `${m.id}-t`, memoryId: m.id, kind: m.kind, type: 'title', photo: cover, kicker: `${kindInfo(m.kind).label} · ${formatLong(m.date)}`, title: m.title || 'Ohne Titel', sub: m.place });
    rest.forEach((p, i) => slides.push({ key: `${m.id}-p${i}`, memoryId: m.id, kind: m.kind, type: 'photo', photo: p, sub: m.title }));
    const words = [m.perspectives?.a?.text ? { t: m.perspectives.a.text, by: names.a } : null, m.perspectives?.b?.text ? { t: m.perspectives.b.text, by: names.b } : null].filter((x): x is { t: string; by: string } => !!x && !!x.t.trim());
    if (!words.length && m.note?.trim()) words.push({ t: m.note, by: '' });
    for (const [i, w] of words.slice(0, 2).entries()) {
      slides.push({ key: `${m.id}-q${i}`, memoryId: m.id, kind: m.kind, type: 'quote', photo: rest[i] ?? cover, quote: w.t.trim().slice(0, 320), by: w.by, title: m.title });
    }
  }
  return slides;
}
