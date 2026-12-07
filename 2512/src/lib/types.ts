export type MemoryKind = 'date' | 'treffen' | 'ausflug' | 'urlaub' | 'essen' | 'besonders' | 'alltag';

/** 'a' = first person, 'b' = second person (names in settings) */
export type Person = 'a' | 'b';

export interface Perspective {
  text?: string;
  /** voice note file name inside the app's audio folder */
  voice?: string;
  /** voice note length in seconds */
  voiceSec?: number;
}

export interface Song {
  url: string;
  title?: string;
  artist?: string;
  /** cover image url (from Spotify) */
  thumb?: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Memory {
  id: string;
  title: string;
  /** YYYY-MM-DD – a date in the future means "geplant" */
  date: string;
  /** optional time "HH:MM" for planned dates */
  time?: string;
  kind: MemoryKind;
  place?: string;
  geo?: GeoPoint;
  note?: string;
  /** photo file names inside the app's photo folder (on web: full uris) */
  photos: string[];
  /** index into photos used as cover */
  cover: number;
  favorite: boolean;
  /** 1–5 hearts */
  rating?: number;
  song?: Song;
  /** each person's own view of the day */
  perspectives?: Partial<Record<Person, Perspective>>;
  createdAt: number;
  updatedAt: number;
}

export type BucketList = 'dates' | 'reisen' | 'orte';

export interface CheckItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Expense {
  id: string;
  label: string;
  amount: number;
}

/** travel planning for a bucket list entry */
export interface TripPlan {
  /** planned start date YYYY-MM-DD */
  date?: string;
  endDate?: string;
  budget?: number;
  expenses: Expense[];
  checklist: CheckItem[];
  notes?: string;
}

/** bucket list entry: something you want to do / a place you want to go together */
export interface Idea {
  id: string;
  /** which list; missing = 'dates' */
  list?: BucketList;
  text: string;
  kind?: MemoryKind;
  geo?: GeoPoint;
  trip?: TripPlan;
  done: boolean;
  createdAt: number;
  doneAt?: number;
}

/** message (+ photos) that can only be opened from `openAt` on */
export interface Capsule {
  id: string;
  title: string;
  message?: string;
  photos: string[];
  /** YYYY-MM-DD */
  openAt: string;
  from?: Person;
  createdAt: number;
  openedAt?: number;
}

/** answers to the question of the day */
export interface QuestionAnswer {
  /** YYYY-MM-DD */
  date: string;
  question: string;
  a?: string;
  b?: string;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export interface NotifySettings {
  enabled: boolean;
  onThisDay: boolean;
  anniversary: boolean;
  planned: boolean;
  capsules: boolean;
  question: boolean;
  /** hour of the morning notification */
  hour: number;
}

export type BgPage = 'all' | 'home' | 'plans' | 'more' | 'ideas' | 'capsules' | 'question' | 'review';

export interface PageBackground {
  /** photo file name in the app's photo folder */
  photo: string;
  /** 1 = dezent, 2 = mittel, 3 = kräftig */
  strength: 1 | 2 | 3;
}

export type TouchEffect = 'hearts' | 'sparkles' | 'off';
export type CounterStyle = 'days' | 'full' | 'weeks';

export interface Settings {
  touchEffect?: TouchEffect;
  backgrounds?: Partial<Record<BgPage, PageBackground>>;
  /** "Guten Morgen, Can & Ela" on the home screen (default on) */
  greeting?: boolean;
  counterStyle?: CounterStyle;
  /** YYYY-MM-DD – optional "zusammen seit" date for the counter on the home screen */
  togetherSince?: string;
  /** legacy combined names, e.g. "Can & Ela" */
  names?: string;
  person1?: string;
  person2?: string;
  accent?: string;
  mode?: ThemeMode;
  /** app lock with fingerprint / device code */
  lock?: boolean;
  notify?: NotifySettings;
}

export interface AppData {
  version: 1;
  memories: Memory[];
  ideas: Idea[];
  capsules: Capsule[];
  answers: QuestionAnswer[];
  settings: Settings;
}

export const EMPTY_DATA: AppData = { version: 1, memories: [], ideas: [], capsules: [], answers: [], settings: {} };

export const DEFAULT_NOTIFY: NotifySettings = { enabled: false, onThisDay: true, anniversary: true, planned: true, capsules: true, question: false, hour: 9 };
