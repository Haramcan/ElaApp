import { useCallback, useEffect, useRef } from 'react';

/** höchstens so lange wird auf Fotos und den Aufbau der App gewartet (ms) */
const WAIT_IMAGES = 2500;
const WAIT_SETTLE = 1500;

/**
 * Startet die Animation erst, wenn alle Bilder da sind und die App dahinter fertig aufgebaut ist –
 * sonst müsste das Handy beides gleichzeitig schaffen und die ersten Sekunden würden ruckeln.
 * Gibt die Funktion zurück, die jedes fertige Bild einmal aufruft.
 */
export function useCalmStart(images: number, start: () => void): () => void {
  const missing = useRef(images);
  const settling = useRef(false);
  const settle = useCallback(() => {
    if (settling.current) return;
    settling.current = true;
    const from = performance.now();
    let last = from;
    let smooth = 0;
    const look = () => {
      const now = performance.now();
      smooth = now - last < 40 ? smooth + 1 : 0;
      last = now;
      if (smooth >= 5 || now - from > WAIT_SETTLE) start();
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, [start]);
  useEffect(() => {
    const timer = setTimeout(settle, images ? WAIT_IMAGES : 0);
    return () => clearTimeout(timer);
  }, [settle, images]);
  return useCallback(() => {
    if (--missing.current <= 0) settle();
  }, [settle]);
}
