import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

import type { MemoryKind } from './types';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const KINDS: { value: MemoryKind; label: string; icon: IconName }[] = [
  { value: 'date', label: 'Date', icon: 'heart' },
  { value: 'treffen', label: 'Treffen', icon: 'people' },
  { value: 'besonders', label: 'Besonderer Moment', icon: 'sparkles' },
  { value: 'ausflug', label: 'Ausflug', icon: 'map' },
  { value: 'urlaub', label: 'Urlaub', icon: 'airplane' },
  { value: 'essen', label: 'Essen gehen', icon: 'restaurant' },
  { value: 'alltag', label: 'Alltag', icon: 'sunny' },
];

export function kindInfo(kind: MemoryKind) {
  return KINDS.find((k) => k.value === kind) ?? KINDS[0];
}
