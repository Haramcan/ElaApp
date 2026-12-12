import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';

import { configureMusic, setAppAway } from '../lib/music';
import { useStore } from '../lib/store';

/** keeps the background music in step with the settings and the app state */
export function MusicHost() {
  const { data } = useStore();
  const m = data.settings.music;
  const tracks = useMemo(() => [...(m?.skipShared ? [] : (data.songs ?? [])), ...(m?.own ?? [])], [data.songs, m?.own, m?.skipShared]);
  useEffect(() => {
    configureMusic({ enabled: !!m?.enabled, volume: m?.volume ?? 0.55, tracks, shuffle: !!m?.shuffle });
  }, [m?.enabled, m?.volume, m?.shuffle, tracks]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppAway(s !== 'active'));
    return () => sub.remove();
  }, []);
  return null;
}
