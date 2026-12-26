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

/** text placed on a story photo (position = centre, as a share of the 9:16 picture) */
export interface StoryText {
  id: string;
  text: string;
  x: number;
  y: number;
  /** size factor */
  s: number;
  /** rotation in radians */
  r: number;
  color: string;
  /** coloured box behind the text */
  box?: boolean;
  font: 'sans' | 'serif' | 'hand';
}

/** song of a story: an online 30 s excerpt or one of your own files */
export interface StoryMusic {
  title: string;
  artist?: string;
  cover?: string;
  /** excerpt (online) */
  url?: string;
  /** Apple catalogue number – finds the excerpt again if its address changes */
  track?: number;
  /** own file in the audio folder */
  file?: string;
  /** start in seconds (own files) */
  start?: number;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

/**
 * How often each phone has edited an entry. If one version contains all edits of the other,
 * it simply replaces it; only when both phones changed something in the meantime are they combined.
 */
export type Rev = Record<string, number>;

/** gefundene Station auf einem aufgezeichneten Weg */
export interface RouteStop {
  name: string;
  /** Sekunden seit dem Start */
  t: number;
  /** Meter bis hierher */
  d: number;
  lat?: number;
  lng?: number;
  /** Dateiname im Foto-Ordner */
  photo?: string;
  /** hier lag der Schatz */
  final?: boolean;
}

/** aufgezeichneter Weg (z. B. die Schatzsuche) */
export interface Route {
  startedAt: number;
  /** Sekunden */
  duration: number;
  /** Meter */
  distance: number;
  /** [lat, lng, Sekunden seit dem Start] */
  points: [number, number, number][];
  stops: RouteStop[];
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
  /** photo / video file names inside the app's photo folder (on web: full uris); videos end in .mp4/.mov/... */
  photos: string[];
  /** index into photos used as cover */
  cover: number;
  favorite: boolean;
  /** 1–5 hearts */
  rating?: number;
  song?: Song;
  /** quick snapshot that still needs a title / details */
  draft?: boolean;
  /** each person's own view of the day */
  perspectives?: Partial<Record<Person, Perspective>>;
  /** als eigene Story angelegt – bekommt einen eigenen Kreis auf der Startseite */
  story?: boolean;
  /** texts on the story photos (photo name → texts) */
  storyTexts?: Record<string, StoryText[]>;
  storyMusic?: StoryMusic;
  /** der Weg, den ihr an dem Tag gegangen seid */
  route?: Route;
  createdAt: number;
  updatedAt: number;
  rev?: Rev;
}

export type BucketList = 'dates' | 'reisen' | 'orte';

export interface CheckItem {
  id: string;
  text: string;
  done: boolean;
  /** who packs / does it; missing = both */
  who?: Person;
}

export interface Expense {
  id: string;
  label: string;
  amount: number;
  /** who paid; missing = shared / not set */
  paidBy?: Person;
  /** what was typed in when paid in a foreign currency (amount is always in €) */
  original?: { amount: number; currency: string };
}

/** one stop of a trip day, e.g. "10:00 Fushimi Inari" */
export interface DayStop {
  id: string;
  text: string;
  time?: string;
  place?: string;
  geo?: GeoPoint;
  done?: boolean;
}

export interface TripDay {
  /** YYYY-MM-DD */
  date: string;
  stops: DayStop[];
}

export type BookingKind = 'flug' | 'zug' | 'hotel' | 'auto' | 'aktivitaet' | 'sonstiges';

/** a flight, hotel, train … of a trip */
export interface Booking {
  id: string;
  kind: BookingKind;
  /** e.g. "LH 714" or "Hotel Gracery" */
  title: string;
  /** YYYY-MM-DD */
  date?: string;
  /** HH:MM */
  time?: string;
  /** arrival / check-out */
  endDate?: string;
  endTime?: string;
  from?: string;
  to?: string;
  /** booking number / seat */
  code?: string;
  price?: number;
  paidBy?: Person;
  notes?: string;
  /** photos of tickets / confirmations (file names in the photo folder) */
  docs?: string[];
}

/** travel planning for a bucket list entry */
export interface TripPlan {
  /** planned start date YYYY-MM-DD */
  date?: string;
  endDate?: string;
  budget?: number;
  expenses: Expense[];
  checklist: CheckItem[];
  bookings?: Booking[];
  /** plan per travel day */
  days?: TripDay[];
  /** local currency at the destination, e.g. "JPY" */
  currency?: string;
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
  updatedAt?: number;
  doneAt?: number;
  rev?: Rev;
}

export type CapsuleLook = 'kapsel' | 'flasche' | 'brief' | 'glas';

/** message (+ photos) that can only be opened from `openAt` on */
export interface Capsule {
  id: string;
  title: string;
  message?: string;
  photos: string[];
  /** YYYY-MM-DD */
  openAt: string;
  /** HH:MM – optional time on that day (else from midnight) */
  openTime?: string;
  from?: Person;
  /** only this person may open it (on their own phone); missing = both */
  to?: Person;
  /** how it looks: metal capsule, message in a bottle, sealed letter, jar */
  look?: CapsuleLook;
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
  /** when each answer was last written – the newer version of an answer wins */
  at?: Partial<Record<Person, number>>;
}

export type SpecialKind = 'geburtstag' | 'jahrestag' | 'sonstiges';

/** a date that repeats every year (birthday, first kiss …) */
export interface SpecialDay {
  id: string;
  title: string;
  /** YYYY-MM-DD – the year is used to count ("30. Geburtstag"); unknown year: 0000 */
  date: string;
  kind: SpecialKind;
  person?: Person;
  createdAt: number;
}

/** gift idea for one person – never sent to the partner */
export interface GiftIdea {
  id: string;
  for: Person;
  text: string;
  link?: string;
  price?: number;
  /** wish occasion, e.g. "Geburtstag" */
  note?: string;
  done: boolean;
  createdAt: number;
}

export interface AutoBackup {
  enabled: boolean;
  /** folder picked by the user (Android SAF uri) */
  folder?: string;
  interval: 'daily' | 'weekly';
  lastAt?: number;
  lastError?: string;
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

export type IntroStyle = 'book' | 'gate' | 'simple' | 'off';

/** photos for the "Tor + Buch" opening animation (shared with the partner on sync, newest wins) */
export interface IntroBook {
  /** photo behind the gate instead of the painted landscape */
  gate?: string;
  /** six photos on the two album pages (empty slots are filled with your memories) */
  pages?: (string | null)[];
  /** the polaroid the camera flies into at the end */
  polaroid?: string;
  /** handwritten line under the polaroid */
  caption?: string;
  /** a different selection of memories every time the app opens */
  shuffle?: boolean;
  updatedAt?: number;
}

export type BookCover = 'leinen' | 'foto' | 'polaroid' | 'minimal';
export type BookFormat = 'square' | 'a4' | 'a5';

/** the printable book of everything ("Fotobuch") – stays on the device */
export interface BookConfig {
  cover: BookCover;
  format: BookFormat;
  /** 3 mm bleed on every side, for print shops */
  bleed?: boolean;
  title?: string;
  subtitle?: string;
  /** short text on the first inner page */
  dedication?: string;
  /** photo file name for the cover */
  coverPhoto?: string;
  /** memories left out */
  excluded?: string[];
  /** chapter title per year, e.g. { "2026": "Unser erstes Jahr" } */
  chapters?: Record<string, string>;
  trips?: boolean;
  questions?: boolean;
  days?: boolean;
  bucket?: boolean;
}

/** how the main menu looks */
export type NavStyle = 'leiste' | 'mulde' | 'dock' | 'rad' | 'reiter';
/** how the memories on the home screen are shown */
export type HomeStyle = 'klassisch' | 'album' | 'faden';
/** background family: warm paper or deep night (dark mode only) */
export type Palette = 'papier' | 'nacht';

export interface Settings {
  book?: BookConfig;
  nav?: NavStyle;
  /** labels under the menu icons (default on) */
  navLabels?: boolean;
  homeStyle?: HomeStyle;
  palette?: Palette;
  music?: MusicSettings;
  /** soft UI sounds (default on) */
  sounds?: boolean;
  /** 0–1 */
  soundVolume?: number;
  /** vibration feedback (default on) */
  haptics?: boolean;
  /** 'auto': weniger Effekte, wenn das Handy langsam wird */
  quality?: 'auto' | 'schoen' | 'leicht';
  /** Hinweis auf verlorene Fotos weggetippt oder erledigt (ms) */
  /** card "Sofort-Mitteilungen" on the home screen closed */
  pushSeen?: number;
  lostSeen?: number;
  /** opening animation (default: book) */
  intro?: IntroStyle;
  introBook?: IntroBook;
  /** photo shown behind the garden gate (file name in the photo folder) */
  introPhoto?: string;
  autoBackup?: AutoBackup;
  /** last manual or automatic backup (for the reminder) */
  lastBackupAt?: number;
  appIcon?: string;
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
  /** random name of this installation – counts its edits (see Rev) */
  device?: string;
  /** who uses this phone (a = person1, b = person2) – stays on the device */
  me?: Person;
  /** treasure hunts already announced on this phone */
  huntsAnnounced?: string[];
  /** newest partner thought already shown on this phone */
  thoughtSeen?: number;
  /** hearts sent from this phone (for the 100th-heart easter egg) */
  heartsSent?: number;
  /** story bubbles already watched on this phone (key → signature) */
  storiesSeen?: Record<string, string>;
  /** show the story bubbles on the home screen (default on) */
  stories?: boolean;
  person2?: string;
  accent?: string;
  mode?: ThemeMode;
  /** app lock with fingerprint / device code */
  lock?: boolean;
  notify?: NotifySettings;
}

/** a song for the background music (file in the audio folder) */
export interface Track {
  id: string;
  name: string;
  file: string;
  addedAt: number;
}

export interface MusicSettings {
  enabled?: boolean;
  /** 0–1 */
  volume?: number;
  shuffle?: boolean;
  /** songs only on this phone */
  own?: Track[];
  /** "Unsere Lieder" switched off on this phone */
  skipShared?: boolean;
}

/** "Öffne mich, wenn …" – what the letter is for */
export type LetterMood = 'traurig' | 'vermisst' | 'schlafen' | 'streit' | 'schlecht' | 'gluecklich' | 'mut' | 'lachen' | 'eigen';

/** a letter to open whenever it fits – not on a date like a time capsule, but on a feeling */
export interface Letter {
  id: string;
  from: Person;
  to: Person;
  mood: LetterMood;
  /** own wording after "Öffne mich, wenn …" (mood 'eigen') */
  when?: string;
  text: string;
  photo?: string;
  voice?: string;
  voiceSec?: number;
  createdAt: number;
  updatedAt: number;
  /** first opened by the recipient */
  openedAt?: number;
}

/** a letter for the mailbox ("Briefkasten") – sent any time, with photos */
export interface Mail {
  id: string;
  from: Person;
  to: Person;
  text: string;
  photos: string[];
  voice?: string;
  voiceSec?: number;
  /** emoji on the stamp */
  stamp?: string;
  createdAt: number;
  updatedAt: number;
  /** when the recipient opened it */
  readAt?: number;
}

/** how a treasure-hunt station is solved */
export type HuntAnswer = 'text' | 'number' | 'date' | 'qr' | 'none';

/** a real-world spot: compass + distance lead there */
export interface HuntNav {
  lat: number;
  lng: number;
  /** metres – "you are there" inside this circle */
  radius: number;
  label?: string;
}

/** one station, readable only once the previous one is solved */
export interface HuntStation {
  prompt: string;
  photo?: string;
  voice?: string;
  voiceSec?: number;
  nav?: HuntNav;
  /** opens at this time (ms) at the earliest */
  opensAt?: number;
  answer: HuntAnswer;
  /** accepted answers (qr: the secret on the printed code) */
  answers: string[];
  hints: string[];
  /** shown after solving */
  found?: string;
  /** photo shown after solving – e.g. a view towards the next spot */
  foundPhoto?: string;
  /** optional photo per hint (same index as hints), shown with the hint */
  hintPhotos?: (string | null)[];
  /** with a place: the answer can only be entered there (default on) */
  onSite?: boolean;
}

export interface HuntFinal {
  text: string;
  photo?: string;
  voice?: string;
  voiceSec?: number;
  nav?: HuntNav;
}

/** a published treasure hunt – every station is sealed with the answer of the one before */
export interface Hunt {
  id: string;
  /** publish time – a new version restarts the hunt */
  version: number;
  title: string;
  intro?: string;
  from: Person;
  to: Person;
  /** visible on the recipient's phone from then on */
  startsAt: number;
  count: number;
  /** sealed stations (base64), the finale at index `count` */
  boxes: string[];
  /** per station: the next key, sealed once per accepted answer */
  wraps: string[][];
  /** media files used inside (so they get synced) */
  media: { folder: 'photos' | 'audio'; name: string }[];
  progress?: HuntProgress;
  createdAt: number;
  updatedAt: number;
}

export interface HuntProgress {
  version: number;
  step: number;
  /** hex key of the current station */
  key: string;
  solvedAt: number[];
  hints: number;
  /** hints revealed at the current station */
  shown?: number;
  /** set when "Schatzsuche beginnen" is pressed – before that nothing runs */
  startedAt?: number;
  /** paused since … (the clock stops) */
  pausedAt?: number;
  /** total paused time, not counted */
  pausedMs?: number;
  /** last change – the newer one wins when both phones are at the same station */
  at?: number;
  /** keys of the solved stations (index = station) – to read them again */
  past?: (string | null)[];
  /** solved screens already closed with "Zur nächsten Station"; smaller than step = still to show */
  ack?: number;
  finishedAt?: number;
}

export type EggEffect = 'herzen' | 'sterne' | 'konfetti';

/** a secret word: only its hash is stored, the surprise is sealed with the word itself */
export interface EggSecret {
  id: string;
  hash: string;
  box: string;
  /** riddle shown in the album instead of the generic tip */
  clue?: string;
  /** letter slots of the master word this egg reveals */
  positions?: number[];
}

/** harder eggs: a tap rhythm on the counter, a secret spot on the map, a secret moment */
export interface EggExtra extends EggSecret {
  kind: 'klopfen' | 'ort' | 'moment';
}

export interface EggMilestone {
  days: number;
  text: string;
  photo?: string;
}

/** Easter eggs one person hides for the other */
export interface EggSet {
  id: string;
  from: Person;
  to: Person;
  secrets: EggSecret[];
  /** "Was ich an dir liebe" – behind 7 taps on the logo */
  loves: string[];
  milestones: EggMilestone[];
  extras?: EggExtra[];
  /** the master word – made of the letters of all found eggs */
  master?: { hash: string; box: string; length: number; clue?: string };
  media: { folder: 'photos' | 'audio'; name: string }[];
  updatedAt: number;
}

/** when you see each other next */
export interface Reunion {
  /** YYYY-MM-DD; empty = removed */
  date: string;
  time?: string;
  place?: string;
  updatedAt: number;
}

/** "Ich denk an dich" – one tap on the heart */
export interface Thought {
  id: string;
  from: Person;
  at: number;
}

/** where notifications for one person go (web push of the little home-screen page) */
export interface PushSub {
  url: string;
  p: string;
  s: string;
  /** sender key this registration belongs to */
  k: string;
  /** when it was set up – the newer one wins */
  at: number;
  /** the push service says it no longer exists */
  gone?: boolean;
}

/** a personal letter shown once, as a little ceremony, when the other person opens the app */
export interface Welcome {
  from: Person;
  to: Person;
  text: string;
  photo?: string;
  voice?: string;
  voiceSec?: number;
  updatedAt: number;
  /** when the recipient opened it */
  seenAt?: number;
}

export interface AppData {
  version: 1;
  memories: Memory[];
  ideas: Idea[];
  capsules: Capsule[];
  answers: QuestionAnswer[];
  days: SpecialDay[];
  gifts: GiftIdea[];
  /** "Unsere Lieder": up to three songs both of you have */
  songs?: Track[];
  /** ids of deleted entries (memories, ideas, capsules, days) → deletion time, so a sync doesn't bring them back */
  deleted?: Record<string, number>;
  welcome?: Welcome;
  letters?: Letter[];
  mails?: Mail[];
  hunts?: Hunt[];
  eggs?: EggSet[];
  /** discovered easter eggs: `${person}:${egg}` → time */
  eggsFound?: Record<string, number>;
  /** letters of the master word found so far: `${person}:${egg}` → letters */
  eggLetters?: Record<string, { pos: number; ch: string }[]>;
  reunion?: Reunion;
  thoughts?: Thought[];
  push?: Partial<Record<Person, PushSub>>;
  settings: Settings;
}

export const EMPTY_DATA: AppData = { version: 1, memories: [], ideas: [], capsules: [], answers: [], days: [], gifts: [], settings: {} };

const VIDEO_EXT = /\.(mp4|mov|m4v|webm|3gp|mkv)$/i;
/** stored media name is a video */
export function isVideo(name: string): boolean {
  return VIDEO_EXT.test(name.split('?')[0]) || name.startsWith('data:video') || name.includes('#video');
}

export const DEFAULT_NOTIFY: NotifySettings = { enabled: false, onThisDay: true, anniversary: true, planned: true, capsules: true, question: false, hour: 9 };
