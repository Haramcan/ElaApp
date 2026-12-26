/**
 * Merging two phones' data without losing anything.
 *
 * Rules (the same on both phones, so after a sync both end up identical):
 * - entries that only exist on one phone are added
 * - changed on only one phone (see Rev): the changed version replaces the old one completely,
 *   so shortened notes, removed photos or an un-ticked favourite stay that way
 * - the same entry changed on both phones is combined field by field:
 *   photos, notes, perspectives, checklists and expenses are ADDED together,
 *   single values (title, date, kind …) come from the more recently changed version,
 *   a value missing on one side is taken from the other
 * - something deleted on one phone stays deleted (remembered in `deleted`)
 */
import type { AppData, Capsule, Rev, Idea, IntroBook, TripDay, Memory, Perspective, Person, QuestionAnswer, SpecialDay, TripPlan, Welcome, Letter, Mail, Reunion, Thought, Hunt } from './types';

/** je Person gilt die neuere Anmeldung; bei gleicher Zeit gewinnt "abgelaufen" */
function mergePush(a: AppData['push'], b: AppData['push']): AppData['push'] {
  if (!a || !b) return a ?? b;
  const out: NonNullable<AppData['push']> = {};
  for (const who of ['a', 'b'] as Person[]) {
    const x = a[who];
    const y = b[who];
    const best = !x || !y ? (x ?? y) : y.at > x.at || (y.at === x.at && y.gone) ? y : x;
    if (best) out[who] = best;
  }
  return out;
}

/** union keeping the first list's order, then new items from the second */
export function unionList<T>(first: T[], second: T[], key: (x: T) => string = (x) => String(x)): T[] {
  const seen = new Set(first.map(key));
  return [...first, ...second.filter((x) => !seen.has(key(x)))];
}

/** combines two texts: equal → once; one contains the other → the longer; else both (older first) */
export function mergeText(older?: string, newer?: string): string | undefined {
  const a = older?.trim();
  const b = newer?.trim();
  if (!a) return b || undefined;
  if (!b) return a;
  if (a === b || a.includes(b)) return a;
  if (b.includes(a)) return b;
  return `${a}\n\n${b}`;
}

const pick = <T>(newer: T | undefined, older: T | undefined) => (newer !== undefined && newer !== null && newer !== '' ? newer : older);

function mergePerspective(older?: Perspective, newer?: Perspective): Perspective | undefined {
  if (!older) return newer;
  if (!newer) return older;
  const voice = pick(newer.voice, older.voice);
  return { text: mergeText(older.text, newer.text), voice, voiceSec: voice === newer.voice ? newer.voiceSec : older.voiceSec };
}

/** which of two versions counts as newer – ties broken the same way on both phones */
function order<T extends { updatedAt?: number; createdAt?: number }>(a: T, b: T, tie: (x: T) => string): [T, T] {
  const ta = a.updatedAt ?? a.createdAt ?? 0;
  const tb = b.updatedAt ?? b.createdAt ?? 0;
  if (ta !== tb) return ta < tb ? [a, b] : [b, a];
  return tie(a) <= tie(b) ? [a, b] : [b, a];
}

// ---------- who has seen which edits

/** counts one more edit by this phone */
export const bump = (rev: Rev | undefined, device: string): Rev => ({ ...rev, [device]: (rev?.[device] ?? 0) + 1 });

function joinRev(a?: Rev, b?: Rev): Rev | undefined {
  if (!a) return b;
  if (!b) return a;
  const out: Rev = {};
  // sorted, so both phones end up with exactly the same text
  for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) out[k] = Math.max(a[k] ?? 0, b[k] ?? 0);
  return out;
}

/** the version that already contains all edits of the other one – null if both changed */
function descendant<T extends { rev?: Rev }>(a: T, b: T): T | null {
  const keys = new Set([...Object.keys(a.rev ?? {}), ...Object.keys(b.rev ?? {})]);
  let aNew = false;
  let bNew = false;
  for (const k of keys) {
    const x = a.rev?.[k] ?? 0;
    const y = b.rev?.[k] ?? 0;
    if (x > y) aNew = true;
    if (y > x) bNew = true;
  }
  return aNew === bNew ? null : aNew ? a : b;
}

