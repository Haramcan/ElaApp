import type { Song } from './types';

export function isSpotifyUrl(text: string): boolean {
  return /^https?:\/\/(open\.)?spotify\.com\//i.test(text.trim()) || /^spotify:/i.test(text.trim());
}

/** turns "spotify:track:ID" into an https link */
function normalizeUrl(text: string): string {
  const t = text.trim();
  const m = t.match(/^spotify:(track|album|playlist|episode):([A-Za-z0-9]+)/i);
  return m ? `https://open.spotify.com/${m[1].toLowerCase()}/${m[2]}` : t.split('?')[0];
}

/** reads title + cover from Spotify (no account needed); falls back to the plain link */
export async function resolveSong(input: string): Promise<Song> {
  const text = input.trim();
  if (!isSpotifyUrl(text)) return { url: '', title: text };
  const url = normalizeUrl(text);
  try {
    const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
    if (!res.ok) throw new Error(String(res.status));
    const j = (await res.json()) as { title?: string; thumbnail_url?: string };
    return { url, title: j.title, thumb: j.thumbnail_url };
  } catch {
    return { url, title: 'Spotify-Song' };
  }
}

/** link to open the song – the saved url or a Spotify search */
export function songLink(song: Song): string {
  if (song.url) return song.url;
  return `https://open.spotify.com/search/${encodeURIComponent([song.title, song.artist].filter(Boolean).join(' '))}`;
}
