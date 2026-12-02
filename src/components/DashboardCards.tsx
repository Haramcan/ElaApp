import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';

import { cycleStatus, PHASE_INFO } from '../lib/cycle';
import { DRINK_PRESETS, weeklyStandardDrinks } from '../lib/drinks';
import { BUILTIN_FOODS } from '../lib/foods';
import { formatNumber } from '../lib/calc';
import { useHaptics } from '../lib/platform';
import { mealForNow } from '../lib/selectors';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { Button, Card, Icon, ProgressBar, Row, Txt } from './ui';

export function SupplementsCard({ date }: { date: string }) {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const haptics = useHaptics();
  const list = state.supplements.filter((s) => s.enabled);
  const taken = state.suppLog[date] ?? {};
  return (
    <Card style={{ gap: 8 }} testID="dash-supplements">
      <Row justify="space-between">
        <Row gap={8}>
          <Icon name="pill" color={colors.primary} />
          <Txt variant="h3">Supplements</Txt>
        </Row>
        <Pressable onPress={() => router.push('/supplements')} hitSlop={8} accessibilityRole="button">
          <Txt bold color={colors.primary}>
            {list.length ? 'Verwalten' : 'Einrichten'}
          </Txt>
        </Pressable>
      </Row>
      {list.length === 0 ? (
        <Txt variant="small">Lege z. B. Kreatin oder Vitamin D an und hake sie täglich ab.</Txt>
      ) : (
        <Row gap={8} wrap>
          {list.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => {
                haptics.tap();
                actions.toggleSupplementTaken(date, s.id);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: !!taken[s.id] }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: taken[s.id] ? colors.primarySoft : colors.cardAlt,
                borderWidth: 1,
                borderColor: taken[s.id] ? colors.primary : colors.border,
              }}
            >
              <Icon name={taken[s.id] ? 'check-circle' : 'circle-outline'} size={16} color={taken[s.id] ? colors.primary : colors.muted} />
              <Txt variant="small" bold>
                {s.name}
              </Txt>
            </Pressable>
          ))}
        </Row>
      )}
    </Card>
  );
}

export function DrinksCard({ date }: { date: string }) {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const haptics = useHaptics();
  const d = state.drinks[date] ?? { caffeineMg: 0, alcoholG: 0 };
  const limit = state.settings.caffeineLimitMg;
  const quick = (id: string) => {
    const p = DRINK_PRESETS.find((x) => x.id === id)!;
    haptics.tap();
    actions.addDrink(date, p.caffeineMg, p.alcoholG);
    const food = p.foodId ? BUILTIN_FOODS.find((f) => f.id === p.foodId) : undefined;
    if (food && state.settings.drinksToDiary) actions.addFood(food, p.amount ?? 100, mealForNow(), date);
  };
  return (
    <Card style={{ gap: 8 }} onPress={() => router.push('/drinks')} testID="dash-drinks">
      <Row justify="space-between">
        <Txt variant="h3">☕ Koffein & 🍺 Alkohol</Txt>
        <Txt variant="small" color={d.caffeineMg > limit ? colors.danger : colors.textSecondary}>
          {formatNumber(d.caffeineMg)} / {formatNumber(limit)} mg
        </Txt>
      </Row>
      <ProgressBar value={d.caffeineMg} max={limit} overColor={colors.danger} color={colors.warning} />
      <Row gap={8}>
        <Button small variant="soft" title="+ Kaffee" full={false} style={{ flex: 1 }} onPress={() => quick('coffee')} testID="dash-coffee" />
        <Button small variant="soft" title="+ Espresso" full={false} style={{ flex: 1 }} onPress={() => quick('espresso')} />
        <Button small variant="secondary" title="Mehr …" full={false} style={{ flex: 1 }} onPress={() => router.push('/drinks')} />
      </Row>
      <Txt variant="caption">
        Alkohol diese Woche: {formatNumber(weeklyStandardDrinks(state, date), 1)} / {state.settings.alcoholWeeklyLimit} Gläser
      </Txt>
    </Card>
  );
}

export function CycleCard({ date }: { date: string }) {
  const { state } = useStore();
  const { colors } = useTheme();
  const status = cycleStatus(state, date);
  if (!state.cycle.enabled) {
    return (
      <Card onPress={() => router.push('/cycle')} testID="dash-cycle">
        <Row gap={10}>
          <Icon name="calendar-heart" color={colors.primary} />
          <Txt variant="small" style={{ flex: 1 }}>
            Zyklus-Tracking einschalten – mit Trainingstipps passend zur Phase.
          </Txt>
          <Icon name="chevron-right" color={colors.muted} />
        </Row>
      </Card>
    );
  }
  if (!status) {
    return (
      <Card onPress={() => router.push('/cycle')} testID="dash-cycle">
        <Txt variant="small">🩸 Trage den Beginn deiner letzten Periode ein, um deine Zyklusphase zu sehen.</Txt>
      </Card>
    );
  }
  const info = PHASE_INFO[status.phase];
  return (
    <Card style={{ gap: 6 }} onPress={() => router.push('/cycle')} testID="dash-cycle">
      <Row justify="space-between">
        <Txt variant="h3">
          {info.emoji} {info.label}
        </Txt>
        <Txt variant="small">
          Tag {status.day} · Periode in {status.daysUntilNext} T.
        </Txt>
      </Row>
      <View>
        <Txt variant="small">{info.training}</Txt>
      </View>
    </Card>
  );
}