const syncMemory = (a: Memory, b: Memory): Memory => descendant(a, b) ?? mergeMemory(a, b);
const syncIdea = (a: Idea, b: Idea): Idea => descendant(a, b) ?? mergeIdea(a, b);

/** one memory edited on two phones (or two memories merged into one) */
export function mergeMemory(a: Memory, b: Memory): Memory {
  const [older, newer] = order(a, b, (m) => JSON.stringify(m));
  const photos = unionList(newer.photos, older.photos);
  const coverName = newer.photos[newer.cover] ?? older.photos[older.cover];
  const persp: Partial<Record<Person, Perspective>> = {};
  for (const who of ['a', 'b'] as Person[]) {
    const p = mergePerspective(older.perspectives?.[who], newer.perspectives?.[who]);
    if (p && (p.text || p.voice)) persp[who] = p;
  }
  return {
    ...older,
    ...newer,
    title: pick(newer.title, older.title) ?? '',
    place: pick(newer.place, older.place),
    geo: newer.geo ?? older.geo,
    note: mergeText(older.note, newer.note),
    photos,
    cover: Math.max(0, coverName ? photos.indexOf(coverName) : 0),
    favorite: !!(older.favorite || newer.favorite),
    rating: pick(newer.rating, older.rating),
    song: newer.song ?? older.song,
    storyTexts: older.storyTexts || newer.storyTexts ? { ...older.storyTexts, ...newer.storyTexts } : undefined,
    storyMusic: newer.storyMusic ?? older.storyMusic,
    route: newer.route ?? older.route,
    time: pick(newer.time, older.time),
    draft: older.draft && newer.draft ? true : undefined,
    perspectives: Object.keys(persp).length ? persp : undefined,
    createdAt: Math.min(older.createdAt ?? Date.now(), newer.createdAt ?? Date.now()),
    updatedAt: Math.max(older.updatedAt ?? 0, newer.updatedAt ?? 0),
    rev: joinRev(older.rev, newer.rev),
  };
}

