import fs from 'fs';
import path from 'path';

import { calorieLight } from '../lib/calorieMode';
import { createInitialState, DEFAULT_HIDDEN_CARDS, HOME_LAYOUT_VERSION, migrateState } from '../lib/defaults';
import { createDemoState } from '../lib/demo';
import { buildLiveProps, buildMetricViews } from '../lib/widgetData';

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{231A}-\u{23FF}\u{FE0F}]/u;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) return f === '__tests__' ? [] : sourceFiles(p);
    return /\.tsx?$/.test(f) ? [p] : [];
  });
}

describe('calm start screen', () => {
  it('new users only see the essentials', () => {
    const s = createInitialState().settings;
    const visible = s.dashboardCards.filter((c) => !s.hiddenCards.includes(c));
    expect(visible).toEqual(['calories', 'quick', 'stats', 'challenges']);
    expect(s.homeLayout).toBe(HOME_LAYOUT_VERSION);
  });

  it('resets an old saved layout once, then keeps the user choice', () => {
    const old = createInitialState();
    const raw = JSON.parse(JSON.stringify(old));
    delete raw.settings.homeLayout;
    raw.settings.hiddenCards = ['cycle'];
    const m = migrateState(raw);
    expect(m.settings.hiddenCards).toEqual(DEFAULT_HIDDEN_CARDS);
    expect(m.settings.homeLayout).toBe(HOME_LAYOUT_VERSION);

    // the user switches a card back on -> stays on after the next start
    const custom = { ...m, settings: { ...m.settings, hiddenCards: ['cycle' as const] } };
    const again = migrateState(JSON.parse(JSON.stringify(custom)));
    expect(again.settings.hiddenCards).toEqual(['cycle']);
  });

  it('replaces old emoji avatars by the initial and keeps icon avatars', () => {
    const raw = JSON.parse(JSON.stringify(createInitialState()));
    raw.settings.avatar = '💪';
    expect(migrateState(raw).settings.avatar).toBe('');
    raw.settings.avatar = 'icon:run';
    expect(migrateState(raw).settings.avatar).toBe('icon:run');
  });
});

describe('no emojis', () => {
  it('the app source contains no emoji characters', () => {
    const offenders = sourceFiles(path.join(__dirname, '..')).filter((f) => EMOJI.test(fs.readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('calorie light uses icons', () => {
    for (const eaten of [100, 1500, 2000, 2400, 3000]) {
      const l = calorieLight(eaten, 2000);
      expect(l.icon).toMatch(/^[a-z-]+$/);
    }
  });

  it('widget texts are emoji-free', () => {
    const state = createDemoState('2026-11-18');
    const views = Object.values(buildMetricViews(state, '2026-11-18'));
    for (const v of views) expect(EMOJI.test(`${v.value}${v.label}${v.sub}`)).toBe(false);
    const live = buildLiveProps(state, '2026-11-18');
    expect(live && EMOJI.test(`${live.title}${live.value}${live.sub}`)).toBe(false);
  });
});
