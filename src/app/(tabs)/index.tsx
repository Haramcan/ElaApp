import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { ProgressRing } from '../../components/charts';
import { CycleCard, DrinksCard, SupplementsCard, WeekRingCard } from '../../components/DashboardCards';
import { WellbeingCard } from '../../components/WellbeingCard';
import { Badge, Button, Card, glassSurface, Icon, IconButton, NumberInput, ProgressBar, Row, Screen, Txt } from '../../components/ui';
import { energyValue, formatNumber, formatWeight } from '../../lib/calc';
import { calorieLight, macroWord } from '../../lib/calorieMode';
import { dateKey, formatDuration, greeting, parseKey } from '../../lib/date';
import { useNow, useToday } from '../../lib/hooks';
import { useHaptics } from '../../lib/platform';
import { challengeProgress, daySummary, latestWeightKg, streakInfo, workoutsThisWeek } from '../../lib/selectors';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import type { DashboardCardId } from '../../lib/types';

const TIPS = [
  'Trink vor jeder Mahlzeit ein Glas Wasser – das hilft beim Sättigungsgefühl.',
  'Eiweiß in jeder Mahlzeit hält länger satt und schützt deine Muskeln.',
  '10 Liegestütze zwischendurch bringen mehr, als du denkst. Kleine Schritte zählen.',
  'Schlaf ist Training für deinen Stoffwechsel: 7–9 Stunden sind ideal.',
  'Gemüse zuerst essen: viel Volumen, wenig Kalorien.',
  'Wiege dich immer zur gleichen Zeit – am besten morgens nach dem Aufstehen.',
  'Ein kurzer Spaziergang nach dem Essen stabilisiert den Blutzucker.',
  'Plane deine Snacks – dann greifst du seltener spontan zu Süßem.',
  'Gewicht schwankt täglich um bis zu 1–2 kg. Achte auf den Trend, nicht den Einzelwert.',
  'Treppe statt Aufzug: kleine Alltagsbewegungen summieren sich.',
];

