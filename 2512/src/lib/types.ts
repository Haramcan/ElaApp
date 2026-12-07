export type MemoryKind = 'date' | 'treffen' | 'ausflug' | 'urlaub' | 'essen' | 'besonders' | 'alltag';

export interface Memory {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  kind: MemoryKind;
  place?: string;
  note?: string;
  /** photo file names inside the app's photo folder (on web: full uris) */
  photos: string[];
  /** index into photos used as cover */
  cover: number;
  favorite: boolean;
  /** 1–5 hearts */
  rating?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  /** YYYY-MM-DD – optional "zusammen seit" date for the counter on the home screen */
  togetherSince?: string;
  /** e.g. "Can & Ela" */
  names?: string;
}

export type BucketList = 'dates' | 'reisen' | 'orte';

/** bucket list entry: something you want to do / a place you want to go together */
export interface Idea {
  id: string;
  /** which list; missing = 'dates' */
  list?: BucketList;
  text: string;
  kind?: MemoryKind;
  done: boolean;
  createdAt: number;
  doneAt?: number;
}

export interface AppData {
  version: 1;
  memories: Memory[];
  ideas: Idea[];
  settings: Settings;
}

export const EMPTY_DATA: AppData = { version: 1, memories: [], ideas: [], settings: {} };
