import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { deletePhoto, loadData, saveData, uid } from './storage';
import type { AppData, Memory, Settings } from './types';

export type MemoryInput = Omit<Memory, 'id' | 'createdAt' | 'updatedAt'>;

interface Store {
  data: AppData;
  addMemory: (m: MemoryInput) => string;
  updateMemory: (id: string, patch: Partial<MemoryInput>) => void;
  deleteMemory: (id: string) => void;
  toggleFavorite: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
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

  const mergeBackup = useCallback((incoming: AppData) => {
    setData((d) => {
      const byId = new Map(d.memories.map((m) => [m.id, m]));
      for (const m of incoming.memories) byId.set(m.id, m);
      return { ...d, memories: [...byId.values()], settings: { ...incoming.settings, ...d.settings } };
    });
    return incoming.memories.length;
  }, []);

  const value = useMemo(
    () => ({ data, addMemory, updateMemory, deleteMemory, toggleFavorite, updateSettings, mergeBackup }),
    [data, addMemory, updateMemory, deleteMemory, toggleFavorite, updateSettings, mergeBackup],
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
