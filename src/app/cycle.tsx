import React, { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Divider, Icon, IconButton, ListItem, ProgressBar, Row, Screen, SectionHeader, Stepper, SwitchRow, Txt } from '../components/ui';
import { averageCycleLength, cycleStatus, PHASE_INFO } from '../lib/cycle';
import { addDays, formatDayLabel } from '../lib/date';
import { useToday } from '../lib/hooks';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

export default function Cycle() {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const today = useToday();
  const [date, setDate] = useState(today);
  const c = state.cycle;
  const status = cycleStatus(state, today);
  const info = status ? PHASE_INFO[status.phase] : null;

  return (
    <Screen edges={['bottom']}>
      <Card padded={false} style={{ paddingHorizontal: 14 }}>
        <SwitchRow
          title="Zyklus-Tracking"
          subtitle="Training- und Ernährungstipps passend zur Zyklusphase"
          value={c.enabled}
          onChange={(v) => actions.updateCycle({ enabled: v })}
          icon="calendar-heart"
          testID="cycle-toggle"
        />
      </Card>

      {c.enabled ? (
        <>
          {status && info ? (
            <Card style={{ gap: 10, backgroundColor: colors.primarySoft }} testID="cycle-status">
              <Row justify="space-between">
                <Row gap={8}>
                  <Icon name={info.icon} size={22} color={colors.primary} />
                  <Txt variant="h2">{info.label}</Txt>
                </Row>
                <Txt bold>
                  Tag {status.day}/{status.length}
                </Txt>
              </Row>
              <ProgressBar value={status.day} max={status.length} />
              <Txt variant="small">
                Nächste Periode voraussichtlich {formatDayLabel(status.nextPeriod, today)} ({status.daysUntilNext === 0 ? 'heute' : `in ${status.daysUntilNext} Tagen`}).
              </Txt>
              <Txt variant="small">Training: {info.training}</Txt>
              <Txt variant="small">Ernährung: {info.food}</Txt>
            </Card>
          ) : (
            <Card>
              <Txt variant="small">Trage den ersten Tag deiner letzten Periode ein, dann berechnet die App Phase und Vorhersage.</Txt>
            </Card>
          )}

          <Card style={{ gap: 10 }}>
            <Txt variant="h3">Periodenbeginn eintragen</Txt>
            <Row justify="space-between">
              <IconButton icon="chevron-left" label="Tag zurück" onPress={() => setDate(addDays(date, -1))} />
              <Txt bold>{formatDayLabel(date, today)}</Txt>
              <IconButton icon="chevron-right" label="Tag vor" onPress={() => setDate(addDays(date, 1))} disabled={date >= today} />
            </Row>
            <Button
              title={c.periodStarts.includes(date) ? 'Eintrag entfernen' : 'Periode hat begonnen'}
              icon={c.periodStarts.includes(date) ? 'close' : 'water'}
              variant={c.periodStarts.includes(date) ? 'secondary' : 'primary'}
              onPress={() => actions.togglePeriodStart(date)}
              testID="cycle-log"
            />
          </Card>

          <Card style={{ gap: 10 }}>
            <Row justify="space-between">
              <Txt>Zykluslänge</Txt>
              <Stepper value={c.cycleLength} onChange={(v) => actions.updateCycle({ cycleLength: v })} min={20} max={45} format={(v) => `${v} Tage`} label="Zykluslänge" />
            </Row>
            <Row justify="space-between">
              <Txt>Periodendauer</Txt>
              <Stepper value={c.periodLength} onChange={(v) => actions.updateCycle({ periodLength: v })} min={2} max={10} format={(v) => `${v} Tage`} label="Periodendauer" />
            </Row>
            {c.periodStarts.length >= 2 ? <Txt variant="caption">Aus deinen Einträgen berechnet: Ø {averageCycleLength(state)} Tage.</Txt> : null}
          </Card>

          {c.periodStarts.length > 0 ? (
            <>
              <SectionHeader title="Verlauf" />
              <Card padded={false} style={{ paddingHorizontal: 14 }}>
                {[...c.periodStarts].reverse().map((d, i) => (
                  <View key={d}>
                    {i > 0 ? <Divider /> : null}
                    <ListItem title={formatDayLabel(d, today)} icon="water" iconColor={colors.danger} right={<IconButton icon="delete-outline" size={18} color={colors.muted} label="Löschen" onPress={() => actions.togglePeriodStart(d)} />} />
                  </View>
                ))}
              </Card>
            </>
          ) : null}
          <Txt variant="caption">Die Vorhersage ist eine Schätzung und nicht zur Verhütung geeignet. Alle Daten bleiben nur auf diesem Handy.</Txt>
        </>
      ) : null}
    </Screen>
  );
}
