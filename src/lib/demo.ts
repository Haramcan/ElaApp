/** Demo data for the web preview (never used in the installed app) */
import { addDays } from './date';
import { createInitialState, goalsFromProfile } from './defaults';
import { BUILTIN_FOODS } from './foods';
import { generatePlan } from './gym';
import { createActions, uid } from './store';
import type { AppState, FoodItem, GymExerciseLog, GymSession, MealType, Profile } from './types';

const food = (id: string) => BUILTIN_FOODS.find((f) => f.id === `builtin:${id}`) as FoodItem;

const MENU: [MealType, string, number][][] = [
  [['breakfast', 'haferflocken', 60], ['breakfast', 'milch', 200], ['breakfast', 'banane', 120], ['lunch', 'haehnchen', 180], ['lunch', 'reis', 220], ['lunch', 'brokkoli', 150], ['snack', 'skyr', 250], ['dinner', 'vollkornbrot', 100], ['dinner', 'gouda', 40], ['dinner', 'tomate', 120]],
  [['breakfast', 'griech_joghurt', 200], ['breakfast', 'heidelbeeren', 100], ['lunch', 'r_doener', 350], ['snack', 'apfel', 150], ['dinner', 'lachs', 150], ['dinner', 'kartoffel', 250], ['dinner', 'salat_gemischt', 150]],
  [['breakfast', 'ei', 120], ['breakfast', 'toast', 60], ['lunch', 'nudeln', 250], ['lunch', 'rinderhack', 120], ['snack', 'proteinriegel', 50], ['dinner', 'magerquark', 250], ['dinner', 'erdbeeren', 150]],
  [['breakfast', 'muesli', 70], ['breakfast', 'joghurt', 150], ['lunch', 'r_bowl', 450], ['snack', 'mandeln', 30], ['dinner', 'pizza', 350]],
];

