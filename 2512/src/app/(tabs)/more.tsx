import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Group, Page } from '../../components/Page';
import { ListRow } from '../../components/ui';
import { dateKey } from '../../lib/date';
import { thumbUri } from '../../lib/thumbs';
import { eggAlbum } from '../../lib/eggs';
import { progressOf } from '../../lib/hunt';
import { useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import { isVideo, type Memory } from '../../lib/types';

function eggSub(data: ReturnType<typeof useStore>['data']): string {
  const { items, found } = eggAlbum(data, data.settings.me);
  return found ? `${found} von ${items.length} entdeckt 🥚` : 'In der App ist etwas versteckt …';
}

function huntTarget(data: ReturnType<typeof useStore>['data']): Href {
  const me = data.settings.me;
  const play = (data.hunts ?? []).find((h) => h.to === me && h.from !== me && h.startsAt <= Date.now());
  return play ? { pathname: '/hunt/[id]', params: { id: play.id } } : '/hunt/edit';
}
function huntSub(data: ReturnType<typeof useStore>['data']): string {
  const me = data.settings.me;
  const play = (data.hunts ?? []).find((h) => h.to === me && h.from !== me && h.startsAt <= Date.now());
  if (play) return progressOf(play).finishedAt ? `„${play.title}“ – geschafft 🎉` : progressOf(play).startedAt ? `„${play.title}“ – weitersuchen 🧭` : `„${play.title}“ wartet auf dich 🧭`;
  return 'Rätsel, Koordinaten & QR-Codes bis zum Geschenk';
}

function mailSub(data: ReturnType<typeof useStore>['data']): string {
  const me = data.settings.me;
  const n = (data.mails ?? []).filter((m) => !m.readAt && (!me || m.to === me)).length;
  return n ? (n === 1 ? '1 neuer Brief 📬' : `${n} neue Briefe 📬`) : 'Briefe mit Fotos – jederzeit schicken & nachlesen';
}

function lettersSub(data: ReturnType<typeof useStore>['data']): string {
  const me = data.settings.me;
  const waiting = (data.letters ?? []).filter((l) => l.text && !l.openedAt && (!me || l.to === me)).length;
  if (waiting) return waiting === 1 ? '1 Brief wartet auf dich 💌' : `${waiting} Briefe warten auf dich 💌`;
  return 'Briefe für traurige Tage, schlaflose Nächte & mehr';
}

export default function More() {
  const { data } = useStore();
  const past = data.memories.filter((m) => m.date <= dateKey());
  const year = new Date().getFullYear();
  const favCount = past.filter((m) => m.favorite).length;
  const random = () => {
    const m = past[Math.floor(Math.random() * past.length)];
    if (m) router.push({ pathname: '/memory/[id]', params: { id: m.id } });
  };
  // a few photos for the tiles: this year's favourites first
  const pics = useMemo(() => {
    const cover = (m: Memory) => m.photos.find((p) => !isVideo(p)) ?? (m.photos[0] && isVideo(m.photos[0]) ? m.photos[0] : undefined);
    const thisYear = past.filter((m) => m.date.startsWith(String(year)));
    return [...thisYear.filter((m) => m.favorite), ...thisYear, ...past.filter((m) => m.favorite), ...past].map(cover).filter((p, i, a): p is string => !!p && a.indexOf(p) === i).slice(0, 4);
  }, [past, year]);
  const has = past.length > 0;

  return (
    <Page title="Mehr" kicker="Erleben & Zurückblicken" bg="more">
      <View style={{ gap: 12 }}>
        <Tile big title={`Euer ${year}`} hand="als Story zum Durchtippen" icon="sparkles" photos={pics.slice(0, 3)} onPress={has ? () => router.push({ pathname: '/year', params: { y: String(year) } }) : undefined} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Tile title="Diashow" hand={favCount ? 'eure Favoriten' : 'alle Fotos'} icon="play" photos={pics.slice(1, 2)} onPress={has ? () => router.push({ pathname: '/slideshow', params: favCount ? { fav: '1' } : {} }) : undefined} />
          <Tile title="Fotobuch" hand="zum Drucken" icon="book" book photos={pics.slice(0, 1)} onPress={has ? () => router.push('/photobook') : undefined} />
        </View>
      </View>
      <Group title="Zurückblicken">
        <ListRow icon="stats-chart-outline" title="Rückblick" sub="Eure Statistik und Lieblingsorte" onPress={() => router.push('/review')} />
        <ListRow icon="grid-outline" title="Monatsrückblick" sub="Collage eines Monats zum Teilen" onPress={() => router.push('/month')} />
        <ListRow icon="archive-outline" title="Kapsel-Archiv" sub={data.capsules.some((c) => c.openedAt) ? `${data.capsules.filter((c) => c.openedAt).length} geöffnete Zeitkapseln zum Wiederlesen` : 'Geöffnete Zeitkapseln landen hier'} onPress={() => router.push({ pathname: '/capsules', params: { archiv: '1' } })} />
        <ListRow icon="shuffle-outline" title="Zufällige Erinnerung" sub="Lass dich überraschen" onPress={past.length ? random : undefined} />
      </Group>
      <Group title="Füreinander">
        <ListRow icon="egg-outline" title="Geheimnisse" sub={eggSub(data)} onPress={() => router.push('/eggs')} />
        <ListRow icon="map-outline" title="Schatzsuche" sub={huntSub(data)} onPress={() => router.push(huntTarget(data))} />
        <ListRow icon="mail-outline" title="Briefkasten" sub={mailSub(data)} onPress={() => router.push('/mailbox')} />
        <ListRow icon="mail-unread-outline" title="Öffne mich, wenn …" sub={lettersSub(data)} onPress={() => router.push('/letters')} />
        <ListRow icon="mail-open-outline" title="Willkommensbrief" sub={data.welcome?.text ? (data.welcome.seenAt ? 'Wurde geöffnet 💞 – ändern oder neu schreiben' : 'Verschlossen – öffnet sich beim anderen Handy') : 'Ein Brief, der sich als kleine Zeremonie öffnet'} onPress={() => router.push('/welcome-edit')} />
      </Group>
      <Group title="App">
        <ListRow icon="color-palette-outline" title="Aussehen" sub="Farbe, Hintergründe, Herzchen-Effekt" onPress={() => router.push('/appearance')} />
        <ListRow icon="settings-outline" title="Einstellungen" sub="Namen, Benachrichtigungen, App-Sperre" onPress={() => router.push('/settings')} />
        <ListRow icon="sync-outline" title="Mit Partner abgleichen" sub="Online von selbst, per WLAN oder Hotspot" onPress={() => router.push('/sync')} />
        <ListRow icon="save-outline" title="Backup" sub="Alles sichern und wiederherstellen" onPress={() => router.push('/settings')} />
      </Group>
    </Page>
  );
}

/** a picture tile: photo(s) behind a soft gradient, serif title, handwritten line */
function Tile({ title, hand, icon, photos, onPress, big, book }: { title: string; hand: string; icon: React.ComponentProps<typeof Ionicons>['name']; photos: string[]; onPress?: () => void; big?: boolean; book?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flex: big ? undefined : 1, height: big ? 190 : 150, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.cardAlt, transform: [{ scale: pressed ? 0.98 : 1 }], opacity: onPress ? 1 : 0.6 })}>
      {book ? (
        // a tiny book with the cover photo
        <View style={{ position: 'absolute', right: 16, top: 16, width: 62, height: 80, borderRadius: 3, backgroundColor: colors.primary, padding: 6, transform: [{ rotate: '6deg' }], shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6, elevation: 4 }}>
          {photos[0] ? <Image source={{ uri: thumbUri(photos[0]) }} style={{ flex: 1, borderRadius: 1 }} contentFit="cover" /> : null}
        </View>
      ) : photos.length > 1 ? (
        <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
          {photos.map((p) => <Image key={p} source={{ uri: thumbUri(p) }} style={{ flex: 1 }} contentFit="cover" transition={300} />)}
        </View>
      ) : photos[0] ? (
        <Image source={{ uri: thumbUri(photos[0]) }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" transition={300} />
      ) : null}
      {!book ? <LinearGradient colors={['rgba(20,12,14,0.05)', 'rgba(20,12,14,0.62)']} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name={icon} size={15} color={book ? colors.primary : '#fff'} />
          <Text style={{ color: book ? colors.text : '#fff', fontFamily: font.serif, fontSize: big ? 26 : 20 }}>{title}</Text>
        </View>
        <Text style={{ color: book ? colors.muted : 'rgba(255,255,255,0.9)', fontFamily: font.hand, fontSize: big ? 21 : 18, marginTop: -2 }}>{hand}</Text>
      </View>
    </Pressable>
  );
}
