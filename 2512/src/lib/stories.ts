import { dateKey, formatLong, monthName, parseKey } from './date';
import { sortMemories } from './store';
import { isVideo, type AppData, type Memory, type StoryMusic, type StoryText } from './types';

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
  photo: string;
  title: string;
  sub: string;
  texts: StoryText[];
  music?: StoryMusic;
  own: boolean;
}

const pastOf = (data: AppData) => {
  const today = dateKey();
  // ohne Foto gibt es nichts zu zeigen
  return data.memories.filter((m) => m.date <= today && m.photos.some((p) => !isVideo(p)));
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

/** eine Seite pro Foto – bei Monaten & Favoriten höchstens vier je Erinnerung */
export function storySlides(list: Memory[]): StorySlide[] {
  return list.flatMap((m) => {
    const photos = m.photos.filter((p) => !isVideo(p));
    const cover = m.photos[m.cover];
    // eigene Storys genau in der gewählten Reihenfolge, sonst das Titelbild zuerst
    const order = m.story || !photos.includes(cover) ? photos : [cover, ...photos.filter((p) => p !== cover)];
    return (m.story || list.length === 1 ? order : order.slice(0, 4)).map((photo) => ({
      key: `${m.id}-${photo}`,
      memoryId: m.id,
      photo,
      title: m.title || 'Ohne Titel',
      sub: [formatLong(m.date), m.place].filter(Boolean).join(' · '),
      texts: m.storyTexts?.[photo] ?? [],
      music: m.storyMusic,
      own: !!m.story,
    }));
  });
}
