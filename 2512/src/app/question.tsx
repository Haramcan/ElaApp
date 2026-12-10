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
  const { data, setAnswer, updateSettings } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const today = dateKey();
  const entry = data.answers.find((a) => a.date === today);
  const question = entry?.question ?? questionFor(today);
  const me = data.settings.me;
  const partner: Person | undefined = me ? (me === 'a' ? 'b' : 'a') : undefined;
  const [who, setWho] = useState<Person | null>(null);
  const [draft, setDraft] = useState('');
  const both = !!(entry?.a && entry?.b);
  const past = useMemo(() => data.answers.filter((a) => a.date !== today && (a.a || a.b)).sort((x, y) => (x.date < y.date ? 1 : -1)), [data.answers, today]);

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
      ) : !me || !partner ? (
        <Card style={{ gap: 12 }}>
          <Txt variant="h2">Wer bist du?</Txt>
          <Txt variant="small">Jeder beantwortet die Frage auf seinem eigenen Handy. Die Antwort des anderen siehst du erst, wenn ihr beide geantwortet und abgeglichen habt.</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(['a', 'b'] as Person[]).map((p) => (
              <Button key={p} title={`Ich bin ${people[p]}`} variant="secondary" onPress={() => updateSettings({ me: p })} style={{ flex: 1 }} />
            ))}
          </View>
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name={entry?.[me] ? 'checkmark-circle' : 'create-outline'} size={24} color={entry?.[me] ? colors.primary : colors.muted} />
              <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontFamily: font.sansSemi, fontSize: 16 }}>Deine Antwort</Text>
              {who !== me && entry?.[me] ? (
                <Pressable onPress={() => { setWho(me); setDraft(entry?.[me] ?? ''); }} hitSlop={8}>
                  <Text style={{ color: colors.primary, fontFamily: font.sansSemi }}>Ändern</Text>
                </Pressable>
              ) : null}
            </View>
            {entry?.[me] && who !== me ? <Txt variant="quote">„{entry[me]}“</Txt> : (
              <>
                <TextInput value={draft} onChangeText={setDraft} onFocus={() => setWho(me)} multiline placeholder="Deine Antwort …" placeholderTextColor={colors.muted} style={{ fontFamily: font.sans, color: colors.text, fontSize: 16, minHeight: 90, textAlignVertical: 'top', backgroundColor: colors.bg, borderRadius: radius.sm, padding: 10 }} />
                <Button title="Antwort speichern" icon="lock-closed" onPress={() => { setWho(me); if (draft.trim()) { setAnswer(today, question, me, draft); setWho(null); setDraft(''); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } }} disabled={!draft.trim()} />
              </>
            )}
          </Card>
          <Card style={{ gap: 6, flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name={entry?.[partner] ? 'lock-closed' : 'hourglass-outline'} size={22} color={entry?.[partner] ? colors.primary : colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 15.5 }}>{people[partner]}</Text>
              <Txt variant="small">
                {entry?.[partner]
                  ? 'Hat schon geantwortet – antworte auch, dann wird die Antwort aufgedeckt.'
                  : entry?.[me]
                    ? `Wartet auf ${people[partner]}s Antwort. Sie erscheint nach dem nächsten Abgleich.`
                    : `Hat noch nicht geantwortet (oder ihr habt noch nicht abgeglichen).`}
              </Txt>
            </View>
          </Card>
          <Pressable onPress={() => updateSettings({ me: partner })} hitSlop={6} style={{ alignSelf: 'center' }}>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Du bist nicht {people[me]}? Tippen zum Wechseln</Text>
          </Pressable>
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
