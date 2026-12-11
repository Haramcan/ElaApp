import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** little UI sounds (made for 2512, all very short and soft) */
const SOUNDS = {
  tick: require('../../assets/sounds/tick.wav'),
  pop: require('../../assets/sounds/pop.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  close: require('../../assets/sounds/close.wav'),
  page: require('../../assets/sounds/page.wav'),
  heart: require('../../assets/sounds/heart.wav'),
  plus: require('../../assets/sounds/plus.wav'),
} as const;
export type SoundName = keyof typeof SOUNDS;
type Feel = 'select' | 'light' | 'medium' | 'soft' | 'success';

const prefs = { sounds: true, haptics: true, volume: 0.5 };
/** kept in sync with the settings by AppEffects */
export function setFeedbackPrefs(p: { sounds?: boolean; haptics?: boolean; soundVolume?: number }) {
  prefs.sounds = p.sounds !== false;
  prefs.haptics = p.haptics !== false;
  prefs.volume = p.soundVolume ?? 0.5;
}

const players = new Map<SoundName, AudioPlayer>();
function player(name: SoundName): AudioPlayer | null {
  try {
    let p = players.get(name);
    if (!p) {
      p = createAudioPlayer(SOUNDS[name]);
      players.set(name, p);
    }
    return p;
  } catch {
    return null;
  }
}

export function sound(name: SoundName) {
  if (!prefs.sounds) return;
  const p = player(name);
  if (!p) return;
  try {
    p.volume = prefs.volume;
    void p.seekTo(0).then(() => p.play()).catch(() => p.play());
  } catch {
    // never let a sound break a tap
  }
}

export function feel(kind: Feel) {
  if (!prefs.haptics || Platform.OS === 'web') return;
  const run =
    kind === 'select'
      ? Haptics.selectionAsync()
      : kind === 'success'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : kind === 'soft' ? Haptics.ImpactFeedbackStyle.Soft : Haptics.ImpactFeedbackStyle.Light);
  void run.catch(() => {});
}

/** sound + touch together */
export function cue(s: SoundName, f: Feel = 'select') {
  feel(f);
  sound(s);
}
