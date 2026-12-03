import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { useToast } from '../components/Toast';
import { BarChart } from '../components/charts';
import { Button, Card, Divider, ProgressBar, Row, Screen, SectionHeader, Stepper, SwitchRow, Txt, TILE } from '../components/ui';
import { formatNumber } from '../lib/calc';
import { lastNDays, weekdayShort } from '../lib/date';
import { DRINK_PRESETS, weeklyStandardDrinks } from '../lib/drinks';
import { BUILTIN_FOODS } from '../lib/foods';
import { useToday } from '../lib/hooks';
import { useHaptics } from '../lib/platform';
import { mealForNow } from '../lib/selectors';
import { useStore } from '../lib/store';
import { radius, useTheme } from '../lib/theme';

export default function Drinks() {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const toast = useToast();
  const haptics = useHaptics();
  const today = useToday();
  const day = state.drinks[today] ?? { caffeineMg: 0, alcoholG: 0 };
  const limit = state.settings.caffeineLimitMg;
  const weekly = weeklyStandardDrinks(state, today);
  const hour = new Date().getHours();
  const days = lastNDays(7, today);

  const log = (id: string) => {
    const p = DRINK_PRESETS.find((x) => x.id === id);
    if (!p) return;
    haptics.tap();
    actions.addDrink(today, p.caffeineMg, p.alcoholG);
    const food = p.foodId ? BUILTIN_FOODS.find((f) => f.id === p.foodId) : undefined;
    if (food && state.settings.drinksToDiary) actions.addFood(food, p.amount ?? 100, mealForNow(), today);
    toast({ message: `${p.emoji} ${p.label} eingetragen`, icon: 'check' });
  };

  return (
    <Screen edges={['bottom']}>
      <Card style={{ gap: 8 }} testID="drinks-caffeine">
        <Row justify="space-between">
          <Txt variant="h3">☕ Koffein heute</Txt>
          <Txt bold color={day.caffeineMg > limit ? colors.danger : colors.text}>
            {formatNumber(day.caffeineMg)} / {formatNumber(limit)} mg
          </Txt>
        </Row>
        <ProgressBar value={day.caffeineMg} max={limit} overColor={colors.danger} />
        <Txt variant="caption">
          {day.caffeineMg > limit
            ? 'Über der empfohlenen Tagesmenge – lieber auf Wasser oder Tee ohne Koffein umsteigen.'
            : hour >= 15 && day.caffeineMg > 0
              ? 'Tipp: Koffein nach 15 Uhr kann deinen Schlaf verschlechtern.'
              : 'Bis zu 400 mg am Tag gelten für Erwachsene als unbedenklich (Schwangere: 200 mg).'}
        </Txt>
      </Card>

      <Card style={{ gap: 8 }} testID="drinks-alcohol">
        <Row justify="space-between">
          <Txt variant="h3">🍺 Alkohol diese Woche</Txt>
          <Txt bold color={weekly > state.settings.alcoholWeeklyLimit ? colors.danger : colors.text}>
            {formatNumber(weekly, 1)} / {state.settings.alcoholWeeklyLimit} Gläser
          </Txt>
        </Row>
        <ProgressBar value={weekly} max={state.settings.alcoholWeeklyLimit} overColor={colors.danger} color={colors.warning} />
        <Txt variant="caption">1 Standardglas = 10 g Alkohol (z. B. 0,25 l Bier oder 0,1 l Wein). Heute: {formatNumber(day.alcoholG / 10, 1)} Gläser.</Txt>
      </Card>

      <SectionHeader title="Getränk eintragen" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {DRINK_PRESETS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => log(p.id)}
            accessibilityRole="button"
            accessibilityLabel={`${p.label} eintragen`}
            testID={`drink-${p.id}`}
            style={({ pressed }) => ({
              width: '31.5%',
              alignItems: 'center',
              paddingVertical: 12,
              borderRadius: radius.md,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              opacity: pressed ? 0.7 : 1,
              gap: 4,
            })}
          >
            <Text style={{ fontSize: 26 }}>{p.emoji}</Text>
            <Txt variant="caption" bold center>
              {p.label}
            </Txt>
            <Txt variant="caption" center>
              {p.caffeineMg ? `${p.caffeineMg} mg` : `${formatNumber(p.alcoholG / 10, 1)} Gl.`}
            </Txt>
          </Pressable>
        ))}
      </View>
      <Card padded={false} style={{ paddingHorizontal: 14 }}>
        <SwitchRow
          title="Kalorien ins Tagebuch"
          subtitle="Bier, Wein, Cola & Co. werden auch als Lebensmittel eingetragen"
          value={state.settings.drinksToDiary}
          onChange={(v) => actions.updateSettings({ drinksToDiary: v })}
          icon="notebook-outline" tint={TILE.orange}
        />
        <Divider />
        <Row justify="space-between" style={{ paddingVertical: 12 }}>
          <Txt style={{ flex: 1 }}>Koffein-Limit pro Tag</Txt>
          <Stepper
            value={limit}
            onChange={(v) => actions.updateSettings({ caffeineLimitMg: v })}
            step={25}
            min={50}
            max={800}
            format={(v) => `${v} mg`}
            label="Koffein-Limit"
          />
        </Row>
        <Divider />
        <Row justify="space-between" style={{ paddingVertical: 12 }}>
          <Txt style={{ flex: 1 }}>Alkohol-Limit pro Woche</Txt>
          <Stepper
            value={state.settings.alcoholWeeklyLimit}
            onChange={(v) => actions.updateSettings({ alcoholWeeklyLimit: v })}
            min={0}
            max={30}
            format={(v) => `${v} Gl.`}
            label="Alkohol-Limit"
          />
        </Row>
      </Card>

      <SectionHeader title="Koffein (7 Tage)" />
      <Card>
        <BarChart data={days.map((d) => ({ label: weekdayShort(d), value: state.drinks[d]?.caffeineMg ?? 0 }))} goal={limit} unit="mg" color={colors.warning} overColor={colors.danger} height={140} goalLabel="Limit" />
      </Card>
      {day.caffeineMg + day.alcoholG > 0 ? <Button title="Heute zurücksetzen" variant="ghost" onPress={() => actions.resetDrinks(today)} /> : null}
    </Screen>
  );
}
