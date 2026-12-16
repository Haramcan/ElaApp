import type { Letter, LetterMood, Person } from './types';

export interface MoodInfo {
  v: LetterMood;
  /** "Öffne mich, wenn …" */
  when: string;
  emoji: string;
  /** envelope paper + seal */
  paper: string;
  seal: string;
}

export const MOODS: MoodInfo[] = [
  { v: 'traurig', when: 'du traurig bist', emoji: '🌧️', paper: '#e6ecf4', seal: '#5b7aa6' },
  { v: 'vermisst', when: 'du mich vermisst', emoji: '🫶', paper: '#f6e3e6', seal: '#c25b6a' },
  { v: 'schlafen', when: 'du nicht schlafen kannst', emoji: '🌙', paper: '#e6e2f2', seal: '#6b5ca5' },
  { v: 'streit', when: 'wir uns gestritten haben', emoji: '🤍', paper: '#efece6', seal: '#8a7f72' },
  { v: 'schlecht', when: 'du einen schlechten Tag hattest', emoji: '☁️', paper: '#e9eef0', seal: '#6f8791' },
  { v: 'gluecklich', when: 'du glücklich bist', emoji: '☀️', paper: '#fbf0d9', seal: '#d39a2c' },
  { v: 'mut', when: 'du Mut brauchst', emoji: '💪', paper: '#e4f0e6', seal: '#4f8a5f' },
  { v: 'lachen', when: 'du lachen willst', emoji: '😄', paper: '#fde8d8', seal: '#d9774a' },
  { v: 'eigen', when: '…', emoji: '💌', paper: '#f3e9e1', seal: '#a8614f' },
];

export const moodOf = (l: Pick<Letter, 'mood'>): MoodInfo => MOODS.find((m) => m.v === l.mood) ?? MOODS[MOODS.length - 1];

/** the label after "Öffne mich, wenn" */
export const whenOf = (l: Pick<Letter, 'mood' | 'when'>): string => (l.mood === 'eigen' ? l.when?.trim() || '…' : moodOf(l).when);

/** letters this phone may open (written for me) and letters I wrote */
export function lettersFor(list: Letter[] | undefined, me: Person | undefined) {
  const all = (list ?? []).filter((l) => l.text.trim());
  if (!me) return { forMe: all, fromMe: [] as Letter[] };
  return { forMe: all.filter((l) => l.to === me), fromMe: all.filter((l) => l.from === me) };
}
