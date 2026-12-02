import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { useToast } from '../../components/Toast';
import { Badge, Button, Card, Chip, Divider, EmptyState, IconButton, Row, Screen, Stepper, Txt } from '../../components/ui';
import { energyValue, formatNumber } from '../../lib/calc';
import { addDays, formatDayLabel, startOfWeek } from '../../lib/date';
import { useToday } from '../../lib/hooks';
import { recipeToFood, shoppingFromRecipe } from '../../lib/recipes';
import { MEALS, mealLabel } from '../../lib/selectors';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import type { MealType } from '../../lib/types';

export default function MealPlan() {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const toast = useToast();
  const today = useToday();
  const [weekOffset, setWeekOffset] = useState(0);
  const [adding, setAdding] = useState<string | null>(null);
  const [meal, setMeal] = useState<MealType>('dinner');
  const start = addDays(startOfWeek(today, state.settings.weekStartsMonday), weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const eu = state.settings.energyUnit;
  const recipe = (id: string) => state.recipes.find((r) => r.id === id);

  const logPlanned = (date: string, id: string) => {
    const pm = state.mealPlan[date]?.find((m) => m.id === id);
    const r = pm ? recipe(pm.recipeId) : undefined;
    const food = r ? recipeToFood(r) : null;
    if (!pm || !food) return;
    actions.addFood(food, (food.servingSize ?? 100) * pm.servings, pm.meal, date);
    actions.updatePlannedMeal(date, id, { logged: true });
    toast({ message: `${food.name} eingetragen`, icon: 'check' });
  };

  const weekToShopping = () => {
    const items = days.flatMap((d) =>
      (state.mealPlan[d] ?? [])
        .filter((m) => !m.logged)
        .flatMap((m) => {
          const r = recipe(m.recipeId);
          return r ? shoppingFromRecipe(r, m.servings) : [];
        }),
    );
    if (items.length === 0) {
      toast('Für diese Woche ist nichts geplant');
      return;
    }
    actions.addShopping(items);
    toast({ message: `${items.length} Zutaten auf die Einkaufsliste`, icon: 'cart', actionLabel: 'Öffnen', onAction: () => router.push('/food/shopping') });
  };

  if (state.recipes.length === 0) {
    return (
      <Screen edges={['bottom']}>
        <EmptyState icon="calendar-blank" title="Erst Rezepte anlegen" text="Den Essensplan füllst du mit deinen Rezepten und Mahlzeit-Vorlagen.">
          <Button title="Zu den Rezepten" icon="chef-hat" full={false} onPress={() => router.push('/food/recipes')} />
        </EmptyState>
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Row justify="space-between">
        <IconButton icon="chevron-left" label="Vorherige Woche" onPress={() => setWeekOffset(weekOffset - 1)} />
        <Txt variant="h3">{weekOffset === 0 ? 'Diese Woche' : weekOffset === 1 ? 'Nächste Woche' : `${formatDayLabel(days[0], today)} – ${formatDayLabel(days[6], today)}`}</Txt>
        <IconButton icon="chevron-right" label="Nächste Woche" onPress={() => setWeekOffset(weekOffset + 1)} testID="plan-next-week" />
      </Row>

      {days.map((d) => {
        const planned = state.mealPlan[d] ?? [];
        const kcal = planned.reduce((sum, m) => {
          const f = recipe(m.recipeId) ? recipeToFood(recipe(m.recipeId)!) : null;
          return sum + (f ? (f.per100.kcal * (f.servingSize ?? 100) * m.servings) / 100 : 0);
        }, 0);
        return (
          <Card key={d} style={{ gap: 8, borderWidth: d === today ? 2 : 1, borderColor: d === today ? colors.primary : colors.border }} testID={`mp-${d}`}>
            <Row justify="space-between">
              <Txt variant="h3">{formatDayLabel(d, today)}</Txt>
              {kcal > 0 ? (
                <Txt variant="small">
                  {formatNumber(energyValue(kcal, eu))} {eu} geplant
                </Txt>
              ) : null}
            </Row>
            {planned.map((m) => {
              const r = recipe(m.recipeId);
              return (
                <View key={m.id}>
                  <Divider />
                  <Row gap={8} style={{ paddingVertical: 6 }}>
                    <View style={{ flex: 1 }}>
                      <Txt bold>{r?.name ?? 'Gelöschtes Rezept'}</Txt>
                      <Txt variant="caption">
                        {mealLabel(m.meal)} · {m.servings} {m.servings === 1 ? 'Portion' : 'Portionen'}
                      </Txt>
                    </View>
                    {m.logged ? (
                      <Badge label="Eingetragen" />
                    ) : d <= today && r ? (
                      <Button small title="Eintragen" variant="soft" full={false} onPress={() => logPlanned(d, m.id)} testID={`mp-log-${m.id}`} />
                    ) : null}
                    <IconButton icon="close" size={16} color={colors.muted} label="Aus dem Plan entfernen" onPress={() => actions.removePlannedMeal(d, m.id)} />
                  </Row>
                  {!m.logged ? (
                    <Row justify="space-between">
                      <Txt variant="caption">Portionen</Txt>
                      <Stepper
                        value={m.servings}
                        onChange={(v) => actions.updatePlannedMeal(d, m.id, { servings: v })}
                        step={0.5}
                        min={0.5}
                        max={10}
                        format={(v) => String(v).replace('.', ',')}
                        label="Portionen"
                      />
                    </Row>
                  ) : null}
                </View>
              );
            })}
            {adding === d ? (
              <View style={{ gap: 8 }}>
                <Row gap={6} wrap>
                  {MEALS.map((mm) => (
                    <Chip key={mm.id} label={mm.label} selected={meal === mm.id} onPress={() => setMeal(mm.id)} />
                  ))}
                </Row>
                {state.recipes.map((r) => (
                  <Button
                    key={r.id}
                    small
                    variant="secondary"
                    title={r.name}
                    testID={`mp-pick-${r.id}`}
                    onPress={() => {
                      actions.planMeal(d, meal, r.id, 1);
                      setAdding(null);
                    }}
                  />
                ))}
                <Button small variant="ghost" title="Abbrechen" onPress={() => setAdding(null)} />
              </View>
            ) : (
              <Button small variant="ghost" title="+ Mahlzeit planen" full={false} onPress={() => setAdding(d)} testID={`mp-add-${d}`} />
            )}
          </Card>
        );
      })}

      <Button title="Zutaten der Woche auf die Einkaufsliste" icon="cart-plus" onPress={weekToShopping} testID="mp-to-shopping" />
    </Screen>
  );
}
