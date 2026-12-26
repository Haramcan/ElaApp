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

  const dirty = useRef(false);
  // beim Öffnen, beim Zurückkommen und alle 6 s, solange die App offen ist (kostet nur eine winzige Anfrage)
  useEffect(() => {
    if (!on) return;
    const stopWaiting = afterIntro(() => void runCloudSync(deps), 800);
    let active = AppState.currentState === 'active';
    const timer = setInterval(() => {
      if (active) void runCloudSync(deps, { poll: true });
    }, 6000);
    const sub = AppState.addEventListener('change', (s) => {
      const was = active;
      active = s === 'active';
      if (active && !was) void runCloudSync(deps);
      // App wird verlassen: noch schnell wegschicken, was gerade getippt wurde
      if (!active && was && dirty.current) void runCloudSync(deps);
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
    dirty.current = true;
    return afterIntro(() => {
      dirty.current = false;
      void runCloudSync(deps);
    }, 1200);
  }, [data, on, deps]);

  return null;
}
