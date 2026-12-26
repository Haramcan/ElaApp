import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StoryPhoto, storyFrame, StoryTextBody, textAnchor, textStyle } from '../components/StoryCanvas';
import { StorySongPicker } from '../components/StorySongPicker';
import { StorySound } from '../components/StorySound';
import { dateKey } from '../lib/date';
import { cue } from '../lib/feedback';
import { deleteMedia, pickMedia, uid, type PhotoSource } from '../lib/storage';
import { useStore } from '../lib/store';
import { font } from '../lib/theme';
import { thumbUri } from '../lib/thumbs';
import { isVideo, type GeoPoint, type StoryMusic, type StoryText } from '../lib/types';
import { useUnsaved } from '../lib/unsaved';

const MAX = 20;
const COLORS = ['#ffffff', '#161314', '#b4566a', '#ffb3c7', '#ffd84d', '#e8662f', '#9be8c4', '#3f7fd6', '#7a4fc0'];
const FONTS: { id: StoryText['font']; label: string; family: string }[] = [
  { id: 'sans', label: 'Klar', family: font.sansSemi },
  { id: 'serif', label: 'Fein', family: font.serifMedium },
  { id: 'hand', label: 'Hand', family: font.handBold },
];
const TRASH = 0.9;

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

type Live = { id: string; x: number; y: number; s: number; r: number };

