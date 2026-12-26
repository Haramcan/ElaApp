import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { bump, mergeAppData, mergeMemory } from './merge';
import { notifyNow, questionNews } from './notifications';
import { deleteMedia, loadData, mediaFiles, saveSoon, uid } from './storage';
import type { AppData, BucketList, Capsule, GeoPoint, GiftIdea, Idea, Memory, MemoryKind, Person, PushSub, Settings, SpecialDay, Track, Welcome, Letter, Mail, Reunion, Hunt, HuntProgress, EggSet } from './types';

export type MemoryInput = Omit<Memory, 'id' | 'createdAt' | 'updatedAt'>;
export type CapsuleInput = Omit<Capsule, 'id' | 'createdAt'>;

interface Store {
  data: AppData;
  addMemory: (m: MemoryInput) => string;
  updateMemory: (id: string, patch: Partial<MemoryInput>) => void;
  deleteMemory: (id: string) => void;
  toggleFavorite: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addIdeas: (items: { text: string; kind?: MemoryKind; list?: BucketList; geo?: GeoPoint }[]) => string[];
  updateIdea: (id: string, patch: Partial<Idea>) => void;
  setIdeaDone: (id: string, done: boolean) => void;
  deleteIdea: (id: string) => void;
  addCapsule: (c: CapsuleInput) => string;
  updateCapsule: (id: string, patch: Partial<Capsule>) => void;
  deleteCapsule: (id: string) => void;
  setAnswer: (date: string, question: string, person: Person, text: string) => void;
  saveDay: (d: Omit<SpecialDay, 'id' | 'createdAt'> & { id?: string }) => void;
  deleteDay: (id: string) => void;
  addSong: (t: Track) => void;
  removeSong: (id: string) => void;
  saveGift: (g: Omit<GiftIdea, 'id' | 'createdAt'> & { id?: string }) => void;
  deleteGift: (id: string) => void;
  /** merges a restored backup / shared package: newer versions win, nothing is deleted */
  mergeData: (incoming: AppData) => { memories: number; ideas: number; capsules: number; data: AppData };
  combineMemories: (keepId: string, otherId: string) => void;
  /** the welcome letter (null removes it) */
  setWelcome: (w: Omit<Welcome, 'updatedAt' | 'seenAt'> | null) => void;
  markWelcomeSeen: () => void;
  saveLetter: (l: Omit<Letter, 'id' | 'createdAt' | 'updatedAt' | 'openedAt'> & { id?: string }) => string;
  deleteLetter: (id: string) => void;
  openLetter: (id: string) => void;
  sendMail: (m: Omit<Mail, 'id' | 'createdAt' | 'updatedAt' | 'readAt'> & { id?: string }) => string;
  deleteMail: (id: string) => void;
  readMail: (id: string) => void;
  publishHunt: (h: Hunt) => void;
  publishEggs: (e: EggSet) => void;
  /** marks an easter egg as discovered – returns true the first time */
  findEgg: (person: Person, egg: string, letters?: { pos: number; ch: string }[]) => boolean;
  setHuntProgress: (id: string, p: HuntProgress) => void;
  deleteHunt: (id: string) => void;
  /** null removes it (also on the other phone) */
  setReunion: (r: Omit<Reunion, 'updatedAt'> | null) => void;
  setPush: (who: Person, s: PushSub) => void;
  /** "Ich denk an dich" */
  addThought: (from: Person) => void;
}

const Ctx = createContext<Store | null>(null);

