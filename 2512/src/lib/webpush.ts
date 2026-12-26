import { gcm } from '@noble/ciphers/aes.js';
import { p256 } from '@noble/curves/nist.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { fromB64, randomBytes, toB64, utf8ToBytes } from './cloud';

/**
 * Web-Push direkt vom Handy aus (RFC 8291 / 8188 / 8292) – ohne eigenen Server.
 * Der Text ist für das andere Handy verschlüsselt, Apple und Google sehen ihn nicht.
 */
export interface PushTarget {
  /** Adresse beim Push-Dienst (Apple / Google) */
  url: string;
  /** öffentlicher Schlüssel des Empfängers */
  p: string;
  /** gemeinsames Geheimnis des Empfängers */
  s: string;
}

export const toB64Url = (b: Uint8Array) => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromB64Url = (s: string) => fromB64(s.replace(/-/g, '+').replace(/_/g, '/'));

const join = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
const pause = () => new Promise((r) => setTimeout(r, 0));

const pubCache = new Map<string, string>();
/** öffentlicher Absender-Schlüssel – daran bindet sich die Anmeldung */
export function publicKey(secret: Uint8Array): string {
  const id = toB64(secret);
  let pub = pubCache.get(id);
  if (!pub) pubCache.set(id, (pub = toB64Url(p256.getPublicKey(secret, false))));
  return pub;
}

export function seal(target: PushTarget, text: string): Uint8Array {
  const theirs = fromB64Url(target.p);
  const secret = p256.utils.randomSecretKey(randomBytes(48));
  const mine = p256.getPublicKey(secret, false);
  const shared = p256.getSharedSecret(secret, theirs).slice(1);
  const ikm = hkdf(sha256, shared, fromB64Url(target.s), join(utf8ToBytes('WebPush: info\0'), theirs, mine), 32);
  const salt = randomBytes(16);
  const key = hkdf(sha256, ikm, salt, utf8ToBytes('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(sha256, ikm, salt, utf8ToBytes('Content-Encoding: nonce\0'), 12);
  const body = gcm(key, nonce).encrypt(join(utf8ToBytes(text), Uint8Array.of(2)));
  return join(salt, Uint8Array.of(0, 0, 16, 0, mine.length), mine, body);
}

const tokens = new Map<string, { value: string; until: number }>();
function token(url: string, secret: Uint8Array, contact: string): string {
  const aud = url.split('/').slice(0, 3).join('/');
  const id = aud + toB64(secret);
  const have = tokens.get(id);
  if (have && have.until > Date.now()) return have.value;
  const part = (o: unknown) => toB64Url(utf8ToBytes(JSON.stringify(o)));
  const head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contact })}`;
  const value = `${head}.${toB64Url(p256.sign(utf8ToBytes(head), secret))}`;
  tokens.set(id, { value, until: Date.now() + 6 * 3_600_000 });
  return value;
}

/** fertige Anfrage an den Push-Dienst */
export async function pushRequest(target: PushTarget, text: string, secret: Uint8Array, contact: string) {
  const body = seal(target, text);
  await pause();
  const jwt = token(target.url, secret, contact);
  return {
    url: target.url,
    body,
    headers: {
      Authorization: `vapid t=${jwt}, k=${publicKey(secret)}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      // Handy aus: zwei Tage lang nachliefern
      TTL: '172800',
      Urgency: 'high',
    } as Record<string, string>,
  };
}
