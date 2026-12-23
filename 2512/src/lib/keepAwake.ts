import { requireOptionalNativeModule } from 'expo';
import { useEffect } from 'react';
import { Platform } from 'react-native';

type KeepAwake = { activate(tag: string): Promise<void>; deactivate(tag: string): Promise<void> };
// optional: fehlt das Modul in einer älteren installierten Version, bleibt einfach alles wie bisher
const native = Platform.OS === 'web' ? null : requireOptionalNativeModule<KeepAwake>('ExpoKeepAwake');

/** Bildschirm anlassen, solange `on` gilt (z. B. unterwegs mit dem Kompass) */
export function useScreenOn(on: boolean, tag: string) {
  useEffect(() => {
    if (!on || !native) return;
    native.activate(tag).catch(() => {});
    return () => {
      native.deactivate(tag).catch(() => {});
    };
  }, [on, tag]);
}
