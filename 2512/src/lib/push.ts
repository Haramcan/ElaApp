import { fetch as expoFetch } from 'expo/fetch';

import { bytesToUtf8, cloudConfig, pushSecret } from './cloud';
import type { AppData, Person, PushSub } from './types';
import { fromB64Url, publicKey, pushRequest } from './webpush';

/** kleine Seite, die auf dem Startbildschirm liegt und die Mitteilungen empfängt */
export const PUSH_PAGE = 'https://schatz-2512-643d5fc6--post.expo.app/';

export function pushKey(): string | null {
  const s = pushSecret();
  return s ? publicKey(s) : null;
}
export function setupUrl(): string | null {
  const k = pushKey();
  return k ? `${PUSH_PAGE}?k=${k}` : null;
}

/** ist dieses Handy (bzw. das andere) angemeldet? */
export function activeSub(data: AppData, who: Person | undefined): PushSub | null {
  const s = who && data.push?.[who];
  return s && !s.gone && s.k === pushKey() ? s : null;
}

const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;

/** Code von der Seite (steckt im Link zurück in die App) */
export function parseSub(code: string, now: number): PushSub | null {
  try {
    const raw = code.trim().replace(/^.*[?&]sub=/, '');
    const o = JSON.parse(bytesToUtf8(fromB64Url(raw)));
    if (typeof o.u !== 'string' || !HOSTS.test(o.u) || typeof o.p !== 'string' || typeof o.s !== 'string' || typeof o.k !== 'string') return null;
    if (fromB64Url(o.p).length !== 65 || fromB64Url(o.s).length !== 16) return null;
    return { url: o.u, p: o.p, s: o.s, k: o.k, at: now };
  } catch {
    return null;
  }
}

/** gone: neu einrichten · later: nochmal versuchen · no: vom Dienst abgelehnt */
export type PushResult = 'ok' | 'gone' | 'later' | 'no';

export async function sendPush(sub: PushSub, title: string, body: string, go: string): Promise<PushResult> {
  const secret = pushSecret();
  if (!secret || !cloudConfig()) return 'later';
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const link = `${PUSH_PAGE}?go=${encodeURIComponent(go)}`;
    // "web_push: 8030" versteht iOS auch ohne Service Worker
    const text = JSON.stringify({ web_push: 8030, notification: { title, body, navigate: link, lang: 'de' } });
    const r = await pushRequest(sub, text, secret, PUSH_PAGE);
    const res = await expoFetch(r.url, { method: 'POST', headers: r.headers, body: r.body as unknown as BodyInit, signal: ctrl.signal });
    if (res.ok) return 'ok';
    // abgemeldet oder Symbol gelöscht: neu einrichten
    if ([400, 404, 410].includes(res.status)) return 'gone';
    return res.status === 429 || res.status >= 500 ? 'later' : 'no';
  } catch {
    return 'later';
  } finally {
    clearTimeout(t);
  }
}
