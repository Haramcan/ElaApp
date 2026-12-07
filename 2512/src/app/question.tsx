import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Txt } from '../components/ui';
import { dateKey, formatShort } from '../lib/date';
import { questionFor, randomQuestion } from '../lib/questions';
import { PageBackground } from '../components/Background';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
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
    <View style={{ flex: 1 }}>
    <PageBackground page="question" />
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: colors.card, borderRadius: radius.xl, padding: 24, gap: 12 }}>
        <Text style={{ color: colors.primary, fontFamily: font.sansMedium, letterSpacing: 1.4, fontSize: 11.5 }}>FRAGE DES TAGES · {formatShort(today).toUpperCase()}</Text>
        <Text style={{ color: colors.text, fontSize: 27, fontFamily: font.serif, lineHeight: 34, letterSpacing: -0.3 }}>{question}</Text>
        {!entry?.a && !entry?.b ? (
          <Pressable onPress={shuffle} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}>
            <Ionicons name="shuffle" size={14} color={colors.muted} />
            <Text style={{ color: colors.muted, fontFamily: font.sansMedium }}>Andere Frage</Text>
          </Pressable>
        ) : null}
      </View>

      {both ? (
        <View style={{ gap: 10 }}>
          <Txt variant="label">Eure Antworten</Txt>
          {(['a', 'b'] as Person[]).map((p) => (
            <Card key={p} style={{ gap: 4, borderLeftWidth: 2, borderLeftColor: p === 'a' ? colors.primary : colors.faint }}>
              <Txt variant="label">{people[p]}</Txt>
              <Txt variant="quote">„{entry![p]}“</Txt>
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
                  <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontFamily: font.sansSemi, fontSize: 16 }}>{people[p]}</Text>
                  {!active ? (
                    <Pressable onPress={() => { setWho(p); setDraft(''); }}>
                      <Text style={{ color: colors.primary, fontFamily: font.sansSemi }}>{done ? 'Ändern' : 'Antworten'}</Text>
                    </Pressable>
                  ) : null}
                </View>
                {done && !active ? <Txt variant="small">Beantwortet – wird aufgedeckt, wenn beide fertig sind.</Txt> : null}
                {active ? (
                  <>
                    <TextInput autoFocus value={draft} onChangeText={setDraft} multiline placeholder="Deine Antwort …" placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, color: colors.text, fontSize: 16, minHeight: 90, textAlignVertical: 'top', backgroundColor: colors.bg, borderRadius: radius.sm, padding: 10 }} />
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
              <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 18, lineHeight: 24 }}>{a.question}</Text>
              {(['a', 'b'] as Person[]).map((p) => (a[p] ? (
                <Text key={p} style={{ fontFamily: font.sans, color: colors.text, fontSize: 14.5 }}>
                  <Text style={{ color: p === 'a' ? colors.primary : colors.muted, fontFamily: font.sansSemi }}>{people[p]}: </Text>
                  {a[p]}
                </Text>
              ) : null))}
            </Card>
          ))}
        </View>
      ) : null}
    </ScrollView>
    </View>
  );
}