/** Story bauen wie bei Instagram: Fotos wählen, Text drauf (tippen, schieben, ziehen, drehen), Musik dazu, teilen */
export default function StoryEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, addMemory, updateMemory } = useStore();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const frame = storyFrame(width, height, insets);

  // beim Bearbeiten: der Stand vom Öffnen
  const [opened] = useState(() => (id ? data.memories.find((m) => m.id === id) : undefined));
  const [photos, setPhotos] = useState<string[]>(() => opened?.photos.filter((p) => !isVideo(p)) ?? []);
  const [texts, setTexts] = useState<Record<string, StoryText[]>>(() => opened?.storyTexts ?? {});
  const [music, setMusic] = useState<StoryMusic | undefined>(opened?.storyMusic);
  const [cur, setCur] = useState(0);
  const [editing, setEditing] = useState<StoryText | null>(null);
  const [songs, setSongs] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const info = useRef<{ geo?: GeoPoint; day?: string }>({});
  const added = useRef<string[]>([]);
  const saved = useRef(false);
  const allowLeave = useUnsaved(opened ? 'Änderungen verwerfen?' : 'Story verwerfen?', [photos, texts, music]);

  const photo = photos[Math.min(cur, photos.length - 1)] as string | undefined;
  const list = photo ? (texts[photo] ?? []) : [];

  // abgebrochen: die schon kopierten Fotos wieder wegräumen
  useEffect(
    () => () => {
      if (!saved.current) added.current.forEach((n) => deleteMedia(n, 'photos'));
    },
    [],
  );

  // Zurück-Taste (Android) schließt erst Text oder Musik, nicht gleich die ganze Story
  const sub = !!editing || songs;
  useEffect(() => {
    if (!sub || Platform.OS !== 'android') return;
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      setEditing(null);
      setSongs(false);
      return true;
    });
    return () => h.remove();
  }, [sub]);

  const pick = async (source: PhotoSource) => {
    try {
      setBusy(true);
      const picked = await pickMedia(source, { videos: false });
      if (!picked.length) return;
      added.current.push(...picked.map((m) => m.name));
      const room = MAX - photos.length;
      if (picked.length > room) notify('Fotos', `Eine Story hat höchstens ${MAX} Fotos.`);
      setPhotos((p) => [...p, ...picked.map((m) => m.name)].slice(0, MAX));
      setCur(Math.min(photos.length, MAX - 1));
      info.current.geo ??= picked.find((m) => m.geo)?.geo;
      info.current.day ??= picked.map((m) => m.date).filter((d): d is string => !!d && d <= dateKey()).sort()[0];
    } catch (e) {
      notify('Fotos', e instanceof Error ? e.message : 'Die Fotos konnten nicht gespeichert werden.');
    } finally {
      setBusy(false);
    }
  };
  const drop = () => {
    if (!photo) return;
    setPhotos((p) => p.filter((n) => n !== photo));
    setCur((c) => Math.max(0, Math.min(c, photos.length - 2)));
  };

  const change = (f: (l: StoryText[]) => StoryText[]) => photo && setTexts((t) => ({ ...t, [photo]: f(t[photo] ?? []) }));
  const newText = (y = 0.42): StoryText => ({ id: uid('x_'), text: '', x: 0.5, y, s: 1, r: 0, color: '#ffffff', font: 'sans' });
  const doneText = (t: StoryText) => {
    Keyboard.dismiss();
    setEditing(null);
    const clean = { ...t, text: t.text.trim() };
    change((l) => (!clean.text ? l.filter((x) => x.id !== t.id) : l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? clean : x)) : [...l, clean]));
  };

  const save = () => {
    if (saved.current || !photos.length) return;
    saved.current = true;
    const kept = Object.fromEntries(Object.entries(texts).filter(([p, l]) => photos.includes(p) && l.length));
    const story = { photos, storyTexts: Object.keys(kept).length ? kept : undefined, storyMusic: music };
    let target = id;
    if (opened && id) {
      const now = data.memories.find((m) => m.id === id);
      const others = (now?.photos ?? []).filter((p) => isVideo(p) || !opened.photos.includes(p));
      opened.photos.filter((p) => !isVideo(p) && !photos.includes(p)).forEach((p) => deleteMedia(p, 'photos'));
      const all = [...photos, ...others.filter((p) => !photos.includes(p))];
      updateMemory(id, { ...story, photos: all, cover: Math.max(0, all.indexOf(opened.photos[opened.cover])) });
    } else {
      const first = photos.flatMap((p) => kept[p] ?? [])[0]?.text.split('\n')[0].trim();
      target = addMemory({ ...story, title: first ? [...first].slice(0, 40).join('') : 'Story', date: info.current.day ?? dateKey(), geo: info.current.geo, kind: 'alltag', cover: 0, favorite: false, story: true });
    }
    added.current.filter((n) => !photos.includes(n)).forEach((n) => deleteMedia(n, 'photos'));
    cue('heart', 'success');
    allowLeave();
    router.replace({ pathname: '/story', params: { s: `id:${target}` } });
  };

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={{ position: 'absolute', top: frame.top, left: frame.left, width: frame.w, height: frame.h, borderRadius: 14, overflow: 'hidden', backgroundColor: '#1d191a' }}>
        {photo ? (
          <>
            <StoryPhoto key={photo} name={photo} />
            <Board key={`t${photo}`} list={list} hidden={editing?.id} w={frame.w} h={frame.h} onDrag={setDragging} onEdit={setEditing} onEmpty={(y) => setEditing(newText(Math.min(0.75, Math.max(0.15, y))))} onChange={change} />
          </>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
            <Text style={{ color: '#fff', fontFamily: font.serif, fontSize: 28 }}>Neue Story</Text>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <Pick icon="images" label="Galerie" onPress={() => void pick('library')} disabled={busy} />
              <Pick icon="camera" label="Kamera" onPress={() => void pick('camera')} disabled={busy} />
            </View>
          </View>
        )}
        {busy ? <ActivityIndicator color="#fff" size="large" style={StyleSheet.absoluteFill} /> : null}
      </View>

      <View pointerEvents="box-none" style={{ position: 'absolute', top: frame.top + 10, left: frame.left + 8, width: frame.w - 16, flexDirection: 'row', opacity: dragging || editing ? 0 : 1 }}>
        <Tool icon="close" label="Schließen" onPress={() => router.back()} />
        <View pointerEvents="none" style={{ flex: 1 }} />
        {photo ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {music ? <Tool icon={muted ? 'volume-mute' : 'volume-high'} label={muted ? 'Ton an' : 'Ton aus'} onPress={() => setMuted(!muted)} /> : null}
            <Tool icon="trash-outline" label="Foto entfernen" onPress={drop} />
            <Tool icon="musical-notes" label="Musik" on={!!music} onPress={() => setSongs(true)} />
            <Tool text="Aa" label="Text" onPress={() => setEditing(newText())} />
          </View>
        ) : null}
      </View>

      {photo ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 10, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, opacity: dragging ? 0 : 1 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, alignItems: 'center' }}>
            {photos.map((p, n) => (
              <Pressable key={p} onPress={() => setCur(n)} accessibilityLabel={`Foto ${n + 1}`} style={{ width: 40, height: 56, borderRadius: 8, overflow: 'hidden', borderWidth: 2, borderColor: p === photo ? '#fff' : 'rgba(255,255,255,0.25)' }}>
                <Image source={{ uri: thumbUri(p) }} style={{ flex: 1 }} contentFit="cover" />
              </Pressable>
            ))}
            {photos.length < MAX ? (
              <>
                <Pressable onPress={() => void pick('library')} disabled={busy} accessibilityLabel="Fotos hinzufügen" style={styles.more}>
                  <Ionicons name="add" size={22} color="#fff" />
                </Pressable>
                <Pressable onPress={() => void pick('camera')} disabled={busy} accessibilityLabel="Foto aufnehmen" style={styles.more}>
                  <Ionicons name="camera" size={18} color="#fff" />
                </Pressable>
              </>
            ) : null}
          </ScrollView>
          <Pressable onPress={save} disabled={busy} style={({ pressed }) => ({ backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 22, paddingVertical: 15, opacity: pressed || busy ? 0.7 : 1 })}>
            <Text style={{ color: '#161314', fontFamily: font.sansSemi, fontSize: 15.5 }}>{opened ? 'Speichern' : 'Teilen'}</Text>
          </Pressable>
        </View>
      ) : null}

      {editing ? <TextEditor key={editing.id} start={editing} w={frame.w} onDone={doneText} /> : null}
      {songs ? <StorySongPicker value={music} onChange={(m) => { setMusic(m); setMuted(false); }} onClose={() => { Keyboard.dismiss(); setSongs(false); }} /> : null}
      {music ? <StorySound key={music.file ?? music.url} music={music} paused={!photo || busy} muted={muted} /> : null}
    </GestureHandlerRootView>
  );
}

