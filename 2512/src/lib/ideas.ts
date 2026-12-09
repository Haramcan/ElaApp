import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

import type { BucketList, MemoryKind } from './types';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const LISTS: { value: BucketList; label: string; icon: IconName; kind: MemoryKind; placeholder: string; hint: string; random: string; empty: string }[] = [
  { value: 'dates', label: 'Date-Ideen', icon: 'heart', kind: 'date', placeholder: 'z. B. Eislaufen gehen', hint: 'Alles, was ihr mal zusammen machen wollt.', random: 'Was machen wir heute?', empty: 'Noch keine Date-Ideen' },
  { value: 'reisen', label: 'Reiseziele', icon: 'airplane', kind: 'urlaub', placeholder: 'z. B. Lissabon, Portugal', hint: 'Länder und Städte, die ihr zusammen sehen wollt.', random: 'Wohin geht die nächste Reise?', empty: 'Noch keine Reiseziele' },
  { value: 'orte', label: 'Wunschorte', icon: 'location', kind: 'ausflug', placeholder: 'z. B. Rooftop-Bar am Hafen', hint: 'Cafés, Restaurants, Aussichtspunkte & Orte in der Nähe.', random: 'Wo gehen wir als Nächstes hin?', empty: 'Noch keine Wunschorte' },
];

export function listInfo(list: BucketList | undefined) {
  return LISTS.find((l) => l.value === (list ?? 'dates')) ?? LISTS[0];
}

/** built-in suggestions per list */
export const SUGGESTIONS: Record<BucketList, { text: string; kind: MemoryKind }[]> = {
  dates: [
    { text: 'Picknick im Park mit selbstgemachtem Essen', kind: 'date' },
    { text: 'Sonnenaufgang anschauen', kind: 'besonders' },
    { text: 'Zusammen kochen – ein Gericht, das keiner kennt', kind: 'date' },
    { text: 'Kino unter freiem Himmel', kind: 'date' },
    { text: 'Fotoautomat-Fotos machen', kind: 'besonders' },
    { text: 'Neues Restaurant ausprobieren – jeder wählt blind', kind: 'essen' },
    { text: 'Spieleabend mit Snacks', kind: 'alltag' },
    { text: 'Sterne gucken mit Decke und Tee', kind: 'date' },
    { text: 'Töpfern oder Malkurs zusammen', kind: 'date' },
    { text: 'Frühstück im Bett', kind: 'alltag' },
    { text: 'Escape Room', kind: 'date' },
    { text: 'Brief an unser Zukunfts-Ich schreiben', kind: 'besonders' },
  ],
  reisen: [
    { text: 'Paris – Eiffelturm bei Nacht', kind: 'urlaub' },
    { text: 'Rom & Amalfiküste', kind: 'urlaub' },
    { text: 'Lissabon & Porto', kind: 'urlaub' },
    { text: 'Santorini', kind: 'urlaub' },
    { text: 'Kappadokien – Heißluftballon', kind: 'urlaub' },
    { text: 'Nordlichter in Norwegen', kind: 'urlaub' },
    { text: 'Bali', kind: 'urlaub' },
    { text: 'Tokio', kind: 'urlaub' },
    { text: 'New York im Winter', kind: 'urlaub' },
    { text: 'Roadtrip durch Kroatien', kind: 'urlaub' },
  ],
  orte: [
    { text: 'Rooftop-Bar mit Aussicht', kind: 'ausflug' },
    { text: 'Botanischer Garten', kind: 'ausflug' },
    { text: 'Freizeitpark', kind: 'ausflug' },
    { text: 'Therme / Spa-Tag', kind: 'ausflug' },
    { text: 'Aussichtsturm zum Sonnenuntergang', kind: 'besonders' },
    { text: 'Flohmarkt am Sonntag', kind: 'ausflug' },
    { text: 'Zoo oder Aquarium', kind: 'ausflug' },
    { text: 'Gemütliches Café mit Kuchen', kind: 'essen' },
  ],
};

export const PACKING_DEFAULTS = [
  'Ausweis / Reisepass',
  'Tickets & Buchungen',
  'Ladekabel & Powerbank',
  'Kopfhörer',
  'Zahnbürste & Kosmetik',
  'Medikamente',
  'Sonnencreme / Sonnenbrille',
  'Bequeme Schuhe',
  'Regenjacke',
  'Adapter (Steckdose)',
  'Bargeld & Karte',
  'Kamera / Speicherplatz',
];

export function euro(n: number): string {
  const cents = Math.round(n * 100) % 100 !== 0;
  return `${n.toLocaleString('de-DE', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })} €`;
}
