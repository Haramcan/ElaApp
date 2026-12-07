import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Txt } from '../components/ui';
import { makePhotobook } from '../lib/photobook';
import { memoriesIn, type Scope } from '../lib/selection';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';

export default function Photobook() {
  const { data } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const years = useMemo(() => [...new Set(data.memories.map((m) => Number(m.date.slice(0, 4))))].sort((a, b) => b - a), [data.memories]);
  const [scope, setScope] = useState<Scope>(years[0] ? { kind: 'year', year: years[0] } : { kind: 'all' });
  const [busy, setBusy] = useState('');
  const list = useMemo(() => memoriesIn(data, scope), [data, scope]);
  const names = data.settings.person1 && data.settings.person2 ? `${people.a} & ${people.b}` : '';

  const options: { label: string; s: Scope }[] = [
    ...years.map((y) => ({ label: String(y), s: { kind: 'year', year: y } as Scope })),
    { label: 'Favoriten', s: { kind: 'fav' } },
    { label: 'Alles', s: { kind: 'all' } },
  ];
  const same = (a: Scope, b: Scope) => JSON.stringify(a) === JSON.stringify(b);
  const title = scope.kind === 'year' ? `Unser ${scope.year}` : scope.kind === 'fav' ? 'Unsere schönsten Momente' : 'Unsere Geschichte';

  const create = async () => {
    try {
      setBusy('Wird vorbereitet …');
      await makePhotobook(list, { title, subtitle: names || '2512', names: people, accent: colors.primary, onProgress: (d, t) => setBusy(`Seite ${d + 1} von ${t + 1} …`) });
    } catch (e) {
      Alert.alert('Fotobuch', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 24, paddingBottom: insets.bottom + 40 }}>
      <Txt variant="small">Eure Erinnerungen als gestaltetes PDF im A4-Format: Titelseite, dann pro Erinnerung eine Seite mit Fotos, Notiz und euren Sichtweisen. Zum Drucken, Verschicken oder als Geschenk.</Txt>
      <View style={{ gap: 10 }}>
        <Txt variant="label">Was soll rein?</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {options.map((op) => {
            const on = same(op.s, scope);
            return (
              <Pressable key={op.label} onPress={() => setScope(op.s)} style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: on ? colors.text : 'transparent', borderWidth: 1, borderColor: on ? colors.text : colors.border }}>
                <Text style={{ color: on ? colors.bg : colors.text, fontFamily: font.sansMedium }}>{op.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 22, alignItems: 'center', gap: 6 }}>
        <Ionicons name="book-outline" size={30} color={colors.muted} />
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 26, textAlign: 'center' }}>{title}</Text>
        <Txt variant="small">{list.length} Erinnerungen · etwa {list.length + 1} Seiten</Txt>
      </View>
      <Button title={busy || 'Fotobuch erstellen'} icon="document-outline" loading={!!busy} disabled={!list.length || !!busy || Platform.OS === 'web'} onPress={() => void create()} />
      {Platform.OS === 'web' ? <Txt variant="small" style={{ textAlign: 'center' }}>Das Fotobuch geht nur in der App auf dem Handy.</Txt> : <Txt variant="small" style={{ textAlign: 'center' }}>Bei vielen Fotos kann das einen Moment dauern.</Txt>}
    </ScrollView>
  );
}
