import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { deletePhoto, loadData, saveData, uid } from './storage';
import type { AppData, BucketList, Idea, Memory, MemoryKind, Settings } from './types';

export type MemoryInput = Omit<Memory, 'id' | 'createdAt' | 'updatedAt'>;

interface Store {
  data: AppData;
  addMemory: (m: MemoryInput) => string;
  updateMemory: (id: string, patch: Partial<MemoryInput>) => void;
  deleteMemory: (id: string) => void;
  toggleFavorite: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addIdeas: (items: { text: string; kind?: MemoryKind; list?: BucketList }[]) => void;
  setIdeaDone: (id: string, done: boolean) => void;
  deleteIdea: (id: string) => void;
  /** merges a restored backup: memories with the same id are replaced */
  mergeBackup: (incoming: AppData) => number;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());
  const first = useRef(true);
  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
    if (first.current) {
      first.current = false;
      return;
    }
    try {
      saveData(data);
    } catch (e) {
      console.warn('save failed', e);
    }
  }, [data]);

  const addMemory = useCallback((m: MemoryInput) => {
    const id = uid('m_');
    const now = Date.now();
    setData((d) => ({ ...d, memories: [...d.memories, { ...m, id, createdAt: now, updatedAt: now }] }));
    return id;
  }, []);

  const updateMemory = useCallback((id: string, patch: Partial<MemoryInput>) => {
    setData((d) => ({ ...d, memories: d.memories.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: Date.now() } : m)) }));
  }, []);

  const deleteMemory = useCallback((id: string) => {
    dataRef.current.memories.find((x) => x.id === id)?.photos.forEach(deletePhoto);
    setData((d) => ({ ...d, memories: d.memories.filter((x) => x.id !== id) }));
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setData((d) => ({ ...d, memories: d.memories.map((m) => (m.id === id ? { ...m, favorite: !m.favorite } : m)) }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  const addIdeas = useCallback((items: { text: string; kind?: MemoryKind; list?: BucketList }[]) => {
    const now = Date.now();
    setData((d) => {
      const key = (list: BucketList | undefined, text: string) => `${list ?? 'dates'}|${text.trim().toLowerCase()}`;
      const have = new Set(d.ideas.map((i) => key(i.list, i.text)));
      const fresh: Idea[] = items
        .filter((it) => it.text.trim() && !have.has(key(it.list, it.text)))
        .map((it, n) => ({ id: uid('i_'), list: it.list ?? 'dates', text: it.text.trim(), kind: it.kind, done: false, createdAt: now + n }));
      return { ...d, ideas: [...fresh, ...d.ideas] };
    });
  }, []);

  const setIdeaDone = useCallback((id: string, done: boolean) => {
    setData((d) => ({ ...d, ideas: d.ideas.map((i) => (i.id === id ? { ...i, done, doneAt: done ? Date.now() : undefined } : i)) }));
  }, []);

  const deleteIdea = useCallback((id: string) => {
    setData((d) => ({ ...d, ideas: d.ideas.filter((i) => i.id !== id) }));
  }, []);

  const mergeBackup = useCallback((incoming: AppData) => {
    setData((d) => {
      const byId = new Map(d.memories.map((m) => [m.id, m]));
      for (const m of incoming.memories) byId.set(m.id, m);
      const ideas = new Map(d.ideas.map((i) => [i.id, i]));
      for (const i of incoming.ideas) ideas.set(i.id, i);
      return { ...d, memories: [...byId.values()], ideas: [...ideas.values()], settings: { ...incoming.settings, ...d.settings } };
    });
    return incoming.memories.length;
  }, []);

  const value = useMemo(
    () => ({ data, addMemory, updateMemory, deleteMemory, toggleFavorite, updateSettings, addIdeas, setIdeaDone, deleteIdea, mergeBackup }),
    [data, addMemory, updateMemory, deleteMemory, toggleFavorite, updateSettings, addIdeas, setIdeaDone, deleteIdea, mergeBackup],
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
