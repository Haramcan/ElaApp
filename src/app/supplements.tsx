import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Chip, Divider, EmptyState, Icon, IconButton, Input, Row, Screen, SwitchRow, TimeField, Txt } from '../components/ui';
import { formatTime } from '../lib/date';
import { useToday } from '../lib/hooks';
import { confirm, useHaptics } from '../lib/platform';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { ReminderTime, Supplement } from '../lib/types';

const PRESETS: { name: string; dose: string; hour: number }[] = [
  { name: 'Kreatin', dose: '5 g', hour: 9 },
  { name: 'Vitamin D', dose: '1.000 IE', hour: 9 },
  { name: 'Magnesium', dose: '300 mg', hour: 21 },
  { name: 'Omega-3', dose: '1 Kapsel', hour: 13 },
  { name: 'Eisen', dose: '1 Tablette', hour: 9 },
  { name: 'Multivitamin', dose: '1 Tablette', hour: 9 },
  { name: 'Proteinshake', dose: '30 g', hour: 18 },
];

export default function Supplements() {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const haptics = useHaptics();
  const today = useToday();
  const [edit, setEdit] = useState<(Partial<Supplement> & { times: ReminderTime[] }) | null>(null);
  const taken = state.suppLog[today] ?? {};
  const active = state.supplements.filter((s) => s.enabled);

  return (
    <Screen edges={['bottom']}>
      {active.length > 0 ? (
        <Card style={{ gap: 4 }} testID="supp-today">
          <Txt variant="h3">Heute</Txt>
          {active.map((s, i) => (
            <View key={s.id}>
              {i > 0 ? <Divider /> : null}
              <Pressable
                onPress={() => {
                  haptics.tap();
                  actions.toggleSupplementTaken(today, s.id);
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!taken[s.id] }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}
                testID={`supp-take-${s.name}`}
              >
                <Icon name={taken[s.id] ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'} color={taken[s.id] ? colors.success : colors.muted} />
                <View style={{ flex: 1 }}>
                  <Txt bold>{s.name}</Txt>
                  <Txt variant="caption">
                    {[s.dose, s.times.map((t) => formatTime(t.hour, t.minute)).join(', ')].filter(Boolean).join(' · ')}
                  </Txt>
                </View>
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      {edit ? (
        <Card style={{ gap: 10 }}>
          <Txt variant="h3">{edit.id ? 'Bearbeiten' : 'Neues Supplement'}</Txt>
          <Input label="Name" value={edit.name ?? ''} onChangeText={(t) => setEdit({ ...edit, name: t })} placeholder="z. B. Kreatin" maxLength={40} testID="supp-name" />
          <Input label="Dosis (optional)" value={edit.dose ?? ''} onChangeText={(t) => setEdit({ ...edit, dose: t })} placeholder="z. B. 5 g" maxLength={30} />
          <SwitchRow title="Erinnern" value={edit.remind ?? true} onChange={(v) => setEdit({ ...edit, remind: v })} icon="bell-outline" />
          {(edit.remind ?? true)
            ? edit.times.map((t, i) => (
                <Row key={i} justify="space-between">
                  <TimeField hour={t.hour} minute={t.minute} onChange={(h, m) => setEdit({ ...edit, times: edit.times.map((x, j) => (j === i ? { hour: h, minute: m } : x)) })} />
                  <IconButton icon="delete-outline" color={colors.danger} label="Uhrzeit entfernen" disabled={edit.times.length <= 1} onPress={() => setEdit({ ...edit, times: edit.times.filter((_, j) => j !== i) })} />
                </Row>
              ))
            : null}
          {(edit.remind ?? true) && edit.times.length < 4 ? (
            <Button small variant="soft" title="Uhrzeit hinzufügen" icon="plus" onPress={() => setEdit({ ...edit, times: [...edit.times, { hour: 20, minute: 0 }] })} />
          ) : null}
          <Row gap={10}>
            <Button title="Abbrechen" variant="secondary" full={false} style={{ flex: 1 }} onPress={() => setEdit(null)} />
            <Button
              title="Speichern"
              full={false}
              style={{ flex: 1 }}
              disabled={!edit.name?.trim()}
              testID="supp-save"
              onPress={() => {
                actions.saveSupplement({ id: edit.id, name: edit.name!.trim(), dose: edit.dose?.trim() ?? '', times: edit.times, remind: edit.remind ?? true, enabled: edit.enabled ?? true });
                setEdit(null);
              }}
            />
          </Row>
        </Card>
      ) : (
        <>
          <Button title="Supplement hinzufügen" icon="plus" onPress={() => setEdit({ times: [{ hour: 9, minute: 0 }], remind: true })} testID="supp-add" />
          <Txt variant="small" bold>
            Schnell hinzufügen
          </Txt>
          <Row gap={6} wrap>
            {PRESETS.filter((p) => !state.supplements.some((s) => s.name === p.name)).map((p) => (
              <Chip key={p.name} label={p.name} onPress={() => actions.saveSupplement({ name: p.name, dose: p.dose, times: [{ hour: p.hour, minute: 0 }], remind: true, enabled: true })} testID={`supp-preset-${p.name}`} />
            ))}
          </Row>
        </>
      )}

      {state.supplements.length === 0 && !edit ? <EmptyState icon="pill" title="Noch keine Supplements" text="Lege z. B. Kreatin oder Vitamin D an – die App erinnert dich und du hakst sie ab." /> : null}

      {state.supplements.length > 0 ? (
        <Card padded={false} style={{ paddingHorizontal: 14 }}>
          {state.supplements.map((s, i) => (
            <View key={s.id}>
              {i > 0 ? <Divider /> : null}
              <Row gap={8} style={{ paddingVertical: 10 }}>
                <Icon name="pill" color={s.enabled ? colors.primary : colors.muted} />
                <View style={{ flex: 1 }}>
                  <Txt bold>{s.name}</Txt>
                  <Txt variant="caption">{s.remind ? `Erinnerung ${s.times.map((t) => formatTime(t.hour, t.minute)).join(', ')}` : 'Ohne Erinnerung'}</Txt>
                </View>
                <IconButton icon="pencil" size={18} color={colors.primary} label="Bearbeiten" onPress={() => setEdit({ ...s })} />
                <IconButton
                  icon="delete-outline"
                  size={18}
                  color={colors.muted}
                  label="Löschen"
                  onPress={async () => {
                    if (await confirm('Supplement löschen?', `„${s.name}“ wird entfernt.`, 'Löschen', true)) actions.removeSupplement(s.id);
                  }}
                />
              </Row>
            </View>
          ))}
        </Card>
      ) : null}
      <Txt variant="caption">Hinweis: Nahrungsergänzungsmittel ersetzen keine ausgewogene Ernährung. Bei Fragen zur Dosierung Arzt oder Apotheke fragen.</Txt>
    </Screen>
  );
}