export default function Today() {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const haptics = useHaptics();
  const today = useToday();
  const s = useMemo(() => daySummary(state, today), [state, today]);
  const cp = useMemo(() => challengeProgress(state, today), [state, today]);
  const streakData = useMemo(() => streakInfo(state, today), [state, today]);
  const streak = streakData.days;
  const unit = state.settings.energyUnit;
  const over = s.remaining < 0;
  const [editSteps, setEditSteps] = useState(false);
  const [stepsDraft, setStepsDraft] = useState<number | null>(null);
  const tip = TIPS[parseKey(today).getDate() % TIPS.length];
  const hide = state.settings.hideCalories;
  const light = calorieLight(s.eaten, s.goal);
  const workouts = workoutsThisWeek(state, today);
  const glass = state.settings.glassSizeMl;

  const addWater = (ml: number) => {
    if (ml < 0 && s.water <= 0) return;
    haptics.tap();
    const before = s.water;
    actions.addWater(today, ml);
    if (ml > 0 && before < s.waterGoal && before + ml >= s.waterGoal) haptics.success();
  };

  const openSteps = () => {
    setStepsDraft(s.steps);
    setEditSteps(!editSteps);
  };

  const sections: Record<DashboardCardId, React.ReactNode> = {
    calories: (
      <Card testID="calorie-card" onPress={() => router.push('/nutrition')} style={{ gap: 18 }}>
        <Row gap={18}>
          <ProgressRing
            size={164}
            stroke={12}
            progress={s.goal > 0 ? s.eaten / s.goal : 0}
            color={hide ? colors[light.tone] : over ? colors.danger : colors.primary}
          >
            {hide ? (
              <View style={{ alignItems: 'center', gap: 4, paddingHorizontal: 18 }}>
                <Icon name={light.icon} size={30} color={colors[light.tone]} />
                <Txt variant="small" bold center testID="kcal-light">
                  {light.label}
                </Txt>
              </View>
            ) : (
              <>
                <Txt testID="kcal-remaining" color={over ? colors.danger : colors.text} style={styles.bigNumber}>
                  {formatNumber(energyValue(state.settings.ringMode === 'eaten' ? s.eaten : Math.abs(s.remaining), unit))}
                </Txt>
                <Txt variant="caption">{state.settings.ringMode === 'eaten' ? `${unit} gegessen` : over ? `${unit} zu viel` : `${unit} übrig`}</Txt>
              </>
            )}
          </ProgressRing>
          <View style={{ flex: 1, gap: 12 }}>
            {hide ? (
              <Txt variant="small">{light.hint}</Txt>
            ) : (
              <>
                <MiniStat label="Gegessen" value={formatNumber(energyValue(s.eaten, unit))} />
                <MiniStat label="Ziel" value={formatNumber(energyValue(s.goal, unit))} />
                <MiniStat label="Bewegung" value={s.burned > 0 ? `+${formatNumber(energyValue(s.burned, unit))}` : '0'} color={s.burned > 0 ? colors.fire : undefined} />
              </>
            )}
          </View>
        </Row>
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />
        <Row gap={14} align="flex-start">
          <Macro label="Eiweiß" value={s.protein} goal={s.macroGoals.protein} color={colors.protein} hide={hide} />
          <Macro label="Kohlenhydr." value={s.carbs} goal={s.macroGoals.carbs} color={colors.carbs} hide={hide} />
          <Macro label="Fett" value={s.fat} goal={s.macroGoals.fat} color={colors.fat} hide={hide} />
        </Row>
      </Card>
    ),
    quick: (
      <Row justify="space-between" style={{ paddingHorizontal: 6 }}>
        <QuickAction icon="barcode-scan" label="Scannen" onPress={() => router.push('/scan')} testID="qa-scan" />
        <QuickAction icon="magnify" label="Suchen" onPress={() => router.push('/food/search')} testID="qa-search" />
        <QuickAction icon="camera-outline" label="Foto" onPress={() => router.push('/food/photo')} testID="qa-photo" />
        <QuickAction icon="run" label="Aktivität" onPress={() => router.push('/workout/log')} testID="qa-workout" />
      </Row>
    ),
    stats: (
      <>
        <Card testID="rings-card">
          <Row justify="space-between" align="flex-start">
            <DayRing
              testID="water-glass"
              icon="water-outline"
              color={colors.water}
              progress={s.waterGoal > 0 ? s.water / s.waterGoal : 0}
              value={`${formatNumber(s.water / 1000, 2)} l`}
              valueTestID="water-amount"
              label={`+ ${glass} ml`}
              a11y={`Wasser ${formatNumber(s.water / 1000, 2)} von ${formatNumber(s.waterGoal / 1000, 2)} Litern. Tippen fügt ${glass} ml hinzu, lange drücken entfernt ein Glas.`}
              onPress={() => addWater(glass)}
              onLongPress={() => addWater(-glass)}
            />
            <DayRing
              testID="steps-card"
              icon="shoe-print"
              color={colors.primary}
              progress={s.stepsGoal > 0 ? s.steps / s.stepsGoal : 0}
              value={formatNumber(s.steps)}
              label="Schritte"
              a11y={`Schritte ${formatNumber(s.steps)} von ${formatNumber(s.stepsGoal)}`}
              onPress={openSteps}
            />
            <DayRing
              icon="dumbbell"
              color={colors.fire}
              progress={state.goals.workoutsPerWeek > 0 ? workouts / state.goals.workoutsPerWeek : 0}
              value={`${workouts}/${state.goals.workoutsPerWeek}`}
              label="Trainings"
              a11y={`Trainings diese Woche ${workouts} von ${state.goals.workoutsPerWeek}`}
              onPress={() => router.push('/training')}
            />
          </Row>
        </Card>
        {editSteps ? (
          <Card>
            <NumberInput label="Schritte heute" value={stepsDraft} onChange={setStepsDraft} decimals={0} min={0} max={200000} testID="steps-input" />
            <Row gap={8} style={{ marginTop: 10 }}>
              <Button title="Abbrechen" variant="secondary" full={false} style={{ flex: 1 }} onPress={() => setEditSteps(false)} />
              <Button
                title="Speichern"
                full={false}
                style={{ flex: 1 }}
                testID="steps-save"
                disabled={stepsDraft == null || stepsDraft < 0}
                onPress={() => {
                  actions.setSteps(today, stepsDraft ?? 0);
                  setEditSteps(false);
                }}
              />
            </Row>
            <Txt variant="caption" style={{ marginTop: 8 }}>
              {state.settings.usePedometer ? 'Schritte werden automatisch über den Schrittzähler deines Handys erfasst, wenn verfügbar.' : 'Automatischer Schrittzähler ist in den Einstellungen deaktiviert.'}
            </Txt>
          </Card>
        ) : null}
      </>
    ),
    challenges: (
      <Card testID="challenge-card" style={{ gap: 4 }}>
        <Pressable onPress={() => router.push('/challenge')} accessibilityRole="button" testID="challenges-all" style={{ paddingBottom: 6 }}>
          <Row justify="space-between">
            <Txt variant="h3">Challenges</Txt>
            <Row gap={2}>
              <Txt variant="small">{cp.total ? `${cp.completed} von ${cp.total}` : 'Einrichten'}</Txt>
              <Icon name="chevron-right" size={18} color={colors.muted} />
            </Row>
          </Row>
        </Pressable>
        {cp.total === 0 ? (
          <Pressable onPress={() => router.push('/settings/challenges')}>
            <Txt variant="small">Lege kleine Tagesziele an, zum Beispiel 10 Liegestütze.</Txt>
          </Pressable>
        ) : (
          cp.items.map(({ challenge: c, done, complete }) => (
            <Row key={c.id} gap={12} style={{ paddingVertical: 6 }}>
              <Pressable
                testID={`challenge-done-${c.exerciseId}`}
                accessibilityRole="button"
                accessibilityLabel={`${c.name} erledigen`}
                accessibilityState={{ disabled: complete }}
                disabled={complete}
                hitSlop={6}
                onPress={() => {
                  actions.setChallengeProgress(today, c.id, c.target);
                  haptics.success();
                }}
              >
                <ProgressRing size={30} stroke={3} progress={c.target > 0 ? done / c.target : 0} color={colors.primary}>
                  {complete ? (
                    <View style={[styles.checkFill, { backgroundColor: colors.primary }]}>
                      <Icon name="check" size={16} color={colors.onPrimary} />
                    </View>
                  ) : null}
                </ProgressRing>
              </Pressable>
              <Pressable
                onPress={() => router.push({ pathname: '/challenge', params: { id: c.id } })}
                style={{ flex: 1 }}
                accessibilityRole="button"
                accessibilityLabel={`${c.name}: ${done} von ${c.target}`}
              >
                <Row justify="space-between">
                  <Txt color={complete ? colors.textSecondary : colors.text}>
                    {c.target}
                    {c.unit === 'sec' ? ' s' : '×'} {c.name}
                  </Txt>
                  <Txt variant="small" style={{ fontVariant: ['tabular-nums'] }}>
                    {done}/{c.target}
                  </Txt>
                </Row>
              </Pressable>
            </Row>
          ))
        )}
      </Card>
    ),
    water: (
      <Card testID="water-card">
        <Row justify="space-between">
          <Row gap={8}>
            <Icon name="water-outline" color={colors.water} />
            <Txt variant="h3">Wasser</Txt>
          </Row>
          <Txt variant="small">
            {formatNumber(s.water / 1000, 2)} / {formatNumber(s.waterGoal / 1000, 2)} l
          </Txt>
        </Row>
        <View style={{ marginVertical: 12 }}>
          <ProgressBar value={s.water} max={s.waterGoal} color={colors.water} height={6} />
        </View>
        <Row gap={8}>
          <IconButton icon="minus" label="Glas entfernen" bg={colors.cardAlt} onPress={() => addWater(-glass)} disabled={s.water <= 0} testID="water-minus" />
          <Button small title={`+ ${glass} ml`} variant="soft" onPress={() => addWater(glass)} full={false} style={{ flex: 1 }} testID="water-plus-glass" />
          <Button small title={`+ ${state.settings.bottleSizeMl} ml`} variant="soft" onPress={() => addWater(state.settings.bottleSizeMl)} full={false} style={{ flex: 1 }} testID="water-bottle" />
        </Row>
      </Card>
    ),
    fastWeight: (
      <Row gap={10} align="stretch">
        <FastingMini />
        <Card style={{ flex: 1, gap: 6 }} onPress={() => router.push('/weight')} testID="weight-card">
          <Row gap={6}>
            <Icon name="scale-bathroom" size={18} color={colors.textSecondary} />
            <Txt variant="small">Gewicht</Txt>
          </Row>
          <Txt variant="h2">{formatWeight(latestWeightKg(state), state.settings.weightUnit)}</Txt>
          <Txt variant="caption">Ziel {formatWeight(state.profile.targetWeightKg, state.settings.weightUnit)}</Txt>
          {!state.weights.some((w) => w.date === dateKey()) ? <Badge label="Heute eintragen" /> : null}
        </Card>
      </Row>
    ),
    wellbeing: <WellbeingCard date={today} />,
    shortcuts: (
      <Row gap={10} align="stretch">
        <Card style={{ flex: 1, gap: 6 }} onPress={() => router.push('/food/suggest')} testID="dash-suggest">
          <Icon name="silverware-variant" color={colors.textSecondary} />
          <Txt variant="small" bold>
            Was kann ich noch essen?
          </Txt>
          <Txt variant="caption">{hide ? 'Passend zu deinem Tag' : `Ideen für ${formatNumber(Math.max(0, energyValue(s.remaining, unit)))} ${unit}`}</Txt>
        </Card>
        <Card style={{ flex: 1, gap: 6 }} onPress={() => router.push('/review')} testID="dash-review">
          <Icon name="chart-box-outline" color={colors.textSecondary} />
          <Txt variant="small" bold>
            Wochenrückblick
          </Txt>
          <Txt variant="caption">Deine Woche auf einen Blick</Txt>
        </Card>
      </Row>
    ),
    tip: (
      <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Icon name="lightbulb-outline" color={colors.textSecondary} />
        <Txt variant="small" style={{ flex: 1 }}>
          {tip}
        </Txt>
      </Card>
    ),
    week: <WeekRingCard date={today} />,
    supplements: <SupplementsCard date={today} />,
    drinks: <DrinksCard date={today} />,
    cycle: <CycleCard date={today} />,
  };
  const visible = state.settings.dashboardCards.filter((id) => !state.settings.hiddenCards.includes(id));

  const bg = state.settings.homeBg;
  return (
    <Screen
      contentStyle={{ gap: 16 }}
      background={
        bg ? (
          <>
            <Image source={{ uri: bg }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors testID="home-bg" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, opacity: state.settings.homeBgDim }]} />
          </>
        ) : undefined
      }
    >
      <Row justify="space-between" align="flex-end" style={{ paddingTop: 6, paddingHorizontal: 2 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="label" color={colors.textSecondary}>
            {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Txt>
          <Txt variant="h1" numberOfLines={1}>
            {greeting()}
            {state.profile.name ? `, ${state.profile.name}` : ''}
          </Txt>
        </View>
        <Pressable onPress={() => router.push('/achievements')} accessibilityRole="button" accessibilityLabel={`Serie: ${streak} Tage`} style={{ marginBottom: 4 }}>
          <Row gap={4} style={[glassSurface(colors), { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }]}>
            <Icon name={streakData.frozen.length > 0 ? 'snowflake' : 'fire'} size={17} color={streak > 0 ? colors.fire : colors.muted} />
            <Txt bold testID="streak">
              {streak}
            </Txt>
          </Row>
        </Pressable>
      </Row>

      {visible.map((id) => (
        <React.Fragment key={id}>{sections[id]}</React.Fragment>
      ))}
      <Pressable onPress={() => router.push('/settings/appearance')} testID="dash-customize" accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 8 }}>
        <Row gap={6}>
          <Icon name="tune-variant" size={16} color={colors.textSecondary} />
          <Txt variant="small">Startseite anpassen</Txt>
        </Row>
      </Pressable>
    </Screen>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View>
      <Txt variant="caption">{label}</Txt>
      <Txt color={color} style={{ fontSize: 18, lineHeight: 23, fontWeight: '500', fontVariant: ['tabular-nums'] }}>
        {value}
      </Txt>
    </View>
  );
}

