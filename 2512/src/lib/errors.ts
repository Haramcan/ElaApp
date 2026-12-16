import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** kleine Fehler-Liste auf dem Handy – damit man einen Fehler später nachvollziehen kann */
const LOG = 'fehler.log';
const MAX = 20;

export interface ErrorEntry {
  at: string;
  where: string;
  message: string;
  stack?: string;
}

const file = () => new File(Paths.document, LOG);

export function readErrors(): ErrorEntry[] {
  try {
    if (Platform.OS === 'web') return JSON.parse((globalThis as any).localStorage?.getItem(LOG) ?? '[]');
    const f = file();
    return f.exists ? (JSON.parse(f.textSync()) as ErrorEntry[]) : [];
  } catch {
    return [];
  }
}

export function logError(where: string, e: unknown) {
  try {
    const err = e instanceof Error ? e : new Error(String(e));
    const entry: ErrorEntry = { at: new Date().toISOString(), where, message: err.message.slice(0, 500), stack: err.stack?.split('\n').slice(0, 12).join('\n') };
    const list = [entry, ...readErrors()].slice(0, MAX);
    const text = JSON.stringify(list);
    if (Platform.OS === 'web') (globalThis as any).localStorage?.setItem(LOG, text);
    else file().writeSync(text);
  } catch {
    // Fehler beim Fehler-Speichern ignorieren
  }
}

/** Text zum Teilen (z. B. per WhatsApp an Can) */
export function errorReport(entries: ErrorEntry[] = readErrors()): string {
  return entries
    .slice(0, 5)
    .map((e) => `${e.at} · ${e.where}\n${e.message}${e.stack ? `\n${e.stack}` : ''}`)
    .join('\n\n');
}

let installed = false;
/** fängt auch Fehler außerhalb des Bildschirm-Aufbaus ab (z. B. in Timern) und schreibt sie mit */
export function installGlobalErrorLog() {
  if (installed) return;
  installed = true;
  const EU = (globalThis as any).ErrorUtils;
  if (!EU?.getGlobalHandler) return;
  const prev = EU.getGlobalHandler();
  EU.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    logError(isFatal ? 'fatal' : 'global', error);
    prev?.(error, isFatal);
  });
}
