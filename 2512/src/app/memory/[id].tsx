import Ionicons from '@expo/vector-icons/Ionicons';
import { cue } from '../../lib/feedback';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, FlatList, Linking, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Txt } from '../../components/ui';
import { RouteSketch, RouteStats, routeStats, RouteTimeline } from '../../components/RouteMap';
import { HeartBurst, Pop, Rise } from '../../components/Motion';
import { VoicePlayer } from '../../components/Voice';
import { countdown, dateKey, formatLong, relative } from '../../lib/date';
import { kindInfo } from '../../lib/kinds';
import { sharePackage } from '../../lib/partner';
import { songLink } from '../../lib/song';
import { previewUri } from '../../lib/storage';
import { thumbUri } from '../../lib/thumbs';
import { usePeople, useStore } from '../../lib/store';
import { font, radius, useTheme } from '../../lib/theme';
import { isVideo, type Memory, type Person } from '../../lib/types';

export default function MemoryDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, toggleFavorite, deleteMemory, combineMemories } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const people = usePeople();
  const [sending, setSending] = useState(false);
  const memory = data.memories.find((m) => m.id === id);

  if (!memory) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.bg }}>
        <Txt>Diese Erinnerung gibt es nicht mehr.</Txt>
        <Button title="Zurück" onPress={() => router.back()} variant="secondary" />
      </View>
    );
  }

  const kind = kindInfo(memory.kind);
  const sameDay = data.memories.filter((o) => o.id !== memory.id && o.date === memory.date);

  const combine = (other: Memory) => {
    const doIt = () => {
      combineMemories(memory.id, other.id);
      cue('chime', 'success');
    };
    const msg = `„${other.title}“ wird in diese Erinnerung übernommen: ${other.photos.length} Fotos, Notizen und Sichtweisen kommen dazu.`;
    if (Platform.OS === 'web') {
      if ((globalThis as any).confirm?.(msg)) doIt();
      return;
    }
    Alert.alert('Zusammenführen?', msg, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Zusammenführen', onPress: doIt },
    ]);
  };
  const hasPhotos = memory.photos.length > 0;
  const heroH = Math.round(width * 1.2);
  const isFuture = memory.date > dateKey();

  const sendToPartner = async () => {
    setSending(true);
    try {
      await sharePackage(data, { only: memory });
    } catch (e) {
      Alert.alert('Senden', e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  const remove = () => {
    const doIt = () => {
      deleteMemory(memory.id);
      router.back();
    };
    if (Platform.OS === 'web') {
      if ((globalThis as any).confirm?.('Erinnerung wirklich löschen?')) doIt();
      return;
    }
    Alert.alert('Erinnerung löschen?', `„${memory.title}“ und ${memory.photos.length} Foto(s) werden von diesem Handy gelöscht.`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: doIt },
    ]);
  };

  const fav = () => {
    cue(memory.favorite ? 'tick' : 'heart', 'light');
    toggleFavorite(memory.id);
  };

  const meta = [kind.label, memory.time ? `${memory.time} Uhr` : undefined].filter(Boolean).join('  ·  ').toUpperCase();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        {hasPhotos ? (
          <View>
            <FlatList
              data={memory.photos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(p, i) => `${p}-${i}`}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
              renderItem={({ item, index }) => (
                <Pressable onPress={() => router.push({ pathname: '/viewer', params: { id: memory.id, index: String(index) } })}>
                  <Image source={{ uri: previewUri(item) }} style={{ width, height: heroH, backgroundColor: colors.cardAlt }} contentFit="cover" transition={250} />
                  {isVideo(item) ? (
                    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="play-circle" size={64} color="rgba(255,255,255,0.92)" />
                    </View>
                  ) : null}
                </Pressable>
              )}
            />
            <LinearGradient pointerEvents="none" colors={['rgba(15,12,13,0.35)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 90 }} />
            {memory.photos.length > 1 ? (
              <View style={{ position: 'absolute', bottom: 16, alignSelf: 'center', flexDirection: 'row', gap: 6 }}>
                {memory.photos.slice(0, 12).map((_, i) => (
                  <View key={i} style={{ width: i === page ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.55)' }} />
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          <View style={{ height: insets.top + 64 }} />
        )}

        <Rise index={1} style={{ paddingHorizontal: 22, paddingTop: 26, gap: 22 }}>
          <View style={{ gap: 10 }}>
            <Txt variant="label">{meta}</Txt>
            <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 }}>{memory.title || 'Ohne Titel'}</Text>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 15, lineHeight: 22 }}>
              {formatLong(memory.date)} · {isFuture ? countdown(memory.date) : relative(memory.date)}
            </Text>
            {memory.place ? (
              <Pressable disabled={!memory.geo} onPress={() => router.push({ pathname: '/map', params: { focus: memory.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="location-outline" size={15} color={colors.muted} />
                <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 15, textDecorationLine: memory.geo ? 'underline' : 'none', textDecorationColor: colors.faint }}>{memory.place}</Text>
              </Pressable>
            ) : null}
            {memory.rating ? (
              <View style={{ flexDirection: 'row', gap: 4, marginTop: 2 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Ionicons key={n} name={n <= memory.rating! ? 'heart' : 'heart-outline'} size={14} color={n <= memory.rating! ? colors.primary : colors.faint} />
                ))}
              </View>
            ) : null}
          </View>

          {memory.draft ? (
            <Pressable onPress={() => router.push({ pathname: '/edit', params: { id: memory.id } })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, opacity: pressed ? 0.75 : 1 })}>
              <Ionicons name="create-outline" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }}>Schnell festgehalten</Text>
                <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>Titel, Notiz und Song später ergänzen</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.faint} />
            </Pressable>
          ) : null}

          {isFuture ? (
            <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.hairline, paddingVertical: 18, alignItems: 'center', gap: 4 }}>
              <Text style={{ color: colors.text, fontFamily: font.serifItalic, fontSize: 26 }}>{countdown(memory.date)}</Text>
              <Txt variant="small">Geplant – danach einfach Fotos ergänzen</Txt>
            </View>
          ) : null}

          {memory.note ? <Text style={{ color: colors.text, fontFamily: font.sans, fontSize: 16.5, lineHeight: 27 }}>{memory.note}</Text> : null}

          {memory.route ? (
            <View style={{ gap: 16 }}>
              <Txt variant="label">Unser Weg</Txt>
              <RouteSketch route={memory.route} width={width - 44} />
              <RouteStats items={routeStats(memory.route)} />
              <RouteTimeline startedAt={memory.route.startedAt} stops={memory.route.stops} photos={memory.photos} />
              {memory.route.points.length > 1 || memory.route.stops.some((s) => s.lat != null) ? <Button title="Auf der echten Karte" icon="map-outline" variant="secondary" onPress={() => router.push({ pathname: '/route/[id]', params: { id: memory.id } })} /> : null}
            </View>
          ) : null}

          {memory.song ? (
            <Pressable onPress={() => void Linking.openURL(songLink(memory.song!))} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.7 : 1 })}>
              {memory.song.thumb ? (
                <Image source={{ uri: memory.song.thumb }} style={{ width: 52, height: 52, borderRadius: 6 }} />
              ) : (
                <View style={{ width: 52, height: 52, borderRadius: 6, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="musical-notes-outline" size={22} color={colors.muted} />
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="label">Lied des Tages</Txt>
                <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 18 }} numberOfLines={1}>{memory.song.title || 'Song'}</Text>
              </View>
              <Ionicons name="play-circle-outline" size={30} color={colors.text} />
            </Pressable>
          ) : null}

          {(['a', 'b'] as Person[]).map((who) => {
            const p = memory.perspectives?.[who];
            if (!p || (!p.text && !p.voice)) return null;
            return (
              <View key={who} style={{ gap: 10, borderLeftWidth: 2, borderLeftColor: who === 'a' ? colors.primary : colors.faint, paddingLeft: 16 }}>
                <Txt variant="label">{people[who]}</Txt>
                {p.text ? <Txt variant="quote">„{p.text}“</Txt> : null}
                {p.voice ? <VoicePlayer name={p.voice} sec={p.voiceSec} /> : null}
              </View>
            );
          })}

          {memory.photos.length > 1 ? (
            <View style={{ gap: 12 }}>
              <Txt variant="label">{memory.photos.length} Fotos & Videos</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
                {memory.photos.map((p, i) => (
                  <Pressable key={`${p}-${i}`} onPress={() => router.push({ pathname: '/viewer', params: { id: memory.id, index: String(i) } })}>
                    <Image source={{ uri: thumbUri(p) }} style={{ width: (width - 44 - 6) / 3, aspectRatio: 1, borderRadius: 4, backgroundColor: colors.cardAlt }} contentFit="cover" transition={200} />
                    {isVideo(p) ? <Ionicons name="play-circle" size={22} color="rgba(255,255,255,0.9)" style={{ position: 'absolute', right: 5, bottom: 5 }} /> : null}
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {sameDay.length ? (
            <View style={{ gap: 10 }}>
              <Txt variant="label">Am selben Tag</Txt>
              {sameDay.map((o) => (
                <View key={o.id} style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 10 }}>
                  <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 18 }} numberOfLines={1}>{o.title}</Text>
                  <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13.5, lineHeight: 19 }}>
                    {o.photos.length} Fotos{o.note ? ' · mit Notiz' : ''}. War das dasselbe Date? Dann zu einer Erinnerung zusammenführen – alle Fotos, Notizen und Sichtweisen bleiben erhalten.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button title="Ansehen" variant="secondary" onPress={() => router.push({ pathname: '/memory/[id]', params: { id: o.id } })} style={{ flex: 1 }} />
                    <Button title="Zusammenführen" icon="git-merge-outline" onPress={() => combine(o)} style={{ flex: 1.4 }} />
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', justifyContent: 'space-around', backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 14, marginTop: 6 }}>
            <Action icon="create-outline" label="Bearbeiten" onPress={() => router.push({ pathname: '/edit', params: { id: memory.id } })} />
            {hasPhotos ? <Action icon="albums-outline" label="Story" onPress={() => router.push({ pathname: '/story', params: { s: `id:${memory.id}` } })} /> : null}
            {memory.photos.filter((p) => !isVideo(p)).length > 1 ? <Action icon="play-outline" label="Diashow" onPress={() => router.push({ pathname: '/slideshow', params: { id: memory.id } })} /> : null}
            {hasPhotos ? <Action icon="image-outline" label="Als Bild" onPress={() => router.push({ pathname: '/share-card', params: { id: memory.id } })} /> : null}
            {Platform.OS !== 'web' ? <Action icon="paper-plane-outline" label={sending ? '…' : 'Senden'} onPress={sending ? undefined : () => void sendToPartner()} /> : null}
          </View>

          <Button title="Erinnerung löschen" variant="danger" onPress={remove} />
        </Rise>
      </ScrollView>

      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
        <RoundButton icon="chevron-back" onPress={() => router.back()} onPhoto={hasPhotos} label="Zurück" />
        <Pop trigger={memory.favorite}>
          <RoundButton icon={memory.favorite ? 'heart' : 'heart-outline'} onPress={fav} onPhoto={hasPhotos} tint={memory.favorite ? colors.primary : undefined} label="Favorit" />
          <HeartBurst fire={memory.favorite} color={colors.primary} />
        </Pop>
      </View>
    </View>
  );
}

function RoundButton({ icon, onPress, onPhoto, tint, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void; onPhoto: boolean; tint?: string; label: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} hitSlop={8} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: onPhoto ? 'rgba(255,253,250,0.85)' : colors.card, opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name={icon} size={20} color={tint ?? (onPhoto ? '#1F1B1C' : colors.text)} />
    </Pressable>
  );
}

/** round action button with a small label under it */
function Action({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ alignItems: 'center', gap: 6, minWidth: 64, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={20} color={colors.text} />
      </View>
      <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
}
