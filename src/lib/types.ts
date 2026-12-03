export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type ThemeMode = 'system' | 'light' | 'dark';
export type EnergyUnit = 'kcal' | 'kJ';
export type WeightUnit = 'kg' | 'lb';

export interface Profile {
  name: string;
  sex: Sex;
  birthYear: number;
  heightCm: number;
  startWeightKg: number;
  targetWeightKg: number;
  activity: ActivityLevel;
  goal: GoalType;
  /** kg per week (positive number); direction is given by `goal` */
  weeklyRateKg: number;
}

export interface Goals {
  /** if true, calories + macros are recalculated from profile and latest weight */
  autoCalories: boolean;
  calories: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  waterMl: number;
  steps: number;
  fiberG: number;
  sugarMaxG: number;
  /** workouts per week */
  workoutsPerWeek: number;
}

export interface Settings {
  theme: ThemeMode;
  energyUnit: EnergyUnit;
  weightUnit: WeightUnit;
  glassSizeMl: number;
  bottleSizeMl: number;
  haptics: boolean;
  /** add burned workout calories to the daily budget */
  eatBackExercise: boolean;
  /** percentage of burned calories added back (0-100) */
  eatBackPercent: number;
  weekStartsMonday: boolean;
  showNutriScore: boolean;
  usePedometer: boolean;
  /** rest seconds between exercises in guided workouts */
  workoutRestSec: number;
  /** seconds per exercise in guided workouts */
  workoutWorkSec: number;
  countdownBeforeWorkout: boolean;
  keepScreenOn: boolean;
  /** weight increment (kg) used for progression suggestions in the gym */
  gymWeightStep: number;
  /** default rest between sets in the gym (seconds) */
  gymRestSec: number;
  /** start the rest timer automatically after a set is checked */
  gymAutoRest: boolean;
  /** spoken cues in timers (rest timer, guided workouts) */
  voiceCues: boolean;
  /** one missed day per week doesn't break the streak */
  streakFreeze: boolean;
  // ---- drinks ----
  caffeineLimitMg: number;
  /** weekly alcohol limit in standard drinks (10 g alcohol each) */
  alcoholWeeklyLimit: number;
  /** also log calorie-containing drinks in the food diary */
  drinksToDiary: boolean;
  // ---- training reminders ----
  inactivityDays: number;
  // ---- look & feel ----
  accent: AccentColor;
  /** pure black background in dark mode (OLED) */
  amoled: boolean;
  fontScale: FontScale;
  /** order and visibility of the cards on the "Today" screen */
  dashboardCards: DashboardCardId[];
  hiddenCards: DashboardCardId[];
  /** version of the start-screen default layout the user has seen */
  homeLayout: number;
  /** calorie ring shows remaining or eaten calories */
  ringMode: 'remaining' | 'eaten';
  avatar: string;
  /** no reminders during these hours */
  quietHours: { enabled: boolean; start: ReminderTime; end: ReminderTime };
  /** lock the app with Face ID / fingerprint */
  appLock: boolean;
  /** seconds in background before the app locks again */
  appLockGraceSec: number;
  /** celebrate reached goals with a short animation */
  celebrations: boolean;
  compact: boolean;
  /** sync steps, sleep, weight and workouts with Apple Health / Health Connect */
  healthSync: boolean;
  /** what the home screen widget shows (iPhone: default, can also be chosen per widget) */
  widgetMetric: WidgetMetric;
  /** show today's progress as a Live Activity (iPhone Dynamic Island) / ongoing notification (Android) */
  liveStatus: boolean;
  /** what the Live Activity / ongoing notification shows */
  liveMetric: WidgetMetric;
  // ---- round 5 ----
  /** vibration strength */
  hapticStrength: HapticStrength;
  /** show traffic-light colours instead of calorie numbers */
  hideCalories: boolean;
  /** big buttons in the gym session */
  gymBigMode: boolean;
  /** keep the screen on during a gym session */
  gymKeepAwake: boolean;
  /** background image of the home screen (file uri / data uri) */
  homeBg: string;
  /** darkening of the background image 0..0.8 */
  homeBgDim: number;
  /** save a backup file automatically once a day */
  autoBackup: boolean;
  /** how many automatic backups are kept */
  autoBackupKeep: number;
  /** Android: folder (content uri) the backups are also written to */
  autoBackupFolder: string;
  /** chosen app icon */
  appIcon: AppIconId;
}

