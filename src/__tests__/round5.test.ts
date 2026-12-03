import { backupFileName, backupsToPrune, folderLabel, isAutoBackupDue, parseBackup } from '../lib/autoBackup';
import { calorieLight, macroWord } from '../lib/calorieMode';
import { addDays } from '../lib/date';
import { createInitialState, migrateState } from '../lib/defaults';
import { createDemoState } from '../lib/demo';
import { weekGoals } from '../lib/selectors';
import type { AppState } from '../lib/types';

const TODAY = '2026-11-18'; // Wednesday

describe('calorie traffic light', () => {
  it('maps eaten/goal to levels', () => {
    expect(calorieLight(500, 2000).level).toBe('start');
    expect(calorieLight(1500, 2000).level).toBe('good');
    expect(calorieLight(2000, 2000).level).toBe('target');
    expect(calorieLight(2400, 2000).level).toBe('over');
    expect(calorieLight(3000, 2000).level).toBe('way');
    expect(macroWord(150, 150)).toContain('erreicht');
    expect(macroWord(10, 150)).toBe('wenig');
  });
});

describe('week goals ring', () => {
  it('counts training, water and step days of the current week', () => {
    const s: AppState = { ...createInitialState(), onboarded: true };
    s.goals = { ...s.goals, waterMl: 2000, steps: 8000, workoutsPerWeek: 3 };
    const mon = '2026-11-16';
    s.water = { [mon]: 2500, [TODAY]: 1000, '2026-11-15': 3000 };
    s.steps = { [mon]: 9000, '2026-11-17': 8000 };
    s.workouts = [{ id: 'w', date: '2026-11-17', exerciseId: 'running', name: 'Laufen', durationMin: 30, kcal: 300, createdAt: 0 }];
    const w = weekGoals(s, TODAY);
    expect(w.days).toHaveLength(7);
    expect(w.days[0].date).toBe(mon);
    expect(w.water.value).toBe(1);
    expect(w.steps.value).toBe(2);
    expect(w.training).toEqual({ value: 1, goal: 3 });
    expect(w.days.filter((d) => d.future)).toHaveLength(4);
    expect(w.overall).toBeCloseTo((1 / 3 + 1 / 7 + 2 / 7) / 3);
  });
});

describe('automatic backup', () => {
  it('is due once per day and keeps the newest files', () => {
    const s: AppState = { ...createInitialState(), onboarded: true };
    const now = new Date(2026, 10, 18, 12);
    // the jest preset runs as iOS
    expect(isAutoBackupDue(s, now)).toBe(true);
    expect(isAutoBackupDue({ ...s, lastAutoBackupAt: new Date(2026, 10, 18, 8).getTime() }, now)).toBe(false);
    expect(isAutoBackupDue({ ...s, lastAutoBackupAt: new Date(2026, 10, 17, 23).getTime() }, now)).toBe(true);
    expect(isAutoBackupDue({ ...s, settings: { ...s.settings, autoBackup: false } }, now)).toBe(false);
    expect(backupFileName(now)).toBe('FitLife-Backup-2026-11-18.json');
    const names = ['FitLife-Backup-2026-11-10.json', 'FitLife-Backup-2026-11-12.json', 'other.txt', 'FitLife-Backup-2026-11-11.json'];
    expect(backupsToPrune(names, 2)).toEqual(['FitLife-Backup-2026-11-10.json']);
  });

  it('parses backups and rejects other files', () => {
    const s = createInitialState();
    expect(parseBackup(JSON.stringify({ app: 'FitLife', data: s })).profile).toBeDefined();
    expect(() => parseBackup('hallo')).toThrow();
    expect(() => parseBackup('{"a":1}')).toThrow();
  });

  it('shows readable folder names', () => {
    expect(folderLabel('content://com.android.externalstorage.documents/tree/primary%3ADownload%2FFitLife')).toBe('Download/FitLife');
  });
});

describe('demo data for the preview', () => {
  it('creates a complete, migration-proof state', () => {
    const d = createDemoState(TODAY);
    expect(d.onboarded).toBe(true);
    expect(d.foodLog.some((e) => e.date === TODAY)).toBe(true);
    expect(d.foodLog.some((e) => e.date === addDays(TODAY, -13))).toBe(true);
    expect(d.gym.sessions.length).toBeGreaterThan(3);
    expect(d.gym.plans.length).toBe(1);
    expect(d.duels[0].opponentName).toBe('Ela');
    expect(d.recipes[0].ingredients.length).toBe(4);
    const m = migrateState(JSON.parse(JSON.stringify(d)));
    expect(m.gym.sessions.length).toBe(d.gym.sessions.length);
  });

  it('adds the new settings for old saves', () => {
    const old = createInitialState() as unknown as { settings: Record<string, unknown> };
    delete old.settings.hapticStrength;
    delete old.settings.hideCalories;
    old.settings.dashboardCards = ['calories', 'water'];
    const m = migrateState(old);
    expect(m.settings.hapticStrength).toBe('normal');
    expect(m.settings.hideCalories).toBe(false);
    expect(m.settings.dashboardCards).toContain('week');
  });
});
