import Ionicons from '@expo/vector-icons/Ionicons';
import { choosePhotoSource } from '../lib/photoSource';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IntroBookSettings } from '../components/IntroBookSettings';
import { MusicSettings } from '../components/MusicSettings';
import { StylePicker } from '../components/StylePicker';
import { cue, sound } from '../lib/feedback';
import { Txt } from '../components/ui';
import { APP_ICONS, appIconsSupported, applyAppIcon } from '../lib/appIcon';
import { addPhotos, deletePhoto, introBookPhotos, photoUri } from '../lib/storage';
import type { Quality } from '../lib/perf';
import { useStore } from '../lib/store';
import { ACCENTS, font, radius, useTheme } from '../lib/theme';
import { isVideo, type BgPage, type CounterStyle, type IntroStyle, type PageBackground, type ThemeMode, type TouchEffect } from '../lib/types';

const PAGES: { key: BgPage; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'all', label: 'Alle Seiten', icon: 'layers-outline' },
  { key: 'home', label: 'Erinnerungen', icon: 'heart-outline' },
  { key: 'plans', label: 'Pläne', icon: 'compass-outline' },
  { key: 'more', label: 'Mehr', icon: 'ellipsis-horizontal-circle-outline' },
  { key: 'ideas', label: 'Bucketlist', icon: 'list-outline' },
  { key: 'capsules', label: 'Zeitkapseln', icon: 'gift-outline' },
  { key: 'question', label: 'Frage des Tages', icon: 'chatbubbles-outline' },
  { key: 'review', label: 'Rückblick', icon: 'stats-chart-outline' },
];

const STRENGTH: { v: 1 | 2 | 3; label: string }[] = [
  { v: 1, label: 'Dezent' },
  { v: 2, label: 'Mittel' },
  { v: 3, label: 'Kräftig' },
];

