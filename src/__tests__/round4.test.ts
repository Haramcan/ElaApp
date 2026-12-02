import { shouldRelock } from '../lib/appLock';
import { averageCycleLength, cycleStatus } from '../lib/cycle';
import { addDays } from '../lib/date';
import { createInitialState, migrateState } from '../lib/defaults';
import { weeklyStandardDrinks } from '../lib/drinks';
import { planNotifications } from '../lib/reminderPlan';
import { monthReview } from '../lib/review';
import { createActions } from '../lib/store';
import { ACCENTS, buildColors } from '../lib/theme';
import type { AppState } from '../lib/types';

function makeStore(init: Partial<AppState> = {}) {
  let state: AppState = { ...createInitialState(), onboarded: true, ...init };
  const actions = createActions((fn) => {
    state = fn(state);
  });
  return { get: () => state, actions };
}

// a fixed Wednesday morning
const NOW = new Date(2026, 10, 18, 8, 0, 0);
const TODAY = '2026-11-18';

describe('supplements', () => {
  it('plans reminders per time and skips today once taken', () => {
    const s = makeStore({ reminders: [] });
    s.actions.saveSupplement({ name: 'Kreatin', dose: '5 g', times: [{ hour: 9, minute: 0 }], enabled: true, remind: true });
    const id = s.get().supplements[0].id;
    let plan = planNotifications(s.get(), NOW).filter((p) => p.key.startsWith('sup-'));
    expect(plan.length).toBeGreaterThan(1);
    expect(plan[0].title).toContain('Kreatin');
    expect(plan[0].body).toContain('5 g');
    expect(plan.some((p) => p.key.includes(TODAY))).toBe(true);

    s.actions.toggleSupplementTaken(TODAY, id);
    plan = planNotifications(s.get(), NOW).filter((p) => p.key.startsWith('sup-'));
    expect(plan.some((p) => p.key.includes(TODAY))).toBe(false);
    expect(plan.some((p) => p.key.includes(addDays(TODAY, 1)))).toBe(true);
  });

  it('does not remind when reminders for the supplement are off', () => {
    const s = makeStore({ reminders: [] });
    s.actions.saveSupplement({ name: 'Vitamin D', dose: '', times: [{ hour: 9, minute: 0 }], enabled: true, remind: false });
    expect(planNotifications(s.get(), NOW).some((p) => p.key.startsWith('sup-'))).toBe(false);
  });
});

describe('quiet hours', () => {
  it('drops reminders inside the quiet window (also across midnight)', () => {
    const s = makeStore({ reminders: [] });
    s.actions.saveSupplement({ name: 'Magnesium', dose: '', times: [{ hour: 22, minute: 30 }, { hour: 12, minute: 0 }], enabled: true, remind: true });
    const before = planNotifications(s.get(), NOW).filter((p) => p.key.startsWith('sup-'));
    expect(before.some((p) => p.date.getHours() === 22)).toBe(true);

    s.actions.updateSettings({ quietHours: { enabled: true, start: { hour: 22, minute: 0 }, end: { hour: 7, minute: 0 } } });
    const after = planNotifications(s.get(), NOW).filter((p) => p.key.startsWith('sup-'));
    expect(after.some((p) => p.date.getHours() === 22)).toBe(false);
    expect(after.some((p) => p.date.getHours() === 12)).toBe(true);
  });
});

describe('cycle', () => {
  it('computes day, phase and next period', () => {
    const s = makeStore();
    s.actions.updateCycle({ enabled: true, cycleLength: 28, periodLength: 5 });
    s.actions.togglePeriodStart('2026-11-01');
    const st = cycleStatus(s.get(), '2026-11-03');
    expect(st?.day).toBe(3);
    expect(st?.phase).toBe('period');
    expect(st?.nextPeriod).toBe('2026-11-29');
    expect(cycleStatus(s.get(), '2026-11-14')?.phase).toBe('ovulation');
    expect(cycleStatus(s.get(), '2026-11-22')?.phase).toBe('luteal');
  });

  it('learns the average length from logged periods', () => {
    const s = makeStore();
    s.actions.updateCycle({ enabled: true, cycleLength: 28 });
    for (const d of ['2026-08-01', '2026-08-31', '2026-09-30']) s.actions.togglePeriodStart(d);
    expect(averageCycleLength(s.get())).toBe(30);
    s.actions.togglePeriodStart('2026-09-30');
    expect(s.get().cycle.periodStarts).toEqual(['2026-08-01', '2026-08-31']);
  });

  it('returns nothing when tracking is off', () => {
    const s = makeStore();
    s.actions.togglePeriodStart('2026-11-01');
    expect(cycleStatus(s.get(), '2026-11-03')).toBeNull();
  });
});

describe('drinks', () => {
  it('adds caffeine and alcohol and sums standard drinks per week', () => {
    const s = makeStore();
    s.actions.addDrink(TODAY, 95, 0);
    s.actions.addDrink(TODAY, 0, 20);
    s.actions.addDrink(addDays(TODAY, -1), 0, 18);
    s.actions.addDrink(addDays(TODAY, -10), 0, 50); // previous week
    expect(s.get().drinks[TODAY]).toEqual({ caffeineMg: 95, alcoholG: 20 });
    expect(weeklyStandardDrinks(s.get(), TODAY)).toBe(3.8);
    s.actions.resetDrinks(TODAY);
    expect(s.get().drinks[TODAY]).toBeUndefined();
  });
});

describe('month review', () => {
  it('covers the whole calendar month', () => {
    const r = monthReview(createInitialState(), '2026-02-10', '2026-03-05');
    expect(r.start).toBe('2026-02-01');
    expect(r.end).toBe('2026-02-28');
    expect(r.days).toHaveLength(28);
    const dec = monthReview(createInitialState(), '2026-12-24', '2027-01-02');
    expect(dec.end).toBe('2026-12-31');
  });
});

describe('appearance settings', () => {
  it('applies accent and AMOLED colours', () => {
    const c = buildColors(true, 'purple', true);
    expect(c.primary).toBe(ACCENTS.purple.dark);
    expect(c.bg).toBe('#000000');
    const l = buildColors(false, 'blue', true);
    expect(l.primary).toBe(ACCENTS.blue.light);
    expect(l.bg).not.toBe('#000000');
  });

  it('migrates old saves with new settings and dashboard cards', () => {
    const old = createInitialState() as unknown as { settings: Record<string, unknown> };
    old.settings = { ...old.settings, dashboardCards: ['water', 'calories'] };
    delete old.settings.accent;
    delete old.settings.appLockGraceSec;
    const m = migrateState(old);
    expect(m.settings.accent).toBe('green');
    expect(m.settings.appLockGraceSec).toBe(60);
    expect(m.settings.dashboardCards.slice(0, 2)).toEqual(['water', 'calories']);
    expect(m.settings.dashboardCards).toContain('tip');
  });
});

describe('app lock', () => {
  it('relocks only after the grace period', () => {
    expect(shouldRelock(30_000, 60)).toBe(false);
    expect(shouldRelock(60_000, 60)).toBe(true);
    expect(shouldRelock(500, 0)).toBe(true);
  });
});
