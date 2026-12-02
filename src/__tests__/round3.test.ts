import { addDays, dateKey } from '../lib/date';
import { createInitialState } from '../lib/defaults';
import { applyDuelCode, encodeDuel, myDuelScore } from '../lib/duel';
import { BUILTIN_FOODS } from '../lib/foods';
import { completedSets, doneSets, lastPerformance, sessionVolume, suggestNext } from '../lib/gym';
import { shoppingFromRecipe } from '../lib/recipes';
import { currentStreak, longestStreak, streakInfo } from '../lib/selectors';
import { createActions } from '../lib/store';
import type { AppState, FoodItem } from '../lib/types';

function makeStore(init: Partial<AppState> = {}) {
  let state: AppState = { ...createInitialState(), onboarded: true, ...init };
  const actions = createActions((fn) => {
    state = fn(state);
  });
  return { get: () => state, actions };
}
const food = (id: string) => BUILTIN_FOODS.find((f) => f.id === `builtin:${id}`) as FoodItem;

describe('warm-up sets & notes', () => {
  it('excludes warm-ups from volume and progression but keeps them in history', () => {
    const s = makeStore();
    s.actions.startGymSession({
      name: 'Beine',
      exercises: [
        {
          key: 'a',
          exerciseId: 'leg_press',
          sets: [
            { weightKg: 20, reps: 15, done: true, warmup: true },
            { weightKg: 60, reps: 12, done: true, note: 'gut' },
            { weightKg: 60, reps: 12, done: true },
          ],
          repsMin: 8,
          repsMax: 12,
        },
      ],
    });
    s.actions.finishGymSession(80);
    const sess = s.get().gym.sessions[0];
    expect(doneSets(sess.exercises[0])).toHaveLength(3);
    expect(completedSets(sess.exercises[0])).toHaveLength(2);
    expect(sessionVolume(sess)).toBe(60 * 12 * 2);
    const last = lastPerformance(s.get(), 'leg_press');
    expect(suggestNext(last?.log, { repsMin: 8, repsMax: 12, step: 2.5 }).weightKg).toBe(62.5);
    expect(sess.exercises[0].sets[1].note).toBe('gut');
  });
});

describe('streak joker', () => {
  it('bridges one missed day per week', () => {
    const s = makeStore();
    const t = '2026-11-26'; // Thursday
    for (const d of [t, addDays(t, -1), addDays(t, -3), addDays(t, -4)]) s.actions.addWater(d, 250);
    // 2026-11-23 (Monday) missing -> bridged by the joker
    const info = streakInfo(s.get(), t);
    expect(info.days).toBe(4);
    expect(info.frozen).toEqual([addDays(t, -2)]);
    s.actions.updateSettings({ streakFreeze: false });
    expect(currentStreak(s.get(), t)).toBe(2);
  });

  it('does not bridge two missed days or two gaps in the same week', () => {
    const s = makeStore();
    const t = '2026-11-29'; // Sunday
    for (const d of [t, addDays(t, -2), addDays(t, -4)]) s.actions.addWater(d, 250);
    expect(currentStreak(s.get(), t)).toBe(2);
    expect(longestStreak(s.get())).toBe(2);
  });
});

describe('duels', () => {
  it('invites, accepts and updates scores', () => {
    const today = dateKey();
    const me = makeStore();
    me.actions.updateProfile({ name: 'Can' });
    const duel = { id: 'du_1', metric: 'pushups' as const, start: today, end: addDays(today, 6), myName: 'Can', createdAt: Date.now() };
    me.actions.saveDuel(duel);
    me.actions.addChallengeProgress(today, 'ch_pushups', 25);
    expect(myDuelScore(me.get(), duel, today)).toBe(25);

    // girlfriend accepts
    const her = makeStore();
    const accepted = applyDuelCode(her.get(), encodeDuel(duel, 25), 'Lisa');
    expect(accepted.isNew).toBe(true);
    expect(accepted.duel.opponentName).toBe('Can');
    expect(accepted.duel.opponentScore).toBe(25);
    her.actions.saveDuel(accepted.duel);
    her.actions.addWorkout({ date: today, exerciseId: 'pushups', name: 'Liegestütze', durationMin: 2, kcal: 10, reps: 40 });
    const herDuel = her.get().duels[0];
    const herScore = myDuelScore(her.get(), herDuel, today);
    expect(herScore).toBe(40);

    // her score comes back to me
    const upd = applyDuelCode(me.get(), `Hier mein Stand:\n${encodeDuel(herDuel, herScore)}`, 'Can');
    expect(upd.isNew).toBe(false);
    expect(upd.duel.opponentName).toBe('Lisa');
    expect(upd.duel.opponentScore).toBe(40);
    expect(() => applyDuelCode(me.get(), 'kein code', 'Can')).toThrow();
  });
});

describe('shopping list & meal plan', () => {
  it('merges equal items and scales recipes', () => {
    const s = makeStore();
    const id = s.actions.createRecipe('Bowl', { servings: 2 });
    s.actions.addRecipeIngredient(id, food('reis'), 300);
    const r = s.get().recipes[0];
    expect(shoppingFromRecipe(r, 4)[0].amount).toBe('600 g');
    s.actions.addShopping(shoppingFromRecipe(r, 2));
    s.actions.addShopping(shoppingFromRecipe(r, 1));
    expect(s.get().shopping).toHaveLength(1);
    expect(s.get().shopping[0].amount).toBe('450 g');
    s.actions.toggleShopping(s.get().shopping[0].id);
    s.actions.clearShopping(true);
    expect(s.get().shopping).toHaveLength(0);

    const d = dateKey();
    s.actions.planMeal(d, 'dinner', id, 1);
    expect(s.get().mealPlan[d]).toHaveLength(1);
    s.actions.updatePlannedMeal(d, s.get().mealPlan[d][0].id, { servings: 2 });
    expect(s.get().mealPlan[d][0].servings).toBe(2);
  });
});