export type HapticStrength = 'light' | 'normal' | 'strong';
export type AppIconId = 'default' | 'dark' | 'colorful' | 'minimal';

export type AccentColor = 'green' | 'blue' | 'purple' | 'pink' | 'orange' | 'red' | 'teal';
export type FontScale = 'small' | 'normal' | 'large' | 'xlarge';
export type DashboardCardId =
  | 'calories'
  | 'quick'
  | 'water'
  | 'challenges'
  | 'stats'
  | 'week'
  | 'fastWeight'
  | 'supplements'
  | 'drinks'
  | 'cycle'
  | 'wellbeing'
  | 'shortcuts'
  | 'tip';

export type WidgetMetric = 'overview' | 'steps' | 'kcal' | 'water' | 'protein' | 'challenge';

export interface RecipeIngredient {
  food: FoodItem;
  /** g / ml */
  amount: number;
}

export interface Recipe {
  id: string;
  name: string;
  /** number of portions the ingredients make */
  servings: number;
  ingredients: RecipeIngredient[];
  createdAt: number;
  note?: string;
}

export interface SleepEntry {
  hours: number;
  /** 1–5 */
  quality?: number;
  source: 'manual' | 'health';
}

export interface MoodEntry {
  /** 1–5 */
  score: number;
  /** 1–5 */
  energy?: number;
  note?: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  /** e.g. "450 g" or "2 Stück" */
  amount?: string;
  checked: boolean;
  /** recipe or plan this item came from */
  from?: string;
}

export interface PlannedMeal {
  id: string;
  meal: MealType;
  recipeId: string;
  /** portions to eat */
  servings: number;
  logged?: boolean;
}

export type DuelMetric = 'pushups' | 'squats' | 'steps' | 'workouts' | 'water' | 'challenges';

export interface Duel {
  id: string;
  metric: DuelMetric;
  /** inclusive date keys */
  start: string;
  end: string;
  myName: string;
  opponentName?: string;
  opponentScore?: number;
  opponentUpdatedAt?: number;
  createdAt: number;
}

export interface Supplement {
  id: string;
  name: string;
  dose: string;
  times: ReminderTime[];
  enabled: boolean;
  /** send a reminder notification */
  remind: boolean;
}

export interface Measurement {
  id: string;
  date: string;
  /** cm */
  waist?: number;
  hips?: number;
  chest?: number;
  arm?: number;
  thigh?: number;
  neck?: number;
  bodyFat?: number;
  createdAt: number;
}

export interface DrinkDay {
  caffeineMg: number;
  /** grams of pure alcohol */
  alcoholG: number;
}

export interface CycleState {
  enabled: boolean;
  /** first days of periods (date keys) */
  periodStarts: string[];
  cycleLength: number;
  periodLength: number;
}

export type PhotoPose = 'front' | 'side' | 'back';

export interface ProgressPhoto {
  id: string;
  date: string;
  uri: string;
  pose: PhotoPose;
  weightKg?: number;
  createdAt: number;
}

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar?: number;
  fiber?: number;
  salt?: number;
  satFat?: number;
}

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  /** values per 100 g / 100 ml */
  per100: Nutrients;
  unit: 'g' | 'ml';
  servingSize?: number;
  servingLabel?: string;
  nutriScore?: string;
  imageUrl?: string;
  source: 'off' | 'custom' | 'builtin' | 'quick' | 'recipe' | 'ai';
}

export interface FoodEntry {
  id: string;
  date: string;
  meal: MealType;
  food: FoodItem;
  /** amount in g / ml */
  amount: number;
  createdAt: number;
}

export interface WorkoutEntry {
  id: string;
  date: string;
  exerciseId: string;
  name: string;
  durationMin: number;
  kcal: number;
  reps?: number;
  sets?: number;
  distanceKm?: number;
  note?: string;
  createdAt: number;
}

export interface WeightEntry {
  id: string;
  date: string;
  kg: number;
  bodyFatPct?: number;
  waistCm?: number;
  createdAt: number;
}

export interface Challenge {
  id: string;
  exerciseId: string;
  name: string;
  target: number;
  unit: 'reps' | 'sec';
  enabled: boolean;
}

export type ReminderType =
  | 'water'
  | 'meal'
  | 'challenge'
  | 'workout'
  | 'weight'
  | 'goalcheck'
  | 'fasting'
  | 'weekly'
  | 'inactivity'
  | 'backup'
  | 'custom';

