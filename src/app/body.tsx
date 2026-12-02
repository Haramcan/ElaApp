import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { LineChart } from '../components/charts';
import { useToast } from '../components/Toast';
import { Button, Card, Chip, Divider, EmptyState, IconButton, ListItem, NumberInput, Row, Screen, SectionHeader, Txt } from '../components/ui';
import { formatNumber } from '../lib/calc';
import { formatDayLabel, formatShortDate } from '../lib/date';
import { useToday } from '../lib/hooks';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Measurement } from '../lib/types';

type Key = 'waist' | 'hips' | 'chest' | 'arm' | 'thigh' | 'neck' | 'bodyFat';

const FIELDS: { key: Key; label: string; unit: string; hint: string }[] = [
  { key: 'waist', label: 'Taille', unit: 'cm', hint: 'Auf Höhe des Bauchnabels' },
  { key: 'hips', label: 'Hüfte', unit: 'cm', hint: 'Breiteste Stelle am Po' },
  { key: 'chest', label: 'Brust', unit: 'cm', hint: 'Auf Höhe der Brustwarzen' },
  { key: 'arm', label: 'Oberarm', unit: 'cm', hint: 'Dickste Stelle, entspannt' },
  { key: 'thigh', label: 'Oberschenkel', unit: 'cm', hint: 'Dickste Stelle' },
  { key: 'neck', label: 'Hals', unit: 'cm', hint: 'Unter dem Kehlkopf' },
  { key: 'bodyFat', label: 'Körperfett', unit: '%', hint: 'z. B. von der Waage' },
];

export default function Body() {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const toast = useToast();
  const today = useToday();
  const existing = state.measurements.find((m) => m.date === today);
  const [values, setValues] = useState<Partial<Record<Key, number | null>>>(() => {
    const v: Partial<Record<Key, number | null>> = {};
    for (const f of FIELDS) v[f.key] = existing?.[f.key] ?? null;
    return v;
  });
  const [chartKey, setChartKey] = useState<Key>('waist');
  const sorted = useMemo(() => [...state.measurements].sort((a, b) => (a.date < b.date ? -1 : 1)), [state.measurements]);
  const chart = sorted.filter((m) => m[chartKey] != null).map((m) => ({ label: formatShortDate(m.date), value: m[chartKey] as number }));
  const first = chart[0]?.value;
  const last = chart[chart.length - 1]?.value;
  const hasAny = FIELDS.some((f) => values[f.key] != null);
  const unit = FIELDS.find((f) => f.key === chartKey)?.unit ?? 'cm';

  const save = () => {
    const m: Omit<Measurement, 'id' | 'createdAt'> = { date: today };
    for (const f of FIELDS) if (values[f.key] != null) m[f.key] = values[f.key] as number;
    actions.addMeasurement(m);
    toast({ message: 'Maße gespeichert', icon: 'tape-measure' });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['bottom']}>
        <Txt variant="small">Maße zeigen Fortschritt, den die Waage nicht sieht – z. B. weniger Bauch bei gleichem Gewicht. Am besten alle 2 Wochen morgens messen.</Txt>
        <Card style={{ gap: 10 }}>
          <Txt variant="h3">Heute messen</Txt>
          {[0, 2, 4, 6].map((i) => (
            <Row key={i} gap={10}>
              {FIELDS.slice(i, i + 2).map((f) => (
                <NumberInput
                  key={f.key}
                  style={{ flex: 1 }}
                  label={f.label}
                  suffix={f.unit}
                  value={values[f.key] ?? null}
                  onChange={(v) => setValues({ ...values, [f.key]: v })}
                  min={f.key === 'bodyFat' ? 3 : 10}
                  max={f.key === 'bodyFat' ? 70 : 250}
                  testID={`body-${f.key}`}
                />
              ))}
              {FIELDS.slice(i, i + 2).length === 1 ? <View style={{ flex: 1 }} /> : null}
            </Row>
          ))}
          <Button title={existing ? 'Heutige Maße aktualisieren' : 'Speichern'} icon="content-save" onPress={save} disabled={!hasAny} testID="body-save" />
        </Card>

        <SectionHeader title="Verlauf" />
        <Row gap={6} wrap>
          {FIELDS.map((f) => (
            <Chip key={f.key} label={f.label} selected={chartKey === f.key} onPress={() => setChartKey(f.key)} />
          ))}
        </Row>
        <Card style={{ gap: 6 }}>
          {chart.length >= 2 ? (
            <>
              <LineChart data={chart} unit={unit} />
              {first != null && last != null ? (
                <Txt variant="small" center color={last <= first ? colors.success : colors.warning}>
                  Veränderung: {last - first > 0 ? '+' : ''}
                  {formatNumber(last - first, 1)} {unit} seit {chart[0].label}
                </Txt>
              ) : null}
            </>
          ) : (
            <Txt variant="small" center style={{ paddingVertical: 16 }}>
              Nach zwei Messungen siehst du hier den Verlauf.
            </Txt>
          )}
        </Card>

        {sorted.length === 0 ? (
          <EmptyState icon="tape-measure" title="Noch keine Maße" />
        ) : (
          <Card padded={false} style={{ paddingHorizontal: 14 }}>
            {[...sorted].reverse().map((m, i) => (
              <View key={m.id}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  title={formatDayLabel(m.date, today)}
                  subtitle={FIELDS.filter((f) => m[f.key] != null)
                    .map((f) => `${f.label} ${formatNumber(m[f.key] as number, 1)} ${f.unit}`)
                    .join(' · ')}
                  right={<IconButton icon="delete-outline" size={18} color={colors.muted} label="Löschen" onPress={() => actions.removeMeasurement(m.id)} />}
                />
              </View>
            ))}
          </Card>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