function Macro({ label, value, goal, color, hide }: { label: string; value: number; goal: number; color: string; hide?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Txt variant="caption" numberOfLines={1}>
        {label}
      </Txt>
      <ProgressBar value={value} max={goal} color={color} height={4} />
      <Txt variant="small" numberOfLines={1} color={value > goal * 1.1 ? colors.warning : colors.text} style={{ fontVariant: ['tabular-nums'] }}>
        {hide ? macroWord(value, goal) : `${formatNumber(value)} / ${formatNumber(goal)} g`}
      </Txt>
    </View>
  );
}

function DayRing({
  icon,
  color,
  progress,
  value,
  label,
  a11y,
  onPress,
  onLongPress,
  testID,
  valueTestID,
}: {
  icon: string;
  color: string;
  progress: number;
  value: string;
  label: string;
  a11y: string;
  onPress: () => void;
  onLongPress?: () => void;
  testID?: string;
  valueTestID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 8, opacity: pressed ? 0.7 : 1 })}
    >
      <ProgressRing size={72} stroke={7} progress={progress} color={color}>
        <Icon name={icon} size={24} color={color} />
      </ProgressRing>
      <View style={{ alignItems: 'center' }}>
        <Txt testID={valueTestID} style={{ fontSize: 16, lineHeight: 21, fontWeight: '600', fontVariant: ['tabular-nums'] }} numberOfLines={1}>
          {value}
        </Txt>
        <Txt variant="caption" numberOfLines={1}>
          {label}
        </Txt>
      </View>
    </Pressable>
  );
}