export interface ReminderTime {
  hour: number;
  minute: number;
}

export interface Reminder {
  id: string;
  type: ReminderType;
  title: string;
  body: string;
  enabled: boolean;
  /** 'times' = at the given times on the given weekdays; 'interval' = every N minutes between start/end */
  mode: 'times' | 'interval';
  times: ReminderTime[];
  /** 1 = Monday ... 7 = Sunday */
  weekdays: number[];
  intervalMin: number;
  startTime: ReminderTime;
  endTime: ReminderTime;
  /** for meal reminders: which meal (skip if already logged) */
  meal?: MealType;
  /** smart: skip if the related goal is already reached today */
  smart: boolean;
}

export interface FastingSession {
  id: string;
  start: number;
  end?: number;
  targetHours: number;
}

// ---------- gym / strength training ----------

export type MuscleGroup = 'brust' | 'ruecken' | 'schultern' | 'beine' | 'po' | 'arme' | 'bauch' | 'ganzkoerper';
export type GymEquipment = 'maschine' | 'kabel' | 'langhantel' | 'kurzhantel' | 'koerper' | 'sonstiges';

export interface GymExercise {
  id: string;
  name: string;
  muscle: MuscleGroup;
  equipment: GymEquipment;
  /** exercise without external load (e.g. pull-ups) – weight is optional/additional */
  bodyweight?: boolean;
  tip?: string;
  custom?: boolean;
}

export interface GymSet {
  weightKg: number | null;
  reps: number | null;
  done: boolean;
  /** warm-up sets don't count for volume, records and progression */
  warmup?: boolean;
  note?: string;
}

export interface GymExerciseLog {
  /** unique within the session */
  key: string;
  exerciseId: string;
  sets: GymSet[];
  /** target from the plan (optional) */
  repsMin?: number;
  repsMax?: number;
  restSec?: number;
  /** superset: performed back-to-back with the next exercise (no rest in between) */
  superset?: boolean;
}

export interface GymSession {
  id: string;
  date: string;
  start: number;
  end?: number;
  name: string;
  planId?: string;
  dayId?: string;
  exercises: GymExerciseLog[];
  /** linked entry in the activity log (calories, streak) */
  workoutId?: string;
  note?: string;
}

export interface PlanExercise {
  key: string;
  exerciseId: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSec: number;
}

export interface PlanDay {
  id: string;
  name: string;
  exercises: PlanExercise[];
}

export interface TrainingPlan {
  id: string;
  name: string;
  description?: string;
  days: PlanDay[];
  createdAt: number;
  generated?: boolean;
}

export interface GymState {
  sessions: GymSession[];
  active?: GymSession;
  plans: TrainingPlan[];
  activePlanId?: string;
  customExercises: GymExercise[];
  /** machine settings such as seat height per exercise */
  notes: Record<string, string>;
}

export interface AppState {
  version: number;
  onboarded: boolean;
  profile: Profile;
  goals: Goals;
  settings: Settings;
  foodLog: FoodEntry[];
  customFoods: FoodItem[];
  recentFoods: FoodItem[];
  favorites: FoodItem[];
  water: Record<string, number>;
  steps: Record<string, number>;
  workouts: WorkoutEntry[];
  weights: WeightEntry[];
  challenges: Challenge[];
  challengeLog: Record<string, Record<string, number>>;
  reminders: Reminder[];
  fasting: { active?: FastingSession; targetHours: number; history: FastingSession[] };
  /** stats used for achievements */
  stats: { scans: number; guidedWorkouts: number };
  unlockedAchievements: Record<string, number>;
  gym: GymState;
  recipes: Recipe[];
  sleep: Record<string, SleepEntry>;
  mood: Record<string, MoodEntry>;
  photos: ProgressPhoto[];
  shopping: ShoppingItem[];
  duels: Duel[];
  supplements: Supplement[];
  suppLog: Record<string, Record<string, boolean>>;
  measurements: Measurement[];
  drinks: Record<string, DrinkDay>;
  cycle: CycleState;
  lastBackupAt?: number;
  /** last automatic backup */
  lastAutoBackupAt?: number;
  /** planned meals per date */
  mealPlan: Record<string, PlannedMeal[]>;
  /** last successful health sync (ms) */
  healthSyncedAt?: number;
}
