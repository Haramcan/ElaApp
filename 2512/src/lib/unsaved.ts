import { usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform } from 'react-native';

/**
 * Fragt nach, bevor Geschriebenes durch Zurückgehen verloren geht.
 * `state` = alles, was man eingeben kann. Vor dem Speichern/Verlassen die zurückgegebene Funktion aufrufen.
 */
export function useUnsaved(title: string, state: unknown): () => void {
  const now = JSON.stringify(state);
  const [first] = useState(now);
  const [off, setOff] = useState(false);
  const disable = usePreventRemove(now !== first && !off, ({ repeat }) => {
    const leave = () => {
      setOff(true);
      repeat();
    };
    if (Platform.OS === 'web') {
      if ((globalThis as { confirm?: (t: string) => boolean }).confirm?.(title)) leave();
      return;
    }
    Alert.alert(title, 'Was du geändert hast, geht dann verloren.', [
      { text: 'Weiter bearbeiten', style: 'cancel' },
      { text: 'Verwerfen', style: 'destructive', onPress: leave },
    ]);
  });
  return () => {
    setOff(true);
    disable();
  };
}