function QuickAction({ icon, label, onPress, testID }: { icon: string; label: string; onPress: () => void; testID?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ alignItems: 'center', gap: 6, width: 72, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={[glassSurface(colors), { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' }]}>
        <Icon name={icon} size={24} color={colors.primary} />
      </View>
      <Txt variant="caption" color={colors.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

function FastingMini() {
  const { state } = useStore();
  const { colors } = useTheme();
  const active = state.fasting.active;
  const now = useNow(30000, !!active);
  const elapsed = active ? now - active.start : 0;
  const target = (active?.targetHours ?? state.fasting.targetHours) * 3600000;
  return (
    <Card style={{ flex: 1, gap: 6 }} onPress={() => router.push('/fasting')} testID="fasting-card">
      <Row gap={6}>
        <Icon name="timer-sand" size={18} color={colors.textSecondary} />
        <Txt variant="small">Fasten</Txt>
      </Row>
      {active ? (
        <>
          <Txt variant="h2">{formatDuration(elapsed)}</Txt>
          <ProgressBar value={elapsed} max={target} height={4} />
          <Txt variant="caption">{elapsed >= target ? 'Ziel erreicht' : `Ziel ${active.targetHours} h`}</Txt>
        </>
      ) : (
        <>
          <Txt variant="h2">
            {state.fasting.targetHours}:{24 - state.fasting.targetHours}
          </Txt>
          <Txt variant="caption">Tippe zum Starten</Txt>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  bigNumber: { fontSize: 40, lineHeight: 46, fontWeight: '300', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  checkFill: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
