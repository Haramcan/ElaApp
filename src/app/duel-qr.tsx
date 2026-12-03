import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { QrCode } from '../components/QrCode';
import { Button, Card, EmptyState, Icon, Screen, Txt } from '../components/ui';
import { useTheme } from '../lib/theme';
import { formatNumber } from '../lib/calc';
import { DUEL_METRICS, encodeDuel, myDuelScore } from '../lib/duel';
import { useToday } from '../lib/hooks';
import { useStore } from '../lib/store';

/** Shows the own duel status as QR code – the other phone scans it (no server, no messenger) */
export default function DuelQr() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state } = useStore();
  const { colors } = useTheme();
  const today = useToday();
  const d = state.duels.find((x) => x.id === id);
  if (!d) {
    return (
      <Screen edges={['bottom']}>
        <EmptyState icon="qrcode" title="Duell nicht gefunden" />
      </Screen>
    );
  }
  const score = myDuelScore(state, d, today);
  const m = DUEL_METRICS[d.metric];
  return (
    <Screen edges={['bottom']}>
      <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
        <Icon name={m.icon} size={32} color={colors.primary} />
        <Txt variant="h2" center>
          {m.label}
        </Txt>
        <QrCode value={encodeDuel(d, score)} size={260} testID="duel-qr" />
        <Txt variant="h3">
          Dein Stand: {formatNumber(score)} {m.unit}
        </Txt>
        <Txt variant="small" center>
          Lass das andere Handy diesen Code scannen: In FitLife unter{'\n'}Mehr → Duelle → „QR scannen“.
        </Txt>
      </Card>
      <View style={{ gap: 8 }}>
        <Txt variant="label">Danach umgekehrt</Txt>
        <Button title="Jetzt den Code des anderen scannen" icon="qrcode-scan" onPress={() => router.replace('/duel-scan')} testID="duel-qr-scan" />
      </View>
    </Screen>
  );
}
