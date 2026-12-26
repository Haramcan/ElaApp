import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { reportNow, setQuality, useIntroRunning } from '../lib/perf';
import { useStore } from '../lib/store';

/** Bilder pro Messung – dauert auf einem flotten Handy eine halbe Sekunde */
const FRAMES = 30;

/** schaut alle 20 s kurz, wie flüssig die App läuft (z. B. während eines Videoanrufs) */
export function PerfMonitor() {
  const { data } = useStore();
  const quality = data.settings.quality ?? 'auto';
  const intro = useIntroRunning();
  const n = useSharedValue(0);
  const ms = useSharedValue(0);
  useEffect(() => setQuality(quality), [quality]);

  const [measuring, setMeasuring] = useState(false);
  const finish = (fps: number) => {
    setMeasuring(false);
    reportNow(fps);
  };
  const { setActive } = useFrameCallback((f) => {
    'worklet';
    const dt = f.timeSincePreviousFrame;
    // das erste Bild nach dem Einschalten hat keinen Vorgänger
    if (dt === null || dt > 1000) return;
    ms.set(ms.get() + dt);
    n.set(n.get() + 1);
    if (n.get() === FRAMES) scheduleOnRN(finish, (1000 * FRAMES) / ms.get());
  }, false);
  useEffect(() => setActive(measuring), [measuring, setActive]);

  useEffect(() => {
    if (intro || quality !== 'auto') return;
    const measure = () => {
      if (AppState.currentState !== 'active') return;
      n.set(0);
      ms.set(0);
      setMeasuring(true);
    };
    const first = setTimeout(measure, 6000);
    const timer = setInterval(measure, 20000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [intro, quality, n, ms]);
  return null;
}
