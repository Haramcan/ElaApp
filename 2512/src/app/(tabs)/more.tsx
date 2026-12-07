import { router } from 'expo-router';
import React from 'react';

import { Group, Page } from '../../components/Page';
import { ListRow } from '../../components/ui';
import { dateKey } from '../../lib/date';
import { useStore } from '../../lib/store';

export default function More() {
  const { data } = useStore();
  const past = data.memories.filter((m) => m.date <= dateKey());
  const year = new Date().getFullYear();
  const favCount = past.filter((m) => m.favorite).length;
  const random = () => {
    const m = past[Math.floor(Math.random() * past.length)];
    if (m) router.push({ pathname: '/memory/[id]', params: { id: m.id } });
  };
  return (
    <Page title="Mehr" bg="more">
      <Group title="Erleben">
        <ListRow icon="sparkles-outline" title={`Jahresrückblick ${year}`} sub="Euer Jahr als Story zum Durchtippen" onPress={past.length ? () => router.push({ pathname: '/year', params: { y: String(year) } }) : undefined} />
        <ListRow icon="play-circle-outline" title="Diashow" sub={favCount ? 'Eure Favoriten – oder alles' : 'Alle Fotos als ruhige Diashow'} onPress={past.length ? () => router.push({ pathname: '/slideshow', params: favCount ? { fav: '1' } : {} }) : undefined} />
        <ListRow icon="book-outline" title="Fotobuch (PDF)" sub="Zum Drucken oder Verschenken" onPress={past.length ? () => router.push('/photobook') : undefined} />
      </Group>
      <Group title="Zurückblicken">
        <ListRow icon="stats-chart-outline" title="Rückblick" sub="Eure Statistik und Lieblingsorte" onPress={() => router.push('/review')} />
        <ListRow icon="grid-outline" title="Monatsrückblick" sub="Collage eines Monats zum Teilen" onPress={() => router.push('/month')} />
        <ListRow icon="shuffle-outline" title="Zufällige Erinnerung" sub="Lass dich überraschen" onPress={past.length ? random : undefined} />
      </Group>
      <Group title="App">
        <ListRow icon="color-palette-outline" title="Aussehen" sub="Farbe, Hintergründe, Herzchen-Effekt" onPress={() => router.push('/appearance')} />
        <ListRow icon="settings-outline" title="Einstellungen" sub="Namen, Benachrichtigungen, App-Sperre" onPress={() => router.push('/settings')} />
        <ListRow icon="wifi-outline" title="Mit Partner abgleichen" sub="Direkt per WLAN oder Hotspot – ohne Internet" onPress={() => router.push('/sync')} />
        <ListRow icon="paper-plane-outline" title="Per Datei teilen" sub="Erinnerungen z. B. per WhatsApp senden" onPress={() => router.push('/settings')} />
        <ListRow icon="save-outline" title="Backup" sub="Alles sichern und wiederherstellen" onPress={() => router.push('/settings')} />
      </Group>
    </Page>
  );
}