export function createDemoState(today: string): AppState {
  let state: AppState = createInitialState();
  const actions = createActions((fn) => {
    state = fn(state);
  });
  const profile: Profile = {
    name: 'Can',
    sex: 'male',
    birthYear: 1997,
    heightCm: 181,
    startWeightKg: 86,
    targetWeightKg: 80,
    activity: 'moderate',
    goal: 'lose',
    weeklyRateKg: 0.5,
  };
  actions.completeOnboarding(profile, goalsFromProfile(profile, 86));
  actions.updateSettings({ avatar: 'icon:dumbbell' });

  // 14 days of history
  for (let d = 13; d >= 0; d--) {
    const date = addDays(today, -d);
    const isToday = d === 0;
    const menu = MENU[d % MENU.length];
    for (const [meal, id, amount] of menu) {
      if (isToday && (meal === 'dinner' || meal === 'snack')) continue;
      const f = food(id);
      if (f) actions.addFood(f, amount, meal, date);
    }
    actions.addWater(date, isToday ? 1250 : 2000 + ((d * 370) % 1200));
    actions.setSteps(date, isToday ? 6240 : 5200 + ((d * 1931) % 7000));
    if (!isToday) {
      actions.setSleep(date, { hours: 6.5 + ((d * 7) % 5) * 0.4, quality: 3 + (d % 3), source: 'manual' });
      actions.setMood(date, { score: 3 + (d % 3), energy: 3 + ((d + 1) % 3) });
    }
    for (const c of state.challenges.filter((x) => x.enabled)) {
      const done = isToday ? (c.exerciseId === 'pushups' ? c.target : 0) : d % 4 === 3 ? Math.round(c.target / 2) : c.target;
      if (done) actions.setChallengeProgress(date, c.id, done);
    }
    if (d % 3 === 0 && !isToday) actions.addDrink(date, 190, 0);
    if (d === 2) actions.addDrink(date, 0, 20);
  }
  actions.addDrink(today, 95, 0);

  // weight trend
  for (let d = 13; d >= 1; d -= 2) {
    actions.addWeight({ date: addDays(today, -d), kg: Math.round((84.9 - (13 - d) * 0.12 + ((d * 3) % 4) * 0.1) * 10) / 10 });
  }
  actions.addWeight({ date: today, kg: 83.4 });
  actions.addWeight({ date: addDays(today, -20), kg: 86 });

  // training plan + gym sessions
  const plan = generatePlan({ goal: 'muskelaufbau', daysPerWeek: 3, level: 'anfaenger', equipment: 'maschinen' }, (p) => uid(p));
  actions.savePlan(plan, true);
  const sessions: GymSession[] = [];
  const mk = (exerciseId: string, w: number, reps: number[]): GymExerciseLog => ({
    key: uid('k_'),
    exerciseId,
    sets: [{ weightKg: Math.round(w * 0.5), reps: 12, done: true, warmup: true }, ...reps.map((r) => ({ weightKg: w, reps: r, done: true }))],
    repsMin: 8,
    repsMax: 12,
  });
  const days = [11, 8, 6, 4, 1];
  days.forEach((ago, i) => {
    const date = addDays(today, -ago);
    const start = new Date(`${date}T17:30:00`).getTime();
    const bump = i * 2.5;
    sessions.push({
      id: uid('gs_'),
      date,
      start,
      end: start + 55 * 60000,
      name: i % 2 === 0 ? 'Ganzkörper A' : 'Ganzkörper B',
      exercises:
        i % 2 === 0
          ? [mk('leg_press', 80 + bump * 2, [12, 11, 10]), mk('chest_press', 45 + bump, [12, 10, 10]), mk('lat_pulldown', 50 + bump, [12, 12, 11]), mk('shoulder_press_machine', 25 + bump, [10, 10, 9])]
          : [mk('leg_extension', 40 + bump, [12, 12, 12]), mk('seated_row_machine', 45 + bump, [12, 11, 10]), mk('butterfly', 35 + bump, [12, 12, 10]), mk('leg_curl_seated', 35 + bump, [12, 10, 10])],
    });
  });
  for (const s of sessions) {
    actions.addWorkout({ date: s.date, exerciseId: 'weights', name: s.name, durationMin: 55, kcal: 320 });
  }
  state = { ...state, gym: { ...state.gym, sessions: [...sessions].reverse() } };
  actions.addWorkout({ date: addDays(today, -3), exerciseId: 'running', name: 'Laufen', durationMin: 30, kcal: 310, distanceKm: 5 });

  // extras
  actions.saveSupplement({ name: 'Kreatin', dose: '5 g', times: [{ hour: 8, minute: 0 }], enabled: true, remind: true });
  actions.saveSupplement({ name: 'Vitamin D', dose: '1000 IE', times: [{ hour: 8, minute: 0 }], enabled: true, remind: false });
  const kreatin = state.supplements[0];
  if (kreatin) actions.toggleSupplementTaken(today, kreatin.id);
  actions.addShopping([{ name: 'Haferflocken' }, { name: 'Skyr', amount: '2 Becher' }, { name: 'Hähnchenbrust', amount: '500 g' }, { name: 'Bananen' }]);
  const rid = actions.createRecipe('Protein-Porridge');
  const recipe = state.recipes.find((x) => x.id === rid);
  if (recipe) {
    actions.addRecipeIngredient(recipe.id, food('haferflocken'), 60);
    actions.addRecipeIngredient(recipe.id, food('milch'), 250);
    actions.addRecipeIngredient(recipe.id, food('skyr'), 150);
    actions.addRecipeIngredient(recipe.id, food('heidelbeeren'), 80);
  }
  actions.saveDuel({
    id: uid('du_'),
    metric: 'pushups',
    start: addDays(today, -4),
    end: addDays(today, 2),
    myName: 'Can',
    opponentName: 'Ela',
    opponentScore: 52,
    opponentUpdatedAt: Date.now() - 3 * 3600000,
    createdAt: Date.now() - 4 * 86400000,
  });
  actions.addMeasurement({ date: addDays(today, -7), waist: 91, chest: 104, arm: 35 });
  actions.addMeasurement({ date: today, waist: 89.5, chest: 104, arm: 35.5 });
  return { ...state, lastAutoBackupAt: Date.now() - 6 * 3600000 };
}
