import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../components/DatePicker';
import { TimeField } from '../components/TimeField';
import { Button, Txt } from '../components/ui';
import { dateKey } from '../lib/date';
import { cue } from '../lib/feedback';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';

/** wann und wo ihr euch das nächste Mal seht */
export default function ReunionScreen() {
  const { data, setReunion } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const old = data.reunion?.date ? data.reunion : undefined;
  const [date, setDate] = useState<string | undefined>(old?.date);
  const [time, setTime] = useState<string | undefined>(old?.time);
  const [place, setPlace] = useState(old?.place ?? '');
  const past = !!date && date < dateKey();

  const save = () => {
    if (!date) return;
    setReunion({ date, time, place: place.trim() || undefined });
    cue('chime', 'success');
    router.back();
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Txt variant="small">Der Countdown erscheint auf der Startseite – bei euch beiden, sobald ihr abgeglichen habt.</Txt>
      <DateField label="Wann?" value={date} onChange={setDate} />
      {past ? <Txt variant="small" color={colors.danger}>Das Datum liegt in der Vergangenheit.</Txt> : null}
      <TimeField value={time} onChange={setTime} />
      <View style={{ gap: 6 }}>
        <Txt variant="label">Wo? (optional)</Txt>
        <TextInput
          value={place}
          onChangeText={setPlace}
          placeholder="z. B. bei dir, Hauptbahnhof"
          placeholderTextColor={colors.faint}
          style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 13, color: colors.text, fontFamily: font.sans, fontSize: 16 }}
        />
      </View>
      <Button title="Speichern" icon="heart-outline" disabled={!date || past} onPress={save} />
      {old ? (
        <Button
          title="Countdown entfernen"
          variant="ghost"
          onPress={() => {
            setReunion(null);
            router.back();
          }}
        />
      ) : null}
    </ScrollView>
  );
}
