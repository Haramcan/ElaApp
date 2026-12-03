import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { dateKey } from './date';
import type { AppState } from './types';

export const BACKUP_PREFIX = 'FitLife-Backup-';

export function backupJson(state: AppState): string {
  return JSON.stringify({ app: 'FitLife', exportedAt: new Date().toISOString(), data: state });
}

export function backupFileName(now: Date = new Date()): string {
  return `${BACKUP_PREFIX}${dateKey(now)}.json`;
}

/** an automatic backup is due once per calendar day */
export function isAutoBackupDue(state: AppState, now: Date = new Date()): boolean {
  if (!state.settings.autoBackup || !state.onboarded || Platform.OS === 'web') return false;
  if (!state.lastAutoBackupAt) return true;
  return dateKey(new Date(state.lastAutoBackupAt)) !== dateKey(now);
}

/** names of backups to delete so that only the newest `keep` remain */
export function backupsToPrune(names: string[], keep: number): string[] {
  const ours = names.filter((n) => n.startsWith(BACKUP_PREFIX) && n.endsWith('.json')).sort().reverse();
  return ours.slice(Math.max(1, keep));
}

function localDir(): Directory {
  // the Documents folder is visible in the iPhone "Files" app (UIFileSharingEnabled)
  return new Directory(Paths.document, 'Backups');
}

function writeInto(dir: Directory, name: string, json: string, keep: number) {
  const existing = dir.list();
  for (const f of existing) if (f instanceof File && f.name === name) f.delete();
  const file = dir.createFile(name, 'application/json');
  file.write(json);
  const prune = new Set(backupsToPrune(dir.list().map((f) => f.name), keep));
  for (const f of dir.list()) if (f instanceof File && prune.has(f.name)) f.delete();
}

export interface BackupResult {
  ok: boolean;
  /** the extra folder (Android) could not be written – permission lost? */
  folderError?: boolean;
  error?: string;
}

export async function runBackup(state: AppState, now: Date = new Date()): Promise<BackupResult> {
  if (Platform.OS === 'web') return { ok: false, error: 'Nur in der App verfügbar' };
  const json = backupJson(state);
  const name = backupFileName(now);
  const keep = state.settings.autoBackupKeep;
  try {
    const dir = localDir();
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    writeInto(dir, name, json, keep);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  if (Platform.OS === 'android' && state.settings.autoBackupFolder) {
    try {
      writeInto(new Directory(state.settings.autoBackupFolder), name, json, keep);
    } catch {
      return { ok: true, folderError: true };
    }
  }
  return { ok: true };
}

export interface BackupFile {
  name: string;
  uri: string;
  date: string;
  size: number;
}

export function listBackups(): BackupFile[] {
  if (Platform.OS === 'web') return [];
  try {
    const dir = localDir();
    if (!dir.exists) return [];
    return dir
      .list()
      .filter((f): f is File => f instanceof File && f.name.startsWith(BACKUP_PREFIX))
      .map((f) => ({ name: f.name, uri: f.uri, date: f.name.slice(BACKUP_PREFIX.length, BACKUP_PREFIX.length + 10), size: f.size ?? 0 }))
      .sort((a, b) => (a.name < b.name ? 1 : -1));
  } catch {
    return [];
  }
}

/** reads a backup file and returns the contained app data (throws on invalid files) */
export async function readBackupFile(uri: string): Promise<Partial<AppState>> {
  const text = await new File(uri).text();
  return parseBackup(text);
}

export function parseBackup(text: string): Partial<AppState> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.trim());
  } catch {
    throw new Error('Die Datei ist kein gültiges FitLife-Backup.');
  }
  const data = (parsed as { data?: unknown })?.data ?? parsed;
  if (!data || typeof data !== 'object' || !('profile' in data) || !('foodLog' in data)) {
    throw new Error('Das Backup enthält keine FitLife-Daten.');
  }
  return data as Partial<AppState>;
}

/** Android: lets the user choose a folder (e.g. Downloads) that keeps backups even if the app is deleted */
export async function pickBackupFolder(): Promise<{ uri: string; name: string } | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const dir = await Directory.pickDirectoryAsync();
    return dir ? { uri: dir.uri, name: folderLabel(dir.uri) } : null;
  } catch {
    return null;
  }
}

/** readable name of a SAF folder uri, e.g. "Download/FitLife" */
export function folderLabel(uri: string): string {
  if (!uri) return '';
  try {
    const decoded = decodeURIComponent(uri);
    const m = decoded.match(/tree\/[^:]*:(.*)$/);
    if (m) return m[1] || 'Hauptspeicher';
    return decoded.split('/').filter(Boolean).pop() ?? decoded;
  } catch {
    return uri;
  }
}
