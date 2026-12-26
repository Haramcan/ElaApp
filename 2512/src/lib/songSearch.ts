import type { StoryMusic } from './types';

interface Hit {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
}
const toMusic = (h: Hit): StoryMusic => ({ title: h.trackName!, artist: h.artistName, cover: h.artworkUrl100?.replace('http:', 'https:'), url: h.previewUrl!.replace('http:', 'https:'), track: h.trackId });

async function ask(path: string, signal?: AbortSignal): Promise<StoryMusic[]> {
  // Apple weist ab und zu eine einzelne Anfrage ab – kurz warten und noch einmal fragen
  let res = await fetch(`https://itunes.apple.com/${path}`, { signal });
  for (const wait of [500, 1000, 2000]) {
    if (res.ok || signal?.aborted) break;
    await new Promise((r) => setTimeout(r, wait));
    if (signal?.aborted) break;
    res = await fetch(`https://itunes.apple.com/${path}`, { signal });
  }
  if (!res.ok) throw new Error(`Musiksuche antwortet nicht (${res.status})`);
  const j = JSON.parse(await res.text()) as { results?: Hit[] };
  return (j.results ?? []).filter((h) => h.trackName && h.previewUrl).map(toMusic);
}

/** Lieder suchen (Apple-Katalog, ohne Konto) – gespielt wird der 30-Sekunden-Ausschnitt */
export const searchSongs = (q: string, signal?: AbortSignal) => ask(`search?term=${encodeURIComponent(q)}&media=music&entity=song&country=DE&limit=25`, signal);

/** aktuelle Adresse des Ausschnitts, falls die gespeicherte nicht mehr geht */
export async function freshPreview(m: StoryMusic): Promise<string | undefined> {
  if (!m.track) return undefined;
  try {
    return (await ask(`lookup?id=${m.track}&country=DE`))[0]?.url;
  } catch {
    return undefined;
  }
}
