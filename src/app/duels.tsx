import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useToast } from '../components/Toast';
import { shareText } from '../lib/share';
import { Badge, Button, Card, Chip, EmptyState, Icon, Input, ProgressBar, Row, Screen, SectionHeader, Segmented, Txt } from '../components/ui';
import { formatNumber } from '../lib/calc';
import { addDays, formatShortDate } from '../lib/date';
import { applyDuelCode, DUEL_METRICS, duelMessage, encodeDuel, extractDuelCode, myDuelScore } from '../lib/duel';
import { useToday } from '../lib/hooks';
import { confirm } from '../lib/platform';
import { uid, useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Duel, DuelMetric } from '../lib/types';

export default function Duels() {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const toast = useToast();
  const today = useToday();
  const [creating, setCreating] = useState(false);
  const [metric, setMetric] = useState<DuelMetric>('pushups');
  const [days, setDays] = useState<7 | 14 | 30>(7);
  const [code, setCode] = useState('');

  // pick up a duel code from the clipboard automatically
  useEffect(() => {
    let cancelled = false;
    Clipboard.getStringAsync()
      .then((c) => {
        if (!cancelled && c && extractDuelCode(c)) setCode(c);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const create = async () => {
    const duel: Duel = { id: uid('du_'), metric, start: today, end: addDays(today, days - 1), myName: state.profile.name || 'Ich', createdAt: Date.now() };
    actions.saveDuel(duel);
    setCreating(false);
    const score = myDuelScore(state, duel, today);
    await shareText(duelMessage(encodeDuel(duel, score), duel, score, true), () => toast({ message: 'Einladung kopiert – jetzt in WhatsApp einfügen', icon: 'content-copy' }));
  };

  const importCode = () => {
    try {
      const { duel, isNew } = applyDuelCode(state, code, state.profile.name || 'Ich');
      actions.saveDuel(duel);
      setCode('');
      toast({ message: isNew ? `Duell gegen ${duel.opponentName} angenommen!` : `Stand von ${duel.opponentName} aktualisiert`, icon: 'sword-cross' });
      router.push({ pathname: '/duel', params: { id: duel.id } });
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : 'Ungültiger Code', icon: 'alert-circle-outline' });
    }
  };

  const running = state.duels.filter((d) => d.end >= today);
  const finished = state.duels.filter((d) => d.end < today);

  return (
    <Screen edges={['bottom']}>
      <Txt variant="small">Fordere Freunde heraus – z. B. „Wer schafft diese Woche mehr Liegestütze?“. Ihr schickt euch euren Stand per Nachricht, ganz ohne Konto.</Txt>

      {creating ? (
        <Card style={{ gap: 10 }}>
          <Txt variant="h3">Neues Duell</Txt>
          <Row gap={6} wrap>
            {(Object.keys(DUEL_METRICS) as DuelMetric[]).map((m) => (
              <Chip key={m} label={DUEL_METRICS[m].label} icon={DUEL_METRICS[m].icon} selected={metric === m} onPress={() => setMetric(m)} testID={`duel-metric-${m}`} />
            ))}
          </Row>
          <Segmented
            options={[
              { value: 7, label: '1 Woche' },
              { value: 14, label: '2 Wochen' },
              { value: 30, label: '30 Tage' },
            ]}
            value={days}
            onChange={setDays}
          />
          <Txt variant="caption">
            Zeitraum: {formatShortDate(today)} bis {formatShortDate(addDays(today, days - 1))}
          </Txt>
          <Row gap={10}>
            <Button title="Abbrechen" variant="secondary" full={false} style={{ flex: 1 }} onPress={() => setCreating(false)} />
            <Button title="Erstellen & einladen" icon="send" full={false} style={{ flex: 2 }} onPress={() => void create()} testID="duel-create" />
          </Row>
        </Card>
      ) : (
        <Button title="Neues Duell" icon="sword-cross" onPress={() => setCreating(true)} testID="duel-new" />
      )}

      <Card style={{ gap: 8 }}>
        <Txt variant="h3">Code bekommen?</Txt>
        <Input value={code} onChangeText={setCode} placeholder="FITLIFE-DUEL1:…" multiline autoCapitalize="none" autoCorrect={false} testID="duel-code" />
        <Row gap={8}>
          <Button
            small
            variant="secondary"
            title="Einfügen"
            icon="content-paste"
            full={false}
            style={{ flex: 1 }}
            onPress={async () => {
              try {
                setCode(await Clipboard.getStringAsync());
              } catch {
                toast('Zwischenablage nicht verfügbar');
              }
            }}
          />
          <Button small title="Übernehmen" icon="check" full={false} style={{ flex: 1 }} disabled={!extractDuelCode(code)} onPress={importCode} testID="duel-import" />
          <Button small title="QR scannen" icon="qrcode-scan" variant="soft" full={false} style={{ flex: 1 }} onPress={() => router.push('/duel-scan')} testID="duels-scan" />
        </Row>
      </Card>

      <SectionHeader title="Laufende Duelle" />
      {running.length === 0 ? <EmptyState icon="sword-cross" title="Noch kein Duell" text="Starte eins und schick die Einladung an deine Freundin oder Freunde." /> : null}
      {running.map((d) => (
        <DuelCard key={d.id} duel={d} today={today} />
      ))}

      {finished.length > 0 ? <SectionHeader title="Beendet" /> : null}
      {finished.map((d) => (
        <DuelCard key={d.id} duel={d} today={today} />
      ))}
      {finished.length > 0 ? (
        <Button
          small
          variant="ghost"
          title="Beendete Duelle löschen"
          onPress={async () => {
            if (await confirm('Beendete Duelle löschen?', 'Die Ergebnisse werden entfernt.', 'Löschen', true)) finished.forEach((d) => actions.removeDuel(d.id));
          }}
        />
      ) : null}
      <View style={{ height: 4, backgroundColor: colors.bg }} />
    </Screen>
  );
}

function DuelCard({ duel: d, today }: { duel: Duel; today: string }) {
  const { state } = useStore();
  const { colors } = useTheme();
  const m = DUEL_METRICS[d.metric];
  const mine = myDuelScore(state, d, today);
  const theirs = d.opponentScore;
  const max = Math.max(1, mine, theirs ?? 0);
  const over = d.end < today;
  const lead = theirs == null ? null : mine > theirs ? 'me' : mine < theirs ? 'them' : 'tie';
  return (
    <Card style={{ gap: 8 }} onPress={() => router.push({ pathname: '/duel', params: { id: d.id } })} testID={`duel-${d.id}`}>
      <Row justify="space-between">
        <Row gap={8}>
          <Icon name={m.icon} size={20} color={colors.primary} />
          <Txt variant="h3">{m.label}</Txt>
        </Row>
        {over ? (
          <Badge label={lead === 'me' ? 'Gewonnen' : lead === 'them' ? 'Verloren' : lead === 'tie' ? 'Unentschieden' : 'Beendet'} />
        ) : (
          <Badge label={`bis ${formatShortDate(d.end)}`} bg={colors.cardAlt} color={colors.textSecondary} />
        )}
      </Row>
      <View style={{ gap: 4 }}>
        <Row justify="space-between">
          <Txt variant="small" bold>
            {d.myName || 'Ich'} (du)
          </Txt>
          <Txt variant="small" bold>
            {formatNumber(mine)}
          </Txt>
        </Row>
        <ProgressBar value={mine} max={max} color={colors.primary} />
      </View>
      <View style={{ gap: 4 }}>
        <Row justify="space-between">
          <Txt variant="small">{d.opponentName ?? 'Wartet auf Antwort …'}</Txt>
          <Txt variant="small">{theirs == null ? '–' : formatNumber(theirs)}</Txt>
        </Row>
        <ProgressBar value={theirs ?? 0} max={max} color={colors.water} />
      </View>
    </Card>
  );
}