/** was gerade angefasst ist – liegt neben React, weil Gesten sofort den neuesten Stand brauchen */
class Grab {
  private from: Live | null = null;
  private now: Live | null = null;
  private down = { x: 0, y: 0 };
  private sizes = new Map<string, { w: number; h: number }>();
  size(id: string, s: { w: number; h: number }) {
    this.sizes.set(id, s);
  }
  touch(x: number, y: number) {
    if (!this.from) this.down = { x, y };
  }
  start() {
    return this.from;
  }
  /** oberster Text an dieser Stelle (kleine Texte haben eine größere Fläche) */
  hit(list: StoryText[], w: number, h: number, px: number, py: number) {
    return [...list].reverse().find((t) => {
      const box = this.sizes.get(t.id) ?? { w: 120, h: 44 };
      const dx = px - t.x * w;
      const dy = py - t.y * h;
      const c = Math.cos(-t.r);
      const n = Math.sin(-t.r);
      return Math.abs(dx * c - dy * n) < Math.max(34, (box.w * t.s) / 2 + 12) && Math.abs(dx * n + dy * c) < Math.max(30, (box.h * t.s) / 2 + 12);
    });
  }
  /** nimmt den Text unter dem ersten Finger, sonst den zwischen beiden Fingern */
  take(list: StoryText[], w: number, h: number, mid?: { x: number; y: number }): Live | null {
    if (this.from) return this.now;
    const t = this.hit(list, w, h, this.down.x, this.down.y) ?? (mid && this.hit(list, w, h, mid.x, mid.y));
    if (!t) return null;
    this.from = { id: t.id, x: t.x, y: t.y, s: t.s, r: t.r };
    this.now = this.from;
    return this.now;
  }
  move(p: Partial<Live>) {
    if (this.now) this.now = { ...this.now, ...p };
    return this.now;
  }
  end() {
    const l = this.from ? this.now : null;
    this.from = null;
    this.now = null;
    return l;
  }
}

