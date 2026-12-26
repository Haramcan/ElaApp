import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';

import { runCloudSync, useCloud } from '../lib/cloudSync';
import { afterIntro } from '../lib/perf';
import { useStore } from '../lib/store';

/** gleicht automatisch online ab: beim Öffnen, regelmäßig und kurz nach jeder Änderung */
export function CloudHost() {
  const { data, mergeData } = useStore();
  const { config } = useCloud();
  const on = !!config;
  const dataRef = useRef(data);
  const mergeRef = useRef(mergeData);
  useEffect(() => {
    dataRef.current = data;
    mergeRef.current = mergeData;
  }, [data, mergeData]);

  const deps = useMemo(() => ({ getData: () => dataRef.current, mergeData: (d: Parameters<typeof mergeData>[0]) => mergeRef.current(d) }), []);

  // beim Öffnen, beim Zurückkommen und alle 30 s, solange die App offen ist
  useEffect(() => {
    if (!on) return;
    const stopWaiting = afterIntro(() => void runCloudSync(deps), 800);
    let active = AppState.currentState === 'active';
    const timer = setInterval(() => {
      if (active) void runCloudSync(deps);
    }, 30000);
    const sub = AppState.addEventListener('change', (s) => {
      const was = active;
      active = s === 'active';
      if (active && !was) void runCloudSync(deps);
    });
    return () => {
      stopWaiting();
      clearInterval(timer);
      sub.remove();
    };
  }, [on, deps]);

  // nach einer eigenen Änderung: kurz warten, dann senden
  const first = useRef(true);
  useEffect(() => {
    if (!on) return;
    if (first.current) {
      first.current = false;
      return;
    }
    return afterIntro(() => void runCloudSync(deps), 4000);
  }, [data, on, deps]);

  return null;
}