/** every installation has its own random name, so edits can be counted per phone (see Rev) */
function loadWithDevice(): AppData {
  const d = loadData();
  return d.settings.device ? d : { ...d, settings: { ...d.settings, device: uid('').slice(-8) } };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(loadWithDevice);
  const device = data.settings.device!;
  const first = useRef(true);
  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
    if (first.current) {
      first.current = false;
      return;
    }
    saveSoon(data);
  }, [data]);

  const addMemory = useCallback((m: MemoryInput) => {
    const id = uid('m_');
    const now = Date.now();
    setData((d) => ({ ...d, memories: [...d.memories, { ...m, id, createdAt: now, updatedAt: now, rev: bump(undefined, device) }] }));
    return id;
  }, [device]);

  const updateMemory = useCallback((id: string, patch: Partial<MemoryInput>) => {
    setData((d) => ({ ...d, memories: d.memories.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: Date.now(), rev: bump(m.rev, device) } : m)) }));
  }, [device]);

  const deleteMemory = useCallback((id: string) => {
    const m = dataRef.current.memories.find((x) => x.id === id);
    m?.photos.forEach((p) => deleteMedia(p, 'photos'));
    Object.values(m?.perspectives ?? {}).forEach((p) => deleteMedia(p?.voice, 'audio'));
    setData((d) => ({ ...d, memories: d.memories.filter((x) => x.id !== id), deleted: { ...d.deleted, [id]: Date.now() } }));
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setData((d) => ({ ...d, memories: d.memories.map((m) => (m.id === id ? { ...m, favorite: !m.favorite, updatedAt: Date.now(), rev: bump(m.rev, device) } : m)) }));
  }, [device]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  const addIdeas = useCallback((items: { text: string; kind?: MemoryKind; list?: BucketList; geo?: GeoPoint }[]) => {
    const now = Date.now();
    const withIds = items.map((it) => ({ ...it, id: uid('i_') }));
    setData((d) => {
      const key = (list: BucketList | undefined, text: string) => `${list ?? 'dates'}|${text.trim().toLowerCase()}`;
      const have = new Set(d.ideas.map((i) => key(i.list, i.text)));
      const fresh: Idea[] = withIds
        .filter((it) => it.text.trim() && !have.has(key(it.list, it.text)))
        .map((it, n) => ({ id: it.id, list: it.list ?? 'dates', text: it.text.trim(), kind: it.kind, geo: it.geo, done: false, createdAt: now + n, rev: bump(undefined, device) }));
      return { ...d, ideas: [...fresh, ...d.ideas] };
    });
    return withIds.map((it) => it.id);
  }, [device]);

  const updateIdea = useCallback((id: string, patch: Partial<Idea>) => {
    setData((d) => ({ ...d, ideas: d.ideas.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: Date.now(), rev: bump(i.rev, device) } : i)) }));
  }, [device]);

  const setIdeaDone = useCallback((id: string, done: boolean) => {
    setData((d) => ({ ...d, ideas: d.ideas.map((i) => (i.id === id ? { ...i, done, doneAt: done ? Date.now() : undefined, updatedAt: Date.now(), rev: bump(i.rev, device) } : i)) }));
  }, [device]);

  const deleteIdea = useCallback((id: string) => {
    const idea = dataRef.current.ideas.find((x) => x.id === id);
    idea?.trip?.bookings?.forEach((b) => b.docs?.forEach((p) => deleteMedia(p, 'photos')));
    setData((d) => ({ ...d, ideas: d.ideas.filter((i) => i.id !== id), deleted: { ...d.deleted, [id]: Date.now() } }));
  }, []);

  const addCapsule = useCallback((c: CapsuleInput) => {
    const id = uid('c_');
    setData((d) => ({ ...d, capsules: [...d.capsules, { ...c, id, createdAt: Date.now() }] }));
    return id;
  }, []);

  const updateCapsule = useCallback((id: string, patch: Partial<Capsule>) => {
    setData((d) => ({ ...d, capsules: d.capsules.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  }, []);

  const deleteCapsule = useCallback((id: string) => {
    dataRef.current.capsules.find((c) => c.id === id)?.photos.forEach((p) => deleteMedia(p, 'photos'));
    setData((d) => ({ ...d, capsules: d.capsules.filter((c) => c.id !== id), deleted: { ...d.deleted, [id]: Date.now() } }));
  }, []);

  const setAnswer = useCallback((date: string, question: string, person: Person, text: string) => {
    setData((d) => {
      const existing = d.answers.find((a) => a.date === date);
      const next = { ...(existing ?? { date, question }), question, [person]: text.trim() || undefined, at: text.trim() ? { ...existing?.at, [person]: Date.now() } : existing?.at };
      return { ...d, answers: existing ? d.answers.map((a) => (a.date === date ? next : a)) : [...d.answers, next] };
    });
  }, []);

  const saveDay = useCallback((d: Omit<SpecialDay, 'id' | 'createdAt'> & { id?: string }) => {
    setData((x) => {
      if (d.id && x.days.some((y) => y.id === d.id)) return { ...x, days: x.days.map((y) => (y.id === d.id ? { ...y, ...d, id: y.id, createdAt: Date.now() } : y)) };
      return { ...x, days: [...x.days, { ...d, id: uid('d_'), createdAt: Date.now() }] };
    });
  }, []);
  const addSong = useCallback((t: Track) => setData((x) => ({ ...x, songs: [...(x.songs ?? []), t] })), []);
  const removeSong = useCallback((id: string) => {
    const t = dataRef.current.songs?.find((x) => x.id === id);
    if (t && !dataRef.current.memories.some((m) => m.storyMusic?.file === t.file)) deleteMedia(t.file, 'audio');
    setData((x) => ({ ...x, songs: (x.songs ?? []).filter((y) => y.id !== id), deleted: { ...x.deleted, [id]: Date.now() } }));
  }, []);

  const deleteDay = useCallback((id: string) => setData((x) => ({ ...x, days: x.days.filter((y) => y.id !== id), deleted: { ...x.deleted, [id]: Date.now() } })), []);
  const saveGift = useCallback((g: Omit<GiftIdea, 'id' | 'createdAt'> & { id?: string }) => {
    setData((x) => {
      if (g.id && x.gifts.some((y) => y.id === g.id)) return { ...x, gifts: x.gifts.map((y) => (y.id === g.id ? { ...y, ...g, id: y.id } : y)) };
      return { ...x, gifts: [{ ...g, id: uid('g_'), createdAt: Date.now() }, ...x.gifts] };
    });
  }, []);
  const deleteGift = useCallback((id: string) => setData((x) => ({ ...x, gifts: x.gifts.filter((y) => y.id !== id) })), []);

  const mergeData = useCallback((incoming: AppData) => {
    const before = dataRef.current;
    const next = mergeAppData(before, incoming);
    // nichts Neues dabei: alles so lassen, dann muss auch nichts neu gezeichnet und gespeichert werden
    const merged = JSON.stringify(next) === JSON.stringify(before) ? before : next;
    // media of entries the partner deleted – but only what is really not used anywhere else any more
    // (when two memories are combined, the photos live on in the other one)
    const kept = new Set(merged.memories.map((m) => m.id));
    const used = new Set(mediaFiles(merged).map((f) => f.name));
    for (const m of before.memories) {
      if (kept.has(m.id)) continue;
      m.photos.filter((p) => !used.has(p)).forEach((p) => deleteMedia(p, 'photos'));
      Object.values(m.perspectives ?? {}).forEach((p) => p?.voice && !used.has(p.voice) && deleteMedia(p.voice, 'audio'));
    }
    // something may have been typed in the meantime – then merge into that instead of overwriting it
    setData((d) => (d === before ? merged : mergeAppData(d, incoming)));
    dataRef.current = merged;
    const news = questionNews(before, merged);
    if (news) void notifyNow(merged, news.title, news.body, '/question');
    return { memories: incoming.memories.length, ideas: incoming.ideas.length, capsules: incoming.capsules.length, data: merged };
  }, []);

  /** two entries of the same day become one: photos, notes and perspectives are combined */
  const combineMemories = useCallback((keepId: string, otherId: string) => {
    setData((d) => {
      const keep = d.memories.find((m) => m.id === keepId);
      const other = d.memories.find((m) => m.id === otherId);
      if (!keep || !other) return d;
      const combined = { ...mergeMemory(keep, { ...other, id: keep.id }), id: keep.id, updatedAt: Date.now() };
      combined.rev = bump(combined.rev, device);
      return { ...d, memories: d.memories.filter((m) => m.id !== otherId).map((m) => (m.id === keepId ? combined : m)), deleted: { ...d.deleted, [otherId]: Date.now() } };
    });
  }, [device]);

  const setWelcome = useCallback((w: Omit<Welcome, 'updatedAt' | 'seenAt'> | null) => {
    const old = dataRef.current.welcome;
    if (old && (!w || old.photo !== w.photo)) deleteMedia(old.photo, 'photos');
    if (old && (!w || old.voice !== w.voice)) deleteMedia(old.voice, 'audio');
    // removing keeps an empty letter, so the other phone learns about it too
    setData((d) => ({ ...d, welcome: w ? { ...w, updatedAt: Date.now() } : d.welcome ? { from: d.welcome.from, to: d.welcome.to, text: '', updatedAt: Date.now() } : undefined }));
  }, []);
  const markWelcomeSeen = useCallback(() => {
    setData((d) => (d.welcome && !d.welcome.seenAt ? { ...d, welcome: { ...d.welcome, seenAt: Date.now() } } : d));
  }, []);

  const saveLetter = useCallback((l: Omit<Letter, 'id' | 'createdAt' | 'updatedAt' | 'openedAt'> & { id?: string }) => {
    const id = l.id ?? uid('l_');
    const now = Date.now();
    const old = dataRef.current.letters?.find((x) => x.id === id);
    if (old?.photo && old.photo !== l.photo) deleteMedia(old.photo, 'photos');
    if (old?.voice && old.voice !== l.voice) deleteMedia(old.voice, 'audio');
    setData((d) => {
      const list = d.letters ?? [];
      const exists = list.some((x) => x.id === id);
      const next: Letter = { ...(exists ? list.find((x) => x.id === id)! : { createdAt: now }), ...l, id, updatedAt: now } as Letter;
      return { ...d, letters: exists ? list.map((x) => (x.id === id ? next : x)) : [next, ...list] };
    });
    return id;
  }, []);
  const deleteLetter = useCallback((id: string) => {
    const l = dataRef.current.letters?.find((x) => x.id === id);
    deleteMedia(l?.photo, 'photos');
    deleteMedia(l?.voice, 'audio');
    setData((d) => ({ ...d, letters: (d.letters ?? []).filter((x) => x.id !== id), deleted: { ...d.deleted, [id]: Date.now() } }));
  }, []);
  const openLetter = useCallback((id: string) => {
    setData((d) => ({ ...d, letters: (d.letters ?? []).map((x) => (x.id === id && !x.openedAt ? { ...x, openedAt: Date.now() } : x)) }));
  }, []);
  const sendMail = useCallback((m: Omit<Mail, 'id' | 'createdAt' | 'updatedAt' | 'readAt'> & { id?: string }) => {
    const id = m.id ?? uid('post_');
    const now = Date.now();
    const old = dataRef.current.mails?.find((x) => x.id === id);
    old?.photos.filter((p) => !m.photos.includes(p)).forEach((p) => deleteMedia(p, 'photos'));
    if (old?.voice && old.voice !== m.voice) deleteMedia(old.voice, 'audio');
    setData((d) => {
      const list = d.mails ?? [];
      const prev = list.find((x) => x.id === id);
      const next: Mail = { ...(prev ?? { createdAt: now }), ...m, id, updatedAt: now } as Mail;
      return { ...d, mails: prev ? list.map((x) => (x.id === id ? next : x)) : [next, ...list] };
    });
    return id;
  }, []);
  const deleteMail = useCallback((id: string) => {
    const m = dataRef.current.mails?.find((x) => x.id === id);
    m?.photos.forEach((p) => deleteMedia(p, 'photos'));
    deleteMedia(m?.voice, 'audio');
    setData((d) => ({ ...d, mails: (d.mails ?? []).filter((x) => x.id !== id), deleted: { ...d.deleted, [id]: Date.now() } }));
  }, []);
  const readMail = useCallback((id: string) => {
    setData((d) => ({ ...d, mails: (d.mails ?? []).map((x) => (x.id === id && !x.readAt ? { ...x, readAt: Date.now() } : x)) }));
  }, []);
  const publishEggs = useCallback((e: EggSet) => {
    setData((d) => ({ ...d, eggs: [e, ...(d.eggs ?? []).filter((x) => x.id !== e.id)] }));
  }, []);
  const findEgg = useCallback((person: Person, egg: string, letters?: { pos: number; ch: string }[]) => {
    const key = `${person}:${egg}`;
    if (dataRef.current.eggsFound?.[key]) return false;
    setData((d) => ({ ...d, eggsFound: { ...d.eggsFound, [key]: Date.now() }, eggLetters: letters?.length ? { ...d.eggLetters, [key]: letters } : d.eggLetters }));
    return true;
  }, []);
  const publishHunt = useCallback((h: Hunt) => {
    setData((d) => ({ ...d, hunts: [h, ...(d.hunts ?? []).filter((x) => x.id !== h.id)] }));
  }, []);
  const setHuntProgress = useCallback((id: string, p: HuntProgress) => {
    setData((d) => ({ ...d, hunts: (d.hunts ?? []).map((x) => (x.id === id ? { ...x, progress: p } : x)) }));
  }, []);
  const deleteHunt = useCallback((id: string) => {
    setData((d) => ({ ...d, hunts: (d.hunts ?? []).filter((x) => x.id !== id), deleted: { ...d.deleted, [id]: Date.now() } }));
  }, []);
  const setReunion = useCallback((r: Omit<Reunion, 'updatedAt'> | null) => {
    setData((d) => ({ ...d, reunion: r ? { ...r, updatedAt: Date.now() } : d.reunion ? { date: '', updatedAt: Date.now() } : undefined }));
  }, []);
  const setPush = useCallback((who: Person, s: PushSub) => {
    setData((d) => ({ ...d, push: { ...d.push, [who]: s } }));
  }, []);
  const addThought = useCallback((from: Person) => {
    setData((d) => ({ ...d, thoughts: [{ id: uid('t_'), from, at: Date.now() }, ...(d.thoughts ?? [])].slice(0, 100) }));
  }, []);

  const value = useMemo(
    () => ({ data, addMemory, updateMemory, deleteMemory, toggleFavorite, updateSettings, addIdeas, updateIdea, setIdeaDone, deleteIdea, addCapsule, updateCapsule, deleteCapsule, setAnswer, saveDay, deleteDay, addSong, removeSong, saveGift, deleteGift, mergeData, combineMemories, setWelcome, markWelcomeSeen, saveLetter, deleteLetter, openLetter, sendMail, deleteMail, readMail, publishEggs, findEgg, publishHunt, setHuntProgress, deleteHunt, setReunion, addThought, setPush }),
    [data, addMemory, updateMemory, deleteMemory, toggleFavorite, updateSettings, addIdeas, updateIdea, setIdeaDone, deleteIdea, addCapsule, updateCapsule, deleteCapsule, setAnswer, saveDay, deleteDay, addSong, removeSong, saveGift, deleteGift, mergeData, combineMemories, setWelcome, markWelcomeSeen, saveLetter, deleteLetter, openLetter, sendMail, deleteMail, readMail, publishEggs, findEgg, publishHunt, setHuntProgress, deleteHunt, setReunion, addThought, setPush],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside provider');
  return s;
}

/** newest first */
export function sortMemories(list: Memory[]): Memory[] {
  return [...list].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}

/** display names of both people */
export function usePeople(): Record<Person, string> {
  const { data } = useStore();
  return { a: data.settings.person1?.trim() || 'Person 1', b: data.settings.person2?.trim() || 'Person 2' };
}
