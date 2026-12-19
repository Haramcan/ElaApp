import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Auf dem iPhone (mit Sideloadly installiert) läuft Apples Signatur nach 7 Tagen ab.
 * Das Ablaufdatum steht in der Datei "embedded.mobileprovision" in der App – die lesen wir aus,
 * damit die App rechtzeitig ans Erneuern erinnern kann.
 */

let cached: Date | null | undefined;

export function signingExpiry(): Date | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS !== 'ios') return cached;
  try {
    // der App-Ordner kommt auf iOS als reiner Pfad – für die Datei-API als file://-Adresse
    const base = Paths.bundle.uri;
    const root = base.startsWith('file://') ? base : `file://${encodeURI(base)}`;
    const f = new File(`${root.replace(/\/$/, '')}/embedded.mobileprovision`);
    if (!f.exists) return cached;
    // die Datei ist binär (signiert), enthält aber das Profil als lesbares XML
    const bytes = f.bytesSync();
    let text = '';
    for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
    const m = text.match(/<key>ExpirationDate<\/key>\s*<date>([^<]+)<\/date>/);
    if (m) {
      const d = new Date(m[1]);
      if (!Number.isNaN(d.getTime())) cached = d;
    }
  } catch {
    // dann eben ohne Erinnerung
  }
  return cached;
}

/** ganze Tage bis zum Ablauf (0 = heute), null wenn unbekannt */
export function daysUntilExpiry(now = Date.now()): number | null {
  const d = signingExpiry();
  if (!d) return null;
  return Math.floor((d.getTime() - now) / 86_400_000);
}
