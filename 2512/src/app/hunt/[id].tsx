import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';

import { HuntPlay } from '../../components/HuntPlay';
import { MapIcon } from '../../components/TreasureArt';
import { Button, Txt } from '../../components/ui';
import { loadDraft, progressOf, sealDraft, startProgress } from '../../lib/hunt';
import { useStore } from '../../lib/store';
import { font, useTheme } from '../../lib/theme';
import type { Hunt, HuntProgress } from '../../lib/types';

const nowMs = () => Date.now();

/** Schatzsuche spielen – "test" spielt den Entwurf durch, ohne etwas zu speichern */
export default function HuntScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === 'test') return <TestRun />;
  return <RealRun id={id} />;
}

function TestRun() {
  const [hunt] = useState<Hunt | null>(() => {
    const d = loadDraft();
    return d ? sealDraft(d) : null;
  });
  const [p, setP] = useState<HuntProgress | null>(() => (hunt ? startProgress(hunt) : null));
  if (!hunt || !p) return <Empty text="Kein Entwurf gefunden." />;
  return (
    <>
      <Stack.Screen options={{ title: `Testlauf: ${hunt.title}` }} />
      <HuntPlay hunt={hunt} progress={p} onProgress={setP} test />
    </>
  );
}

function RealRun({ id }: { id: string }) {
  const { data, setHuntProgress } = useStore();
  const h = data.hunts?.find((x) => x.id === id);
  if (!h) return <Empty text="Diese Schatzsuche gibt es nicht (mehr)." />;
  const me = data.settings.me;
  if (me && me === h.from) {
    return (
      <Empty text="Das ist deine eigene Schatzsuche – spiel sie als Testlauf im Editor.">
        <Button title="Zum Editor" onPress={() => router.replace('/hunt/edit')} />
      </Empty>
    );
  }
  if (h.startsAt > nowMs()) return <Empty text="Noch ein bisschen Geduld … 🤫" />;
  return (
    <>
      <Stack.Screen options={{ title: h.title }} />
      <HuntPlay hunt={h} progress={progressOf(h)} onProgress={(p) => setHuntProgress(h.id, p)} />
    </>
  );
}

function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 14 }}>
      <MapIcon size={110} />
      <Txt variant="small" style={{ textAlign: 'center' }}>
        {text}
      </Txt>
      {children}
      <Text style={{ color: colors.muted, fontFamily: font.sans }} onPress={() => router.back()}>
        Zurück
      </Text>
    </View>
  );
}
