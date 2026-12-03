import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { displayWeight, formatNumber, toKg } from '../lib/calc';
import { completedSets, formatSets, getGymExercise, lastPerformance, suggestNext } from '../lib/gym';
import { useHaptics } from '../lib/platform';
import { useStore } from '../lib/store';
import { radius, useTheme } from '../lib/theme';
import type { GymSession } from '../lib/types';
import { Button, Icon, Row, Txt } from './ui';

/** Gym mode: one exercise, one set, huge buttons – easy to use with sweaty fingers */
export function GymFocus({ session, onSetDone }: { session: GymSession; onSetDone: (logIndex: number, restSec: number) => void }) {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const haptics = useHaptics();
  const wu = state.settings.weightUnit;
  const firstOpen = Math.max(
    0,
    session.exercises.findIndex((l) => l.sets.some((s) => !s.done)),
  );
  const [index, setIndex] = useState(firstOpen);
  const i = Math.min(index, Math.max(0, session.exercises.length - 1));
  const log = session.exercises[i];

  if (!log) {
    return (
      <View style={{ padding: 16, gap: 12 }}>
        <Txt center>Füge zuerst eine Übung hinzu.</Txt>
        <Button title="Übung / Gerät hinzufügen" icon="plus" onPress={() => router.push({ pathname: '/gym/exercises', params: { mode: 'session' } })} />
      </View>
    );
  }

  const ex = getGymExercise(state, log.exerciseId);
  const last = lastPerformance(state, log.exerciseId);
  const lastSets = last ? completedSets(last.log) : [];
  const sug = suggestNext(last?.log, { repsMin: log.repsMin, repsMax: log.repsMax, step: state.settings.gymWeightStep, bodyweight: ex?.bodyweight });
  const setIdx = log.sets.findIndex((s) => !s.done);
  const allDone = setIdx < 0;
  const cur = allDone ? undefined : log.sets[setIdx];
  const prevSet = setIdx > 0 ? log.sets[setIdx - 1] : undefined;
  const weightKg = cur?.weightKg ?? prevSet?.weightKg ?? lastSets[setIdx]?.weightKg ?? sug.weightKg ?? 0;
  const reps = cur?.reps ?? lastSets[setIdx]?.reps ?? sug.reps ?? 10;
  const step = wu === 'lb' ? 5 : state.settings.gymWeightStep;
  const shownW = displayWeight(weightKg ?? 0, wu);

  const patch = (p: { weightKg?: number | null; reps?: number | null; done?: boolean }) =>
    actions.updateActiveLog(log.key, (l) => ({ ...l, sets: l.sets.map((s, j) => (j === setIdx ? { ...s, ...p } : s)) }));

  const changeW = (dir: 1 | -1) => {
    haptics.tap();
    const next = Math.max(0, Math.round((shownW + dir * step) * 100) / 100);
    patch({ weightKg: Math.round(toKg(next, wu) * 100) / 100 });
  };
  const changeR = (dir: 1 | -1) => {
    haptics.tap();
    patch({ reps: Math.max(1, reps + dir) });
  };
  const done = () => {
    patch({ done: true, reps, weightKg: weightKg ?? null });
    haptics.success();
    onSetDone(i, log.restSec ?? state.settings.gymRestSec);
  };

  return (
    <View style={{ padding: 16, gap: 12 }} testID="gym-focus">
      <Row gap={8}>
        <BigBtn icon="chevron-left" small onPress={() => setIndex(Math.max(0, i - 1))} label="Vorherige Übung" disabled={i === 0} testID="focus-prev" />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Txt variant="caption">
            Übung {i + 1} von {session.exercises.length}
          </Txt>
          <Txt variant="h2" center numberOfLines={2}>
            {ex?.name ?? 'Übung'}
          </Txt>
        </View>
        <BigBtn
          icon="chevron-right"
          small
          onPress={() => setIndex(Math.min(session.exercises.length - 1, i + 1))}
          label="Nächste Übung"
          disabled={i >= session.exercises.length - 1}
          testID="focus-next"
        />
      </Row>
      {last ? (
        <Txt variant="small" center>
          Letztes Mal: {formatSets(last.log, (kg) => `${formatNumber(displayWeight(kg, wu), 1)} ${wu}`)}
        </Txt>
      ) : null}
      {state.gym.notes[log.exerciseId] ? (
        <Txt variant="small" center color={colors.primary}>
          Einstellung: {state.gym.notes[log.exerciseId]}
        </Txt>
      ) : null}

      <Row gap={8} justify="center" wrap>
        {log.sets.map((s, j) => (
          <View
            key={j}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: s.done ? colors.primary : colors.cardAlt,
              borderWidth: j === setIdx ? 3 : 0,
              borderColor: colors.primary,
            }}
          >
            <Txt bold color={s.done ? colors.onPrimary : s.warmup ? colors.warning : colors.text}>
              {s.warmup ? 'W' : j + 1}
            </Txt>
          </View>
        ))}
      </Row>

      {allDone ? (
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 20 }}>
          <Icon name="check-circle-outline" size={60} color={colors.primary} />
          <Txt variant="h2">Alle Sätze erledigt</Txt>
          {i < session.exercises.length - 1 ? (
            <Button title="Nächste Übung" icon="arrow-right" onPress={() => setIndex(i + 1)} testID="focus-next-exercise" style={{ minHeight: 64 }} />
          ) : (
            <Txt variant="small">Letzte Übung geschafft – beende das Training oben rechts.</Txt>
          )}
          <Button
            title="+ Noch ein Satz"
            variant="soft"
            onPress={() => actions.updateActiveLog(log.key, (l) => ({ ...l, sets: [...l.sets, { weightKg: l.sets[l.sets.length - 1]?.weightKg ?? null, reps: null, done: false }] }))}
          />
        </View>
      ) : (
        <>
          <BigValue
            label="Gewicht"
            value={ex?.bodyweight && !weightKg ? 'KG' : formatNumber(shownW, 1)}
            unit={ex?.bodyweight ? `${wu} Zusatzgewicht` : wu}
            onMinus={() => changeW(-1)}
            onPlus={() => changeW(1)}
            testID="focus-weight"
          />
          <BigValue label="Wiederholungen" value={String(reps)} unit="Wdh." onMinus={() => changeR(-1)} onPlus={() => changeR(1)} testID="focus-reps" />
          <Pressable
            onPress={done}
            accessibilityRole="button"
            accessibilityLabel={`Satz ${setIdx + 1} fertig`}
            testID="focus-done"
            style={({ pressed }) => ({
              height: 84,
              borderRadius: radius.xl,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 10,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Icon name="check-bold" size={34} color={colors.onPrimary} />
            <Text style={{ color: colors.onPrimary, fontSize: 24, fontWeight: '800' }}>Satz {setIdx + 1} fertig</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function BigBtn({ icon, onPress, label, disabled, small, testID }: { icon: string; onPress: () => void; label: string; disabled?: boolean; small?: boolean; testID?: string }) {
  const { colors } = useTheme();
  const size = small ? 52 : 72;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      hitSlop={8}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.3 : pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={small ? 28 : 38} color={colors.primary} />
    </Pressable>
  );
}

function BigValue({ label, value, unit, onMinus, onPlus, testID }: { label: string; value: string; unit: string; onMinus: () => void; onPlus: () => void; testID: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.xl, padding: 14, gap: 6 }}>
      <Txt variant="label" center>
        {label}
      </Txt>
      <Row justify="space-between">
        <BigBtn icon="minus" onPress={onMinus} label={`${label} verringern`} testID={`${testID}-minus`} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text testID={testID} style={{ color: colors.text, fontSize: 54, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
            {value}
          </Text>
          <Txt variant="small">{unit}</Txt>
        </View>
        <BigBtn icon="plus" onPress={onPlus} label={`${label} erhöhen`} testID={`${testID}-plus`} />
      </Row>
    </View>
  );
}
