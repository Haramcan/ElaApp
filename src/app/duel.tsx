import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useToast } from '../components/Toast';
import { Button, Card, EmptyState, Row, Screen, Txt } from '../components/ui';
import { formatNumber } from '../lib/calc';
import { formatShortDate } from '../lib/date';
import { DUEL_METRICS, duelMessage, encodeDuel, myDuelScore } from '../lib/duel';
import { useToday } from '../lib/hooks';
import { shareText } from '../lib/share';
import { confirm } from '../lib/platform';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

export default function DuelDetail() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const toast = useToast();
  const today = useToday();
  const d = state.duels.find((x) => x.id === id);
  if (!d) {
    return (
      <Screen edges={[]}>
        <EmptyState icon="sword-cross" title="Duell nicht gefunden" />
      </Screen>
    );
  }
  const m = DUEL_METRICS[d.metric];
  const mine = myDuelScore(state, d, today);
  const theirs = d.opponentScore;
  const over = d.end < today;
  const diff = theirs == null ? null : mine - theirs;

  const sendScore = () =>
    void shareText(duelMessage(encodeDuel(d, mine), d, mine, !d.opponentName), () => toast({ message: 'Stand kopiert – jetzt in WhatsApp einfügen', icon: 'content-copy' }));

  return (
    <Screen edges={['bottom']}>
      <Card style={{ alignItems: 'center', gap: 6 }}>
        <Txt style={{ fontSize: 40, lineHeight: 48 }}>{m.emoji}</Txt>
        <Txt variant="h2">{m.label}</Txt>
        <Txt variant="caption">
          {formatShortDate(d.start)} – {formatShortDate(d.end)} {over ? '· beendet' : ''}
        </Txt>
      </Card>

      <Row gap={10} align="stretch">
        <Card style={{ flex: 1, alignItems: 'center', gap: 4, borderWidth: 2, borderColor: diff != null && diff >= 0 ? colors.primary : colors.border }}>
          <Txt variant="small">{d.myName || 'Du'}</Txt>
          <Txt variant="title" testID="duel-mine">
            {formatNumber(mine)}
          </Txt>
          <Txt variant="caption">{m.unit}</Txt>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center', gap: 4, borderWidth: 2, borderColor: diff != null && diff < 0 ? colors.water : colors.border }}>
          <Txt variant="small">{d.opponentName ?? 'Gegner'}</Txt>
          <Txt variant="title">{theirs == null ? '–' : formatNumber(theirs)}</Txt>
          <Txt variant="caption">{d.opponentUpdatedAt ? `Stand ${new Date(d.opponentUpdatedAt).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'noch kein Stand'}</Txt>
        </Card>
      </Row>

      <Card style={{ backgroundColor: colors.primarySoft }}>
        <Txt variant="small" center>
          {diff == null
            ? 'Schick die Einladung, damit dein Gegner mitmachen kann.'
            : over
              ? diff > 0
                ? 'Du hast gewonnen! 🏆'
                : diff < 0
                  ? 'Knapp verloren – Revanche?'
                  : 'Unentschieden!'
              : diff > 0
                ? `Du führst mit ${formatNumber(diff)} ${m.unit}. Dranbleiben! 🔥`
                : diff < 0
                  ? `Dir fehlen ${formatNumber(-diff)} ${m.unit} zur Führung. Los geht's! 💪`
                  : 'Gleichstand – jetzt zählt jede Wiederholung!'}
        </Txt>
      </Card>

      <Row gap={10}>
        <Button title="QR zeigen" icon="qrcode" variant="soft" full={false} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/duel-qr', params: { id: d.id } })} testID="duel-show-qr" />
        <Button title="QR scannen" icon="qrcode-scan" variant="soft" full={false} style={{ flex: 1 }} onPress={() => router.push('/duel-scan')} testID="duel-scan-qr" />
      </Row>
      <Txt variant="caption" center>
        Nebeneinander? Ein Handy zeigt den QR-Code, das andere scannt – schon ist der Stand aktuell.
      </Txt>
      <Button title={d.opponentName ? 'Meinen Stand per Nachricht senden' : 'Einladung per Nachricht senden'} icon="send" variant="secondary" onPress={sendScore} testID="duel-send" />
      <Button title="Stand des Gegners eintragen (Code)" icon="content-paste" variant="secondary" onPress={() => router.push('/duels')} />
      <Txt variant="caption" center>
        Der Stand des Gegners aktualisiert sich, wenn du seinen Code einfügst.
      </Txt>
      <View style={{ height: 8 }} />
      <Button
        title="Duell löschen"
        icon="delete"
        variant="danger"
        onPress={async () => {
          if (await confirm('Duell löschen?', 'Das Duell wird auf deinem Handy entfernt.', 'Löschen', true)) {
            actions.removeDuel(d.id);
            router.back();
          }
        }}
      />
    </Screen>
  );
}