export default function Appearance() {
  const { data, updateSettings } = useStore();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const s = data.settings;
  const bgs = s.backgrounds ?? {};
  const [busy, setBusy] = useState<BgPage | null>(null);

  const setBg = (page: BgPage, bg: PageBackground | undefined) => {
    const old = bgs[page]?.photo;
    const next = { ...bgs };
    if (bg) next[page] = bg;
    else delete next[page];
    updateSettings({ backgrounds: next });
    // delete the old photo file if no other page uses it
    if (old && old !== bg?.photo && !Object.entries(next).some(([, b]) => b?.photo === old) && old !== s.introPhoto && !introBookPhotos(s.introBook).includes(old)) deletePhoto(old);
  };

  const intro = s.intro ?? 'book';
  const gatePhoto = s.introPhoto ?? data.memories.find((m) => m.favorite && m.photos.some((p) => !isVideo(p)))?.photos.find((p) => !isVideo(p));
  const setIntroPhoto = (name: string | undefined) => {
    const old = s.introPhoto;
    updateSettings({ introPhoto: name });
    if (old && old !== name && !Object.values(bgs).some((b) => b?.photo === old) && !introBookPhotos(s.introBook).includes(old)) deletePhoto(old);
  };
  const pickIntro = async () => {
    try {
      const source = await choosePhotoSource();
      if (!source) return;
      const [name] = await addPhotos(source, false);
      if (name) setIntroPhoto(name);
    } catch (e) {
      Alert.alert('Foto', e instanceof Error ? e.message : String(e));
    }
  };

  const chooseIcon = async (id: string) => {
    if (await applyAppIcon(id)) updateSettings({ appIcon: id });
    else Alert.alert('App-Icon', 'Das Icon konnte nicht gewechselt werden. Die neuen Symbole brauchen die App-Version 1.9 – einmal neu installieren.');
  };

  const pick = async (page: BgPage) => {
    try {
      setBusy(page);
      const source = await choosePhotoSource();
      if (!source) return;
      const [name] = await addPhotos(source, false);
      if (name) setBg(page, { photo: name, strength: bgs[page]?.strength ?? 1 });
    } catch (e) {
      Alert.alert('Foto', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 30, paddingBottom: insets.bottom + 40 }}>
      <Section title="Farbe">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, columnGap: 6 }}>
          {ACCENTS.map((a) => {
            const active = (s.accent ?? 'rose') === a.key;
            return (
              <Pressable key={a.key} onPress={() => updateSettings({ accent: a.key })} style={{ alignItems: 'center', gap: 6, width: 74 }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, borderWidth: active ? 1.5 : 0, borderColor: colors.text, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: isDark ? a.dark : a.light }} />
                </View>
                <Text style={{ color: active ? colors.text : colors.muted, fontSize: 12, fontFamily: active ? font.sansSemi : font.sans }}>{a.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Segment<ThemeMode> value={s.mode ?? 'system'} onChange={(mode) => updateSettings({ mode })} options={[['system', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']]} />
      </Section>

      <Section title="Stil" hint="Wie die App aussieht und sich bedienen lässt – alles frei kombinierbar.">
        <StylePicker />
      </Section>

      <Section title="Musik" hint="Eure Lieder leise im Hintergrund – mit eigenem Regler.">
        <MusicSettings />
      </Section>

      <Section title="Klänge & Vibration" hint="Kleine, leise Klänge und ein sanftes Tippen beim Bedienen. Die Klänge spielen auch die Taskleisten – jede auf ihre Art.">
        <Row label="Klänge" sub="Tick, Pop, Glöckchen …">
          <Switch value={s.sounds !== false} onValueChange={(v) => updateSettings({ sounds: v })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
        </Row>
        {s.sounds !== false ? (
          <Segment<string> value={String(s.soundVolume ?? 0.5)} onChange={(v) => { updateSettings({ soundVolume: Number(v) }); setTimeout(() => sound('pop'), 50); }} options={[['0.25', 'Leise'], ['0.5', 'Mittel'], ['0.9', 'Laut']]} />
        ) : null}
        <Row label="Vibration" sub="Sanftes Feedback beim Tippen">
          <Switch value={s.haptics !== false} onValueChange={(v) => updateSettings({ haptics: v })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([['tick', 'Tick'], ['pop', 'Pop'], ['page', 'Blättern'], ['chime', 'Glöckchen'], ['heart', 'Herz'], ['plus', 'Neu'], ['close', 'Zu']] as const).map(([k, l]) => (
            <Pressable key={k} onPress={() => cue(k, 'light')} style={({ pressed }) => ({ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: pressed ? colors.cardAlt : colors.card, flexDirection: 'row', alignItems: 'center', gap: 6 })}>
              <Ionicons name="musical-note-outline" size={13} color={colors.primary} />
              <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13 }}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <Txt variant="small">Antippen zum Probehören. Die Klänge folgen der Medien-Lautstärke deines Handys.</Txt>
      </Section>

      <Section title="Flüssigkeit" hint="Automatisch: Wird das Handy langsam, z. B. bei einem Videoanruf, macht die App weniger Effekte.">
        <Segment<Quality> value={s.quality ?? 'auto'} onChange={(v) => updateSettings({ quality: v })} options={[['auto', 'Automatisch'], ['schoen', 'Alle Effekte'], ['leicht', 'Schnell']]} />
      </Section>

      <Section title="Start-Animation" hint="Was beim Öffnen der App passiert. Antippen überspringt sie.">
        <Segment<IntroStyle> value={intro} onChange={(v) => updateSettings({ intro: v })} options={[['book', 'Tor + Buch'], ['gate', 'Nur Tor'], ['simple', 'Schlicht'], ['off', 'Aus']]} />
        {intro === 'book' ? <IntroBookSettings /> : null}
        {intro === 'gate' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14 }}>
            {gatePhoto ? (
              <Image source={{ uri: photoUri(gatePhoto) }} style={{ width: 54, height: 72, borderRadius: 8 }} contentFit="cover" />
            ) : (
              <View style={{ width: 54, height: 72, borderRadius: 8, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="image-outline" size={20} color={colors.faint} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }}>Foto hinter dem Tor</Text>
              <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{s.introPhoto ? 'Euer eigenes Foto' : gatePhoto ? 'Automatisch: euer erstes Favoriten-Foto' : 'Gemalte Abendlandschaft'}</Text>
            </View>
            <Pressable onPress={() => void pickIntro()} hitSlop={6}>
              <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 14 }}>{s.introPhoto ? 'Ändern' : 'Foto wählen'}</Text>
            </Pressable>
            {s.introPhoto ? (
              <Pressable onPress={() => setIntroPhoto(undefined)} hitSlop={8}>
                <Ionicons name="close" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <Txt variant="small">Die neue Einstellung siehst du beim nächsten Öffnen der App.</Txt>
      </Section>

      <Section title="App-Icon" hint={appIconsSupported() ? 'Das Symbol auf deinem Startbildschirm. Android startet die App dabei kurz neu.' : 'Das Icon kann nur in der App auf dem Handy gewechselt werden.'}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 4 }}>
          {APP_ICONS.map((ic) => {
            const active = (s.appIcon ?? 'default') === ic.id;
            return (
              <Pressable key={ic.id} disabled={!appIconsSupported()} onPress={() => void chooseIcon(ic.id)} style={{ alignItems: 'center', gap: 6, width: '24%' }}>
                <View style={{ padding: 3, borderRadius: 20, borderWidth: 1.5, borderColor: active ? colors.text : 'transparent' }}>
                  <Image source={ic.preview} style={{ width: 58, height: 58, borderRadius: 16, borderWidth: 1, borderColor: colors.hairline }} />
                </View>
                <Text style={{ color: active ? colors.text : colors.muted, fontSize: 12, fontFamily: active ? font.sansSemi : font.sans }}>{ic.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Section title="Beim Tippen" hint="Kleine Herzen oder Funken steigen auf, wo du das Display berührst. Probier’s hier aus.">
        <Segment<TouchEffect> value={s.touchEffect ?? 'hearts'} onChange={(touchEffect) => updateSettings({ touchEffect })} options={[['hearts', 'Herzen'], ['sparkles', 'Funkeln'], ['off', 'Aus']]} />
        <View style={{ height: 90, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.faint, fontFamily: font.serifItalic, fontSize: 16 }}>Hier antippen oder wischen</Text>
        </View>
      </Section>

      <Section title="Startseite">
        <Row label="Begrüßung anzeigen" sub="„Guten Morgen, …“ über dem Zähler">
          <Switch value={s.greeting !== false} onValueChange={(v) => updateSettings({ greeting: v })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
        </Row>
        <Row label="Story-Kreise" sub="Neue Story, eigene Storys, Monate & Favoriten">
          <Switch value={s.stories !== false} onValueChange={(v) => updateSettings({ stories: v })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
        </Row>
        <Txt variant="label">Zähler</Txt>
        <Segment<CounterStyle> value={s.counterStyle ?? 'days'} onChange={(counterStyle) => updateSettings({ counterStyle })} options={[['days', 'Tage'], ['full', 'Ausführlich'], ['weeks', 'Wochen']]} />
        {!s.togetherSince ? <Txt variant="small">Der Zähler erscheint, sobald in den Einstellungen „Zusammen seit“ eingetragen ist.</Txt> : null}
      </Section>

      <Section title="Hintergrundbilder" hint="Ein eigenes Foto pro Seite – sanft abgedeckt, damit alles lesbar bleibt. „Alle Seiten“ gilt überall, wo nichts Eigenes gewählt ist.">
        <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 14 }}>
          {PAGES.map((p, i) => {
            const bg = bgs[p.key];
            return (
              <View key={p.key} style={{ paddingVertical: 12, gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.hairline }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {bg ? (
                    <Image source={{ uri: photoUri(bg.photo) }} style={{ width: 40, height: 52, borderRadius: 6 }} contentFit="cover" />
                  ) : (
                    <View style={{ width: 40, height: 52, borderRadius: 6, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={p.icon} size={17} color={colors.faint} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }}>{p.label}</Text>
                    <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{bg ? 'Eigenes Foto' : p.key === 'all' ? 'Kein Foto' : bgs.all ? 'wie „Alle Seiten“' : 'Kein Foto'}</Text>
                  </View>
                  <Pressable onPress={() => void pick(p.key)} disabled={!!busy} hitSlop={6}>
                    <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 14 }}>{busy === p.key ? '…' : bg ? 'Ändern' : 'Foto wählen'}</Text>
                  </Pressable>
                  {bg ? (
                    <Pressable onPress={() => setBg(p.key, undefined)} hitSlop={8} style={{ marginLeft: 6 }}>
                      <Ionicons name="close" size={18} color={colors.muted} />
                    </Pressable>
                  ) : null}
                </View>
                {bg ? (
                  <View style={{ flexDirection: 'row', gap: 6, marginLeft: 52 }}>
                    {STRENGTH.map((o) => (
                      <Pressable key={o.v} onPress={() => setBg(p.key, { ...bg, strength: o.v })} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: bg.strength === o.v ? colors.text : 'transparent', borderWidth: 1, borderColor: bg.strength === o.v ? colors.text : colors.border }}>
                        <Text style={{ color: bg.strength === o.v ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 12.5 }}>{o.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </Section>
    </ScrollView>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Txt variant="h2">{title}</Txt>
        {hint ? <Txt variant="small">{hint}</Txt> : null}
      </View>
      {children}
    </View>
  );
}

function Row({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }}>{label}</Text>
        {sub ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{sub}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Segment<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 999, padding: 3 }}>
      {options.map(([v, label]) => {
        const active = value === v;
        return (
          <Pressable key={v} onPress={() => onChange(v)} style={{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 999, backgroundColor: active ? colors.card : 'transparent' }}>
            <Text style={{ color: active ? colors.text : colors.muted, fontFamily: active ? font.sansSemi : font.sansMedium, fontSize: 13 }} numberOfLines={1}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
