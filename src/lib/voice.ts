import * as Speech from 'expo-speech';

/** Speaks a short German cue (no-op when disabled or unavailable) */
export function say(text: string, enabled: boolean) {
  if (!enabled) return;
  try {
    Speech.stop().catch(() => {});
    Speech.speak(text, { language: 'de-DE', rate: 1.0 });
  } catch {
    // speech not available
  }
}
