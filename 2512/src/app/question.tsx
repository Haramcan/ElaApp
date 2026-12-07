import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Txt } from '../components/ui';
import { dateKey, formatShort } from '../lib/date';
import { questionFor, randomQuestion } from '../lib/questions';
import { usePeople, useStore } from '../lib/store';
import { radius, useTheme } from '../lib/theme';
import type { Person } from '../lib/types';

export default function QuestionOfTheDay() {
  const { data, setAnswer } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const today = dateKey();
  const entry = data.answers.find((a) => a.date === today);
  const question = entry?.question ?? questionFor(today);
  const [who, setWho] = useState<Person | null>(null);
  const [draft, setDraft] = useState('');
  const both = !!(entry?.a && entry?.b);
  const past = useMemo(() => data.answers.filter((a) => a.date !== today && (a.a || a.b)).sort((x, y) => (x.date < y.date ? 1 : -1)), [data.answers, today]);

  const save = () => {
    if (!who || !draft.trim()) return;
    setAnswer(today, question, who, draft);
    setWho(null);
    setDraft('');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const shuffle = () => {
    setAnswer(today, randomQuestion(data.answers.map((a) => a.question)), 'a', '');
    setWho(null);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: 22, gap: 10 }}>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontWeight: '700', letterSpacing: 0.6, fontSize: 12.5 }}>FRAGE DES TAGES · {formatShort(today).toUpperCase()}</Text>
        <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800', lineHeight: 31 }}>{question}</Text>
        {!entry?.a && !entry?.b ? (
          <Pressable onPress={shuffle} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}>
            <Ionicons name="shuffle" size={15} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700' }}>Andere Frage</Text>
          </Pressable>
        ) : null}
      </View>

      {both ? (
        <View style={{ gap: 10 }}>
          <Txt variant="label">Eure Antworten</Txt>
          {(['a', 'b'] as Person[]).map((p) => (
            <Card key={p} style={{ gap: 4, borderLeftWidth: 4, borderLeftColor: p === 'a' ? colors.primary : colors.text }}>
              <Txt variant="label">{people[p]}</Txt>
              <Txt>{entry![p]}</Txt>
            </Card>
          ))}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <Txt variant="small">Jeder antwortet für sich – die Antworten werden erst aufgedeckt, wenn ihr beide geantwortet habt.</Txt>
          {(['a', 'b'] as Person[]).map((p) => {
            const done = !!entry?.[p];
            const active = who === p;
            return (
              <Card key={p} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Ionicons name={done ? 'checkmark-circle' : 'person-circle-outline'} size={26} color={done ? colors.primary : colors.muted} />
                  <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontWeight: '700', fontSize: 16 }}>{people[p]}</Text>
                  {!active ? (
                    <Pressable onPress={() => { setWho(p); setDraft(''); }}>
                      <Text style={{ color: colors.primary, fontWeight: '700' }}>{done ? 'Ändern' : 'Antworten'}</Text>
                    </Pressable>
                  ) : null}
                </View>
                {done && !active ? <Txt variant="small">Beantwortet 🤫 – wird aufgedeckt, wenn beide fertig sind.</Txt> : null}
                {active ? (
                  <>
                    <TextInput autoFocus value={draft} onChangeText={setDraft} multiline placeholder="Deine Antwort …" placeholderTextColor={colors.muted} style={{ color: colors.text, fontSize: 16, minHeight: 90, textAlignVertical: 'top', backgroundColor: colors.bg, borderRadius: radius.sm, padding: 10 }} />
                    <Button title="Antwort speichern" icon="lock-closed" onPress={save} disabled={!draft.trim()} />
                  </>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}

      {past.length ? (
        <View style={{ gap: 10 }}>
          <Txt variant="label">Frühere Fragen · {past.length}</Txt>
          {past.map((a) => (
            <Card key={a.date} style={{ gap: 8 }}>
              <Txt variant="small">{formatShort(a.date)}</Txt>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5 }}>{a.question}</Text>
              {(['a', 'b'] as Person[]).map((p) => (a[p] ? (
                <Text key={p} style={{ color: colors.text, fontSize: 14.5 }}>
                  <Text style={{ color: p === 'a' ? colors.primary : colors.muted, fontWeight: '700' }}>{people[p]}: </Text>
                  {a[p]}
                </Text>
              ) : null))}
            </Card>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
