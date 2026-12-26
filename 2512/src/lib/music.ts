import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { audioUri } from './storage';
import type { Track } from './types';

/**
 * Background music: plays the playlist quietly while the app is open.
 * Fades in and out, goes quieter while a voice note plays, pauses when the app is left.
 */
type Listener = (s: MusicState) => void;
export interface MusicState {
  playing: boolean;
  track?: Track;
}

let player: AudioPlayer | null = null;
let list: Track[] = [];
let index = 0;
let enabled = false;
let target = 0.35;
let duck = false;
let away = false;
/** während einer Sprachaufnahme ganz still */
let recording = false;
/** eine Story mit eigener Musik läuft */
let story = false;
let level = 0;
let fadeTimer: ReturnType<typeof setInterval> | null = null;
let current: Track | undefined;
const listeners = new Set<Listener>();

const state = (): MusicState => ({ playing: !!player?.playing, track: current });
const emit = () => listeners.forEach((l) => l(state()));
export function subscribeMusic(l: Listener) {
  listeners.add(l);
  l(state());
  return () => {
    listeners.delete(l);
  };
}

/**
 * The slider position (0–1) is not the loudness we hear: ears work logarithmically.
 * A cubic curve makes the left end really whisper-quiet and the right end full volume.
 */
export const loudness = (slider: number) => (slider <= 0.005 ? 0 : Math.min(1, Math.pow(slider, 3)));

const wanted = () => (enabled && !away && !recording && !story && list.length ? (duck ? target * 0.25 : target) : 0);

/** smoothly moves the volume to where it should be; pauses at 0 */
function fade() {
  if (fadeTimer) clearInterval(fadeTimer);
  fadeTimer = setInterval(() => {
    const goal = wanted();
    level += (goal - level) * 0.25 + Math.sign(goal - level) * Math.min(Math.abs(goal - level), 0.002);
    if (player) {
      try {
        player.volume = level;
        if (level <= 0.001 && goal === 0 && player.playing) player.pause();
      } catch {
        // ignore
      }
    }
    emit();
    if (Math.abs(goal - level) < 0.0005) {
      level = goal;
      if (fadeTimer) clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }, 60);
}

function load(i: number) {
  if (!list.length) return;
  index = ((i % list.length) + list.length) % list.length;
  current = list[index];
  try {
    if (!player) {
      player = createAudioPlayer(audioUri(current.file));
      player.addListener('playbackStatusUpdate', (s) => {
        if (s.didJustFinish) next();
      });
    } else {
      player.replace(audioUri(current.file));
    }
    player.volume = level;
    if (wanted() > 0) player.play();
  } catch {
    // a broken file – try the next one later
  }
  emit();
}

function ensurePlaying() {
  if (!enabled || away || !list.length) {
    fade();
    return;
  }
  if (!player || !current || !list.some((t) => t.id === current!.id)) load(0);
  else if (!player.playing) {
    try {
      player.play();
    } catch {
      // ignore
    }
  }
  fade();
}

export function next() {
  if (!list.length) return;
  load(index + 1);
}

export function previous() {
  if (!list.length) return;
  load(index - 1);
}

/** play a specific song now */
export function playTrack(id: string) {
  const i = list.findIndex((t) => t.id === id);
  if (i >= 0) load(i);
  ensurePlaying();
}

/** called by the host with the current settings and songs */
export function configureMusic(o: { enabled: boolean; volume: number; tracks: Track[]; shuffle: boolean }) {
  const ids = (l: Track[]) => l.map((t) => t.id).sort().join(',');
  if (ids(o.tracks) !== ids(list)) {
    list = o.shuffle ? [...o.tracks].sort(() => Math.random() - 0.5) : o.tracks;
    if (current && !list.some((t) => t.id === current!.id)) current = undefined;
  }
  enabled = o.enabled;
  target = loudness(o.volume);
  ensurePlaying();
}

/** live preview while the slider is dragged */
export function previewVolume(slider: number) {
  target = loudness(slider);
  ensurePlaying();
}

/** quieter while something else speaks (voice notes, videos) */
/** Musik während einer Aufnahme stumm schalten (sonst landet sie mit auf der Sprachnachricht) */
export function muteForRecording(on: boolean) {
  recording = on;
  fade();
}

let aloudTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * iPhone auf lautlos: was man bewusst abspielt (Sprachnachricht, Story-Lied), soll trotzdem zu hören sein.
 * Danach gilt der Schalter wieder. `mixWithOthers`, damit ein laufendes Gespräch nicht gestört wird.
 */
export function hearAloud(on: boolean) {
  if (aloudTimer) clearTimeout(aloudTimer);
  aloudTimer = null;
  const set = (playsInSilentMode: boolean) => {
    if (!recording) setAudioModeAsync({ playsInSilentMode, interruptionMode: 'mixWithOthers' }).catch(() => {});
  };
  if (on) set(true);
  else aloudTimer = setTimeout(() => set(false), 500);
}

/** Hintergrundmusik aus, solange eine Story ihr eigenes Lied spielt */
export function muteForStory(on: boolean) {
  story = on;
  hearAloud(on);
  if (on) fade();
  else ensurePlaying();
}

export function duckMusic(on: boolean) {
  duck = on;
  fade();
}

/** app went to the background / came back */
export function setAppAway(on: boolean) {
  away = on;
  ensurePlaying();
}