/** Texte auf dem Bild: ein Finger schiebt, zwei Finger ziehen und drehen, Tippen bearbeitet */
function Board({ list, hidden, w, h, onDrag, onEdit, onEmpty, onChange }: { list: StoryText[]; hidden?: string; w: number; h: number; onDrag: (on: boolean) => void; onEdit: (t: StoryText) => void; onEmpty: (y: number) => void; onChange: (f: (l: StoryText[]) => StoryText[]) => void }) {
  const [grab] = useState(() => new Grab());
  const live = useSharedValue<Live | null>(null);
  const [moving, setMoving] = useState(false);
  const [over, setOver] = useState(false);

  const take = (mid?: { x: number; y: number }) => {
    const l = grab.take(list, w, h, mid);
    if (!l) return;
    live.set(l);
    setMoving(true);
    onDrag(true);
  };
  const release = () => {
    const l = grab.end();
    if (!l) return;
    setMoving(false);
    setOver(false);
    onDrag(false);
    if (l.y > TRASH) {
      cue('tick', 'light');
      onChange((all) => all.filter((t) => t.id !== l.id));
    } else onChange((all) => (all.some((t) => t.id === l.id) ? [...all.filter((t) => t.id !== l.id), { ...all.find((t) => t.id === l.id)!, x: l.x, y: l.y, s: l.s, r: l.r }] : all));
  };

  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(3)
    .averageTouches(true)
    .onBegin((e) => grab.touch(e.x, e.y))
    .onStart(() => take())
    .onUpdate((e) => {
      const b = grab.start();
      if (!b) return;
      const y = Math.min(0.97, Math.max(0.03, b.y + e.translationY / h));
      live.set(grab.move({ x: Math.min(0.97, Math.max(0.03, b.x + e.translationX / w)), y }));
      setOver(y > TRASH);
    })
    .onFinalize(release);
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onStart((e) => take({ x: e.focalX, y: e.focalY }))
    .onUpdate((e) => {
      const b = grab.start();
      if (b) live.set(grab.move({ s: Math.min(5, Math.max(0.4, b.s * e.scale)) }));
    })
    .onFinalize(release);
  const turn = Gesture.Rotation()
    .runOnJS(true)
    .onStart((e) => take({ x: e.anchorX, y: e.anchorY }))
    .onUpdate((e) => {
      const b = grab.start();
      if (!b) return;
      const r = b.r + e.rotation;
      // rastet waagerecht ein
      live.set(grab.move({ r: Math.abs(r) < 0.06 ? 0 : r }));
    })
    .onFinalize(release);
  const tap = Gesture.Tap()
    .runOnJS(true)
    .maxDuration(300)
    .maxDistance(8)
    .onEnd((e, ok) => {
      if (!ok) return;
      const t = grab.hit(list, w, h, e.x, e.y);
      if (t) onEdit(t);
      else onEmpty(e.y / h);
    });

  return (
    <GestureDetector gesture={Gesture.Race(Gesture.Simultaneous(pan, pinch, turn), tap)}>
      <View style={StyleSheet.absoluteFill} accessibilityLabel="Bildfläche">
        {list.map((t) => (
          <Item key={t.id} t={t} live={live} w={w} h={h} hidden={t.id === hidden} onSize={(size) => grab.size(t.id, size)} />
        ))}
        {moving ? (
          <View pointerEvents="none" style={{ position: 'absolute', bottom: 14, alignSelf: 'center', width: 52, height: 52, borderRadius: 26, backgroundColor: over ? '#d3344f' : 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="trash" size={22} color="#fff" />
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
}

function Item({ t, live, w, h, hidden, onSize }: { t: StoryText; live: SharedValue<Live | null>; w: number; h: number; hidden: boolean; onSize: (s: { w: number; h: number }) => void }) {
  const { id, x, y, s, r } = t;
  const style = useAnimatedStyle(() => {
    const l = live.get();
    const p = l && l.id === id ? l : { x, y, s, r };
    return { transform: [{ translateX: (p.x - 0.5) * w }, { translateY: p.y * h }, { rotate: `${p.r}rad` }, { scale: p.s }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[textAnchor(w), { opacity: hidden ? 0 : 1 }, style]}>
      <StoryTextBody t={t} w={w} onLayout={(e) => onSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} />
    </Animated.View>
  );
}

/** Text tippen: Tastatur mit Emojis, darüber Schrift, Kasten und Farben */
function TextEditor({ start, w, onDone }: { start: StoryText; w: number; onDone: (t: StoryText) => void }) {
  const insets = useSafeAreaInsets();
  const [t, setT] = useState(start);
  const k = (w / 390) * 12;
  return (
    <Pressable onPress={() => onDone(t)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.72)', paddingTop: insets.top + 10 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }}>
        {FONTS.map((f) => (
          <Pressable key={f.id} onPress={() => setT({ ...t, font: f.id })} style={{ paddingHorizontal: 13, height: 40, borderRadius: 20, justifyContent: 'center', backgroundColor: t.font === f.id ? '#fff' : 'rgba(255,255,255,0.16)' }}>
            <Text style={{ color: t.font === f.id ? '#161314' : '#fff', fontFamily: f.family, fontSize: f.id === 'hand' ? 19 : 15 }}>{f.label}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => setT({ ...t, box: t.box ? undefined : true })} accessibilityLabel="Kasten hinter dem Text" style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.box ? '#fff' : 'rgba(255,255,255,0.16)' }}>
          <Ionicons name={t.box ? 'square' : 'square-outline'} size={18} color={t.box ? '#161314' : '#fff'} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => onDone(t)} hitSlop={10} style={{ paddingVertical: 10, paddingHorizontal: 4 }}>
          <Text style={{ color: '#fff', fontFamily: font.sansSemi, fontSize: 16.5 }}>Fertig</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 9, marginTop: 16 }}>
        {COLORS.map((c) => (
          <Pressable key={c} onPress={() => setT({ ...t, color: c })} hitSlop={4} accessibilityLabel={`Farbe ${c}`} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: t.color === c ? 3 : 1.5, borderColor: t.color === c ? '#fff' : 'rgba(255,255,255,0.5)', transform: [{ scale: t.color === c ? 1.15 : 1 }] }} />
        ))}
      </View>
      <View style={{ marginTop: 34, alignItems: 'center' }}>
        <TextInput
          value={t.text}
          onChangeText={(text) => setT({ ...t, text })}
          autoFocus
          multiline
          maxLength={300}
          allowFontScaling={false}
          placeholder="Schreib etwas …"
          placeholderTextColor="rgba(255,255,255,0.45)"
          selectionColor="#ffb3c7"
          style={[textStyle(t, w), { width: w * 0.88, maxHeight: 230, paddingHorizontal: k, paddingVertical: k * 0.6, borderRadius: k * 0.85, backgroundColor: t.box ? t.color : 'transparent' }]}
        />
      </View>
    </Pressable>
  );
}

function Tool({ icon, text, label, on, onPress }: { icon?: React.ComponentProps<typeof Ionicons>['name']; text?: string; label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} hitSlop={3} style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#fff' : 'rgba(0,0,0,0.42)', opacity: pressed ? 0.7 : 1 })}>
      {icon ? <Ionicons name={icon} size={icon === 'close' ? 25 : 20} color={on ? '#161314' : '#fff'} /> : <Text style={{ color: '#fff', fontFamily: font.sansSemi, fontSize: 18 }}>{text}</Text>}
    </Pressable>
  );
}

function Pick({ icon, label, onPress, disabled }: { icon: 'images' | 'camera'; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => ({ width: 124, height: 124, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}>
      <Ionicons name={icon} size={32} color="#fff" />
      <Text style={{ color: '#fff', fontFamily: font.sansMedium, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  more: { width: 40, height: 56, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
});