function mergeDays(older?: TripDay[], newer?: TripDay[]): TripDay[] | undefined {
  if (!older?.length) return newer;
  if (!newer?.length) return older;
  const map = new Map<string, TripDay>();
  for (const d of [...newer, ...older]) {
    const have = map.get(d.date);
    map.set(d.date, have ? { date: d.date, stops: unionList(have.stops, d.stops, (x) => x.id) } : d);
  }
  return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

function mergeTrip(older?: TripPlan, newer?: TripPlan): TripPlan | undefined {
  if (!older) return newer;
  if (!newer) return older;
  const done = new Set([...older.checklist, ...newer.checklist].filter((c) => c.done).map((c) => c.id));
  return {
    date: pick(newer.date, older.date),
    endDate: pick(newer.endDate, older.endDate),
    budget: pick(newer.budget, older.budget),
    expenses: unionList(newer.expenses, older.expenses, (e) => e.id),
    checklist: unionList(newer.checklist, older.checklist, (c) => c.id).map((c) => ({ ...c, done: done.has(c.id) })),
    bookings: unionList(newer.bookings ?? [], older.bookings ?? [], (b) => b.id),
    days: mergeDays(older.days, newer.days),
    currency: pick(newer.currency, older.currency),
    notes: mergeText(older.notes, newer.notes),
  };
}

export function mergeIdea(a: Idea, b: Idea): Idea {
  const [older, newer] = order(a, b, (i) => JSON.stringify(i));
  return {
    ...older,
    ...newer,
    text: pick(newer.text, older.text) ?? '',
    geo: newer.geo ?? older.geo,
    trip: mergeTrip(older.trip, newer.trip),
    done: older.done || newer.done,
    doneAt: older.done || newer.done ? (newer.doneAt ?? older.doneAt) : undefined,
    updatedAt: Math.max(older.updatedAt ?? 0, newer.updatedAt ?? 0) || undefined,
    rev: joinRev(older.rev, newer.rev),
  };
}

function mergeCapsule(a: Capsule, b: Capsule): Capsule {
  const [older, newer] = order(a, b, (c) => JSON.stringify(c));
  return { ...older, ...newer, photos: unionList(older.photos, newer.photos), message: mergeText(older.message, newer.message), openedAt: older.openedAt ?? newer.openedAt };
}

function mergeDay(a: SpecialDay, b: SpecialDay): SpecialDay {
  const [, newer] = order(a, b, (d) => JSON.stringify(d));
  return newer;
}

/** deleted – unless it was published again afterwards (treasure hunts, easter eggs keep their id) */
const isGone = (x: { id: string; updatedAt?: number }, deleted: Record<string, number>, revivable?: boolean) => {
  const t = deleted[x.id];
  return !!t && !(revivable && (x.updatedAt ?? 0) > t);
};

function byId<T extends { id: string }>(mine: T[], theirs: T[], merge: (a: T, b: T) => T, deleted: Record<string, number>, revivable?: boolean): T[] {
  const map = new Map<string, T>();
  for (const x of mine) if (!isGone(x, deleted, revivable)) map.set(x.id, x);
  for (const x of theirs) {
    if (isGone(x, deleted, revivable)) continue;
    const m = map.get(x.id);
    map.set(x.id, m ? merge(m, x) : x);
  }
  // stable, identical order on both phones
  return [...map.values()].sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
}

/** each answer on its own: the one written last wins; ties are decided the same way on both phones */
function mergeAnswer(x: QuestionAnswer, y: QuestionAnswer): QuestionAnswer {
  const at: Partial<Record<Person, number>> = {};
  const best = (who: Person): string | undefined => {
    const tx = x.at?.[who] ?? 0;
    const ty = y.at?.[who] ?? 0;
    if (tx || ty) at[who] = Math.max(tx, ty);
    if (!x[who] || !y[who]) return x[who] ?? y[who];
    if (tx !== ty) return tx > ty ? x[who] : y[who];
    return x[who]! >= y[who]! ? x[who] : y[who];
  };
  const a = best('a');
  const b = best('b');
  // different questions for the same day: the one that was answered first stays
  const first = (q: QuestionAnswer) => (q.a || q.b ? Math.min(...(['a', 'b'] as const).filter((w) => q[w]).map((w) => q.at?.[w] ?? 0)) : Infinity);
  const question = x.question === y.question ? x.question : first(x) !== first(y) ? (first(x) < first(y) ? x : y).question : x.question < y.question ? x.question : y.question;
  return { date: x.date, question, a, b, at: at.a || at.b ? at : undefined };
}

function mergeAnswers(mine: QuestionAnswer[], theirs: QuestionAnswer[]): QuestionAnswer[] {
  const map = new Map(mine.map((a) => [a.date, a]));
  for (const a of theirs) {
    const m = map.get(a.date);
    map.set(a.date, m ? mergeAnswer(m, a) : a);
  }
  return [...map.values()].sort((p, q) => (p.date < q.date ? -1 : 1));
}

/** the album photos of the opening animation are shared: the most recently changed choice wins */
function newerBook(mine: IntroBook | undefined, theirs: IntroBook | undefined): IntroBook | undefined {
  if (!theirs) return mine;
  if (!mine) return theirs;
  return (theirs.updatedAt ?? 0) > (mine.updatedAt ?? 0) ? theirs : mine;
}

function mergeLetter(a: Letter, b: Letter): Letter {
  const newer = (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a;
  const opened = [a.openedAt, b.openedAt].filter((x): x is number => !!x);
  return { ...newer, openedAt: opened.length ? Math.min(...opened) : undefined };
}

function mergeMail(a: Mail, b: Mail): Mail {
  const newer = (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a;
  const read = [a.readAt, b.readAt].filter((x): x is number => !!x);
  return { ...newer, readAt: read.length ? Math.min(...read) : undefined };
}

/** newer version wins; within one version the furthest progress wins */
function mergeHunt(a: Hunt, b: Hunt): Hunt {
  if (a.version !== b.version) return a.version > b.version ? a : b;
  const pa = a.progress?.version === a.version ? a.progress : undefined;
  const pb = b.progress?.version === b.version ? b.progress : undefined;
  let progress = pa ?? pb;
  if (pa && pb) {
    const ahead = pb.step !== pa.step ? pb.step > pa.step : !!pb.finishedAt !== !!pa.finishedAt ? !!pb.finishedAt : (pb.at ?? 0) > (pa.at ?? 0);
    const [win, other] = ahead ? [pb, pa] : [pa, pb];
    progress = win.step === other.step ? { ...win, hints: Math.max(pa.hints, pb.hints), ack: win.ack == null && other.ack == null ? undefined : Math.max(win.ack ?? 0, other.ack ?? 0) } : win;
  }
  const base = (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a;
  return { ...base, progress };
}

function mergeFound(a: Record<string, number> = {}, b: Record<string, number> = {}): Record<string, number> {
  const out = { ...a };
  for (const [k, t] of Object.entries(b)) out[k] = out[k] ? Math.min(out[k], t) : t;
  return out;
}

function newerReunion(a: Reunion | undefined, b: Reunion | undefined): Reunion | undefined {
  if (!b) return a;
  if (!a) return b;
  return (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a;
}

/** all hearts from both phones, newest first, the last 100 */
function mergeThoughts(a: Thought[] = [], b: Thought[] = []): Thought[] {
  const seen = new Map<string, Thought>();
  for (const t of [...a, ...b]) seen.set(t.id, t);
  return [...seen.values()].sort((x, y) => y.at - x.at).slice(0, 100);
}

/** the newer letter wins; once opened on one phone it stays opened */
function mergeWelcome(mine: Welcome | undefined, theirs: Welcome | undefined): Welcome | undefined {
  if (!theirs) return mine;
  if (!mine) return theirs;
  const newer = (theirs.updatedAt ?? 0) > (mine.updatedAt ?? 0) ? theirs : mine;
  const older = newer === mine ? theirs : mine;
  // a changed letter counts as new again – only an opening of this very version counts
  const seen = Math.max(newer.seenAt ?? 0, older.updatedAt === newer.updatedAt ? (older.seenAt ?? 0) : 0);
  return { ...newer, seenAt: seen || undefined };
}

/** everything from `theirs` merged into `mine` – nothing is lost, gift ideas and app settings stay local */
export function mergeAppData(mine: AppData, theirs: AppData): AppData {
  const deleted: Record<string, number> = { ...(mine.deleted ?? {}) };
  for (const [id, t] of Object.entries(theirs.deleted ?? {})) deleted[id] = Math.max(deleted[id] ?? 0, t);
  return {
    ...mine,
    memories: byId(mine.memories, theirs.memories, syncMemory, deleted),
    ideas: byId(mine.ideas, theirs.ideas, syncIdea, deleted),
    capsules: byId(mine.capsules, theirs.capsules, mergeCapsule, deleted),
    days: byId(mine.days, theirs.days ?? [], mergeDay, deleted),
    songs: byId(mine.songs ?? [], theirs.songs ?? [], (a) => a, deleted),
    answers: mergeAnswers(mine.answers, theirs.answers),
    welcome: mergeWelcome(mine.welcome, theirs.welcome),
    letters: byId(mine.letters ?? [], theirs.letters ?? [], mergeLetter, deleted),
    mails: byId(mine.mails ?? [], theirs.mails ?? [], mergeMail, deleted),
    hunts: byId(mine.hunts ?? [], theirs.hunts ?? [], mergeHunt, deleted, true),
    eggs: byId(mine.eggs ?? [], theirs.eggs ?? [], (a, b) => ((b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a), deleted, true),
    eggsFound: mergeFound(mine.eggsFound, theirs.eggsFound),
    eggLetters: { ...(theirs.eggLetters ?? {}), ...(mine.eggLetters ?? {}) },
    reunion: newerReunion(mine.reunion, theirs.reunion),
    thoughts: mergeThoughts(mine.thoughts, theirs.thoughts),
    push: mergePush(mine.push, theirs.push),
    deleted,
    settings: { ...theirs.settings, ...mine.settings, introBook: newerBook(mine.settings.introBook, theirs.settings?.introBook) },
  };
}
