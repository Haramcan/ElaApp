import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React from 'react';
import { Alert, Platform, View } from 'react-native';

import { Card, ListItem, Row, Screen, Segmented, Stepper, SwitchRow, Txt, TILE } from '../../components/ui';
import { lockSupport, unlockApp } from '../../lib/appLock';
import { useStore } from '../../lib/store';

export default function AppSettings() {
  const { state, actions } = useStore();
  const s = state.settings;
  const set = actions.updateSettings;

  const toggleLock = async (on: boolean) => {
    if (!on) {
      // turning it off also needs the owner
      if (Platform.OS === 'web' || (await unlockApp('App-Sperre ausschalten'))) set({ appLock: false });
      return;
    }
    const support = await lockSupport();
    if (support === 'none') {
      Alert.alert('Nicht möglich', 'Richte zuerst Face ID, einen Fingerabdruck oder einen Gerätecode in den Systemeinstellungen ein.');
      return;
    }
    if (await unlockApp('App-Sperre einschalten')) set({ appLock: true });
  };

  return (
    <Screen edges={['bottom']}>
      <Txt variant="label">Darstellung</Txt>
      <Card style={{ gap: 12 }}>
        <Txt bold>Design</Txt>
        <Segmented
          testIDPrefix="theme"
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Hell' },
            { value: 'dark', label: 'Dunkel' },
          ]}
          value={s.theme}
          onChange={(v) => set({ theme: v })}
        />
        <ListItem
          title="Mehr Aussehen-Optionen"
          subtitle="Akzentfarbe, Echtes Schwarz, Schriftgröße, Startseite"
          icon="palette-outline" tint={TILE.pink}
          chevron
          onPress={() => router.push('/settings/appearance')}
          testID="app-appearance"
        />
        <Txt bold>Energieeinheit</Txt>
        <Segmented
          options={[
            { value: 'kcal', label: 'kcal' },
            { value: 'kJ', label: 'kJ' },
          ]}
          value={s.energyUnit}
          onChange={(v) => set({ energyUnit: v })}
        />
        <Txt bold>Gewichtseinheit</Txt>
        <Segmented
          options={[
            { value: 'kg', label: 'Kilogramm' },
            { value: 'lb', label: 'Pfund (lb)' },
          ]}
          value={s.weightUnit}
          onChange={(v) => set({ weightUnit: v })}
        />
        <Txt bold>Wochenbeginn</Txt>
        <Segmented
          options={[
            { value: 'mo', label: 'Montag' },
            { value: 'su', label: 'Sonntag' },
          ]}
          value={s.weekStartsMonday ? 'mo' : 'su'}
          onChange={(v) => set({ weekStartsMonday: v === 'mo' })}
        />
      </Card>

      <Txt variant="label">Ernährung</Txt>
      <Card padded={false} style={{ paddingHorizontal: 14 }}>
        <SwitchRow
          title="Trainingskalorien gutschreiben"
          subtitle="Verbrannte Kalorien erhöhen dein Tagesbudget"
          value={s.eatBackExercise}
          onChange={(v) => set({ eatBackExercise: v })}
          icon="fire" tint={TILE.orange}
        />
        {s.eatBackExercise ? (
          <Row justify="space-between" style={{ paddingBottom: 12 }}>
            <Txt variant="small">Anteil gutschreiben</Txt>
            <Stepper value={s.eatBackPercent} onChange={(v) => set({ eatBackPercent: v })} step={10} min={10} max={100} format={(v) => `${v} %`} label="Anteil" />
          </Row>
        ) : null}
        <SwitchRow title="Joker-Tag für die Serie" subtitle="Ein verpasster Tag pro Woche lässt deine Serie nicht reißen ❄️" value={s.streakFreeze} onChange={(v) => set({ streakFreeze: v })} icon="snowflake" tint={TILE.blue} />
        <SwitchRow title="Nutri-Score anzeigen" value={s.showNutriScore} onChange={(v) => set({ showNutriScore: v })} icon="alpha-a-box" tint={TILE.green} />
      </Card>

      <Txt variant="label">Wasser</Txt>
      <Card style={{ gap: 12 }}>
        <Row justify="space-between">
          <Txt>Glasgröße</Txt>
          <Stepper value={s.glassSizeMl} onChange={(v) => set({ glassSizeMl: v })} step={50} min={100} max={1000} format={(v) => `${v} ml`} label="Glasgröße" />
        </Row>
        <Row justify="space-between">
          <Txt>Flaschengröße</Txt>
          <Stepper value={s.bottleSizeMl} onChange={(v) => set({ bottleSizeMl: v })} step={50} min={200} max={2000} format={(v) => `${v} ml`} label="Flaschengröße" />
        </Row>
      </Card>

      <Txt variant="label">Training</Txt>
      <Card padded={false} style={{ paddingHorizontal: 14 }}>
        <Row justify="space-between" style={{ paddingVertical: 10 }}>
          <Txt>Standard-Belastung</Txt>
          <Stepper value={s.workoutWorkSec} onChange={(v) => set({ workoutWorkSec: v })} step={5} min={10} max={120} format={(v) => `${v} s`} label="Belastung" />
        </Row>
        <Row justify="space-between" style={{ paddingVertical: 10 }}>
          <Txt>Pause zwischen Übungen</Txt>
          <Stepper value={s.workoutRestSec} onChange={(v) => set({ workoutRestSec: v })} step={5} min={0} max={120} format={(v) => `${v} s`} label="Pause" />
        </Row>
        <SwitchRow title="5-Sekunden-Countdown" subtitle="Vor dem Workout-Start" value={s.countdownBeforeWorkout} onChange={(v) => set({ countdownBeforeWorkout: v })} icon="timer-outline" tint={TILE.orange} />
        <SwitchRow title="Bildschirm anlassen" subtitle="Während geführter Workouts" value={s.keepScreenOn} onChange={(v) => set({ keepScreenOn: v })} icon="cellphone-screenshot" tint={TILE.gray} />
      </Card>

      <Txt variant="label">Krafttraining / Gym</Txt>
      <Card padded={false} style={{ paddingHorizontal: 14 }}>
        <Row justify="space-between" style={{ paddingVertical: 10 }}>
          <Txt style={{ flex: 1 }}>Gewichtssteigerung</Txt>
          <Stepper value={s.gymWeightStep} onChange={(v) => set({ gymWeightStep: v })} step={0.5} min={0.5} max={10} format={(v) => `${String(v).replace('.', ',')} kg`} label="Steigerung" />
        </Row>
        <Row justify="space-between" style={{ paddingVertical: 10 }}>
          <Txt style={{ flex: 1 }}>Standard-Satzpause</Txt>
          <Stepper value={s.gymRestSec} onChange={(v) => set({ gymRestSec: v })} step={15} min={15} max={300} format={(v) => `${v} s`} label="Satzpause" />
        </Row>
        <SwitchRow title="Sprachansagen" subtitle="„Noch zehn Sekunden“, Übungsnamen im Workout" value={s.voiceCues} onChange={(v) => set({ voiceCues: v })} icon="account-voice" tint={TILE.blue} />
        <SwitchRow title="Pausen-Timer automatisch" subtitle="Startet, sobald du einen Satz abhakst" value={s.gymAutoRest} onChange={(v) => set({ gymAutoRest: v })} icon="timer-outline" tint={TILE.orange} />
        <SwitchRow
          title="Gym-Modus (große Ansicht)"
          subtitle="Eine Übung, riesige Knöpfe – auch im Training oben rechts umschaltbar"
          value={s.gymBigMode}
          onChange={(v) => set({ gymBigMode: v })}
          icon="gesture-tap-button" tint={TILE.red}
          testID="gym-big-switch"
        />
        <SwitchRow title="Bildschirm anlassen im Gym" subtitle="Display geht während des Trainings nicht aus" value={s.gymKeepAwake} onChange={(v) => set({ gymKeepAwake: v })} icon="cellphone-lock" tint={TILE.gray} />
      </Card>

      <Txt variant="label">Gerät</Txt>
      <Card padded={false} style={{ paddingHorizontal: 14 }}>
        <SwitchRow
          title="Schrittzähler verwenden"
          subtitle={Platform.OS === 'android' ? 'Zählt Schritte, während die App geöffnet ist' : 'Liest die Schritte von heute aus der Bewegungs-App'}
          value={s.usePedometer}
          onChange={(v) => set({ usePedometer: v })}
          icon="shoe-print" tint={TILE.green}
        />
        <SwitchRow title="Haptisches Feedback" subtitle="Vibration bei Aktionen" value={s.haptics} onChange={(v) => set({ haptics: v })} icon="vibrate" tint={TILE.purple} />
        {s.haptics ? (
          <View style={{ paddingBottom: 12, gap: 8 }}>
            <Txt variant="small">Stärke</Txt>
            <Segmented
              testIDPrefix="haptic"
              options={[
                { value: 'light', label: 'Leicht' },
                { value: 'normal', label: 'Mittel' },
                { value: 'strong', label: 'Stark' },
              ]}
              value={s.hapticStrength}
              onChange={(v) => {
                set({ hapticStrength: v });
                if (Platform.OS !== 'web') void Haptics.impactAsync(v === 'light' ? Haptics.ImpactFeedbackStyle.Soft : v === 'strong' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
              }}
            />
          </View>
        ) : null}
      </Card>

      <Txt variant="label">Privatsphäre</Txt>
      <Card padded={false} style={{ paddingHorizontal: 14 }}>
        <SwitchRow
          title="App-Sperre"
          subtitle={Platform.OS === 'web' ? 'Nur in der installierten App verfügbar' : 'Mit Face ID, Fingerabdruck oder Gerätecode entsperren'}
          value={s.appLock}
          onChange={(v) => void toggleLock(v)}
          icon="lock-outline" tint={TILE.teal}
          testID="app-lock-switch"
        />
        {s.appLock ? (
          <View style={{ paddingBottom: 12, gap: 8 }}>
            <Txt variant="small">Sperren nach</Txt>
            <Segmented
              options={[
                { value: 0, label: 'Sofort' },
                { value: 60, label: '1 Min.' },
                { value: 300, label: '5 Min.' },
                { value: 900, label: '15 Min.' },
              ]}
              value={s.appLockGraceSec}
              onChange={(v) => set({ appLockGraceSec: v })}
            />
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}
