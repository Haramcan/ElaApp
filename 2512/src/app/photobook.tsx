import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HtmlView } from '../components/HtmlView';
import { Button, Card, Field, IconButton, Txt } from '../components/ui';
import { bookMemories, bookTrips, buildBookHtml, COVERS, DEFAULT_BOOK, DEFAULT_TITLE, FORMATS } from '../lib/book';
import { bookImage, exportBook } from '../lib/photobook';
import { photoUri } from '../lib/storage';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import { isVideo, type BookConfig, type BookFormat } from '../lib/types';

const MM = 96 / 25.4; // css px per mm

/** scales the book pages to the width of the preview */
const fit = (html: string, pageWidthMm: number, width: number, cover = false) =>
  html.replace('</style>', `body{zoom:${(width - (cover ? 0 : 24)) / (pageWidthMm * MM)};${cover ? 'padding:0;background:transparent' : ''}}${cover ? '.page{margin:0;box-shadow:none}' : ''}</style>`);

export default function Photobook() {
  const { data, updateSettings } = useStore();
  const names = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const saved = data.settings.book;
  const cfg: BookConfig = useMemo(() => ({ ...DEFAULT_BOOK, ...saved }), [saved]);
  const set = (patch: Partial<BookConfig>) => updateSettings({ book: { ...cfg, ...patch } });
  const [busy, setBusy] = useState('');
  const [coverHtml, setCoverHtml] = useState('');
  const [full, setFull] = useState<string | null>(null);
  const [choose, setChoose] = useState(false);

  const memories = useMemo(() => bookMemories(data, cfg), [data, cfg]);
  const allPast = useMemo(() => bookMemories(data, { ...cfg, excluded: [] }), [data, cfg]);
  const trips = useMemo(() => bookTrips(data), [data]);
  const photos = useMemo(() => {
    const favs = allPast.filter((m) => m.favorite);
    const rest = allPast.filter((m) => !m.favorite);
    return [...favs, ...rest].flatMap((m) => m.photos.filter((p) => !isVideo(p))).slice(0, 60);
  }, [allPast]);
  const f = FORMATS[cfg.format];
  const previewW = Math.min(width - 40, 360);
  const coverH = previewW * (f.h / f.w);

  // live preview of the cover
  const coverKey = JSON.stringify([cfg.cover, cfg.format, cfg.title, cfg.subtitle, cfg.coverPhoto, colors.primary, memories.length]);
  useEffect(() => {
    let alive = true;
    void buildBookHtml({ data, cfg: { ...cfg, bleed: false }, names, accent: colors.primary, img: bookImage, preview: true, coverOnly: true }).then(({ html }) => alive && setCoverHtml(fit(html, f.w, previewW, true)));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverKey, previewW]);

  const openPreview = async () => {
    try {
      setBusy('Vorschau wird gebaut …');
      const { html } = await buildBookHtml({ data, cfg: { ...cfg, bleed: false }, names, accent: colors.primary, img: bookImage, preview: true, onProgress: (d, t) => setBusy(`Vorschau ${Math.round((d / t) * 100)} % …`) });
      setFull(fit(html, f.w, width));
    } catch (e) {
      Alert.alert('Vorschau', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const create = async () => {
    try {
      setBusy('PDF wird erstellt …');
      await exportBook({ data, cfg, names, accent: colors.primary, onProgress: (d, t) => setBusy(`Seite ${d} von ${t} …`) });
    } catch (e) {
      Alert.alert('Fotobuch', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const years = useMemo(() => [...new Set(allPast.map((m) => m.date.slice(0, 4)))], [allPast]);
  const excluded = new Set(cfg.excluded ?? []);
  const toggle = (id: string) => set({ excluded: excluded.has(id) ? [...excluded].filter((x) => x !== id) : [...excluded, id] });

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 22, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Txt variant="small">Alles, was ihr eingetragen habt – Erinnerungen, Reisen, eure Antworten und wichtigen Tage – als gestaltetes Buch. Als PDF zum Drucken bei einer Druckerei, zum Verschenken oder Aufheben.</Txt>

      {/* cover preview */}
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View style={{ width: previewW, height: coverH, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
          {coverHtml ? <HtmlView html={coverHtml} /> : <ActivityIndicator style={{ flex: 1 }} color={colors.muted} />}
        </View>
        <Txt variant="small">{memories.length} Erinnerungen{trips.length && cfg.trips !== false ? ` · ${trips.length} Reisen` : ''} · {f.label}</Txt>
      </View>

      <Section title="Umschlag">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {COVERS.map((c) => (
            <Pressable key={c.value} onPress={() => set({ cover: c.value })} style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: cfg.cover === c.value ? colors.text : colors.card }}>
              <Text style={{ color: cfg.cover === c.value ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 14 }}>{c.label}</Text>
            </Pressable>
          ))}
        </View>
        <Txt variant="small">{COVERS.find((c) => c.value === cfg.cover)?.hint}</Txt>
        {cfg.cover !== 'minimal' && photos.length ? (
          <>
            <Txt variant="label">Titelfoto</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {photos.map((p) => {
                const on = (cfg.coverPhoto ?? null) === p;
                return (
                  <Pressable key={p} onPress={() => set({ coverPhoto: on ? undefined : p })} style={{ borderRadius: 10, borderWidth: 2, borderColor: on ? colors.primary : 'transparent', padding: 1 }}>
                    <Image source={{ uri: photoUri(p) }} style={{ width: 62, height: 62, borderRadius: 8 }} contentFit="cover" />
                  </Pressable>
                );
              })}
            </ScrollView>
            <Txt variant="small">{cfg.coverPhoto ? 'Antippen nochmal = automatisch (erstes Lieblingsfoto).' : 'Automatisch: euer erstes Lieblingsfoto. Tippe eins an, um es zu ändern.'}</Txt>
          </>
        ) : null}
        <Field label="Titel" value={cfg.title ?? ''} onChangeText={(title) => set({ title })} placeholder={DEFAULT_TITLE} />
        <Field label="Untertitel" value={cfg.subtitle ?? ''} onChangeText={(subtitle) => set({ subtitle })} placeholder={`${names.a} & ${names.b}`} />
        <Field label="Widmung (erste Seite)" value={cfg.dedication ?? ''} onChangeText={(dedication) => set({ dedication })} multiline placeholder="z. B. Für jeden Tag mit dir." />
      </Section>

      <Section title="Format">
        {(Object.keys(FORMATS) as BookFormat[]).map((k) => (
          <Pressable key={k} onPress={() => set({ format: k })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1.5, borderColor: cfg.format === k ? colors.text : 'transparent' }}>
            <View style={{ width: 26, alignItems: 'center' }}>
              <View style={{ width: FORMATS[k].w / 11, height: FORMATS[k].h / 11, borderWidth: 1.5, borderColor: colors.text, borderRadius: 2 }} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{FORMATS[k].label}</Text>
              <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{FORMATS[k].hint}</Text>
            </View>
          </Pressable>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>Für die Druckerei (3 mm Beschnitt)</Text>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Bilder und Farben laufen 3 mm über den Rand, damit nach dem Zuschneiden kein weißer Streifen bleibt.</Text>
          </View>
          <Switch value={!!cfg.bleed} onValueChange={(bleed) => set({ bleed })} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
        </View>
      </Section>

      <Section title="Inhalt">
        <Pressable onPress={() => setChoose(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.card, opacity: pressed ? 0.75 : 1 })}>
          <Ionicons name="heart-outline" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>Erinnerungen & Kapitel</Text>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{memories.length} von {allPast.length} im Buch · ein Kapitel pro Jahr</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </Pressable>
        <Toggle label="Reisen" sub={trips.length ? `${trips.length} mit Ablauf, Tagesplan und Kosten` : 'Noch keine geplanten Reisen'} value={cfg.trips !== false} onChange={(trips) => set({ trips })} />
        <Toggle label="Fragen & Antworten" sub="Alle Fragen des Tages, die ihr beide beantwortet habt" value={cfg.questions !== false} onChange={(questions) => set({ questions })} />
        <Toggle label="Wichtige Tage" sub="Geburtstage, Jahrestage …" value={cfg.days !== false} onChange={(days) => set({ days })} />
        <Toggle label="Was noch kommt" sub="Eure offene Bucketlist am Ende" value={!!cfg.bucket} onChange={(bucket) => set({ bucket })} />
      </Section>

      <View style={{ gap: 10 }}>
        <Button title={busy && busy.startsWith('Vorschau') ? busy : 'Ganzes Buch ansehen'} icon="eye-outline" variant="secondary" loading={busy.startsWith('Vorschau')} disabled={!!busy || !memories.length} onPress={() => void openPreview()} />
        <Button title={busy && !busy.startsWith('Vorschau') ? busy : 'PDF erstellen'} icon="document-outline" loading={!!busy && !busy.startsWith('Vorschau')} disabled={!memories.length || !!busy || Platform.OS === 'web'} onPress={() => void create()} />
        {Platform.OS === 'web' ? <Txt variant="small" style={{ textAlign: 'center' }}>Das PDF geht nur in der App auf dem Handy – die Vorschau auch hier.</Txt> : null}
      </View>

      <Card style={{ gap: 8 }}>
        <Txt variant="h2">So wird ein echtes Buch daraus</Txt>
        <Txt variant="small">1. Format wählen, „Für die Druckerei“ einschalten und das PDF erstellen.</Txt>
        <Txt variant="small">2. Bei einer Fotobuch-Druckerei, die eigene PDF-Dateien annimmt, ein Buch im selben Format wählen und das PDF hochladen.</Txt>
        <Txt variant="small">3. Viele Druckereien wollen eine gerade Seitenzahl oder den Umschlag als eigene Datei – das steht jeweils beim Upload. Schick mir sonst, was sie verlangen, dann passe ich das PDF genau an.</Txt>
      </Card>

      <Modal visible={!!full} animationType="slide" onRequestClose={() => setFull(null)}>
        <View style={{ flex: 1, backgroundColor: '#d9d4cd', paddingTop: insets.top }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text style={{ flex: 1, color: '#221D1E', fontFamily: font.serifMedium, fontSize: 18 }}>Vorschau</Text>
            <IconButton icon="close" color="#221D1E" onPress={() => setFull(null)} label="Schließen" />
          </View>
          {full ? <HtmlView html={full} /> : null}
        </View>
      </Modal>

      <Modal visible={choose} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setChoose(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 8 }}>
            <Txt variant="h2" style={{ flex: 1 }}>Erinnerungen & Kapitel</Txt>
            <IconButton icon="close" onPress={() => setChoose(false)} label="Schließen" />
          </View>
          <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30, gap: 14 }} keyboardShouldPersistTaps="handled">
            {years.map((y) => (
              <View key={y} style={{ gap: 8 }}>
                <Text style={{ color: colors.primary, fontFamily: font.serif, fontSize: 28 }}>{y}</Text>
                <TextInput value={cfg.chapters?.[y] ?? ''} onChangeText={(t) => set({ chapters: { ...cfg.chapters, [y]: t } })} placeholder="Kapiteltitel, z. B. Unser erstes Jahr" placeholderTextColor={colors.muted} style={{ fontFamily: font.serifItalic, color: colors.text, fontSize: 17, backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10 }} />
                {allPast.filter((m) => m.date.startsWith(y)).map((m) => {
                  const cover = m.photos.find((p) => !isVideo(p));
                  const on = !excluded.has(m.id);
                  return (
                    <Pressable key={m.id} onPress={() => toggle(m.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: on ? 1 : 0.45 }}>
                      {cover ? <Image source={{ uri: photoUri(cover) }} style={{ width: 44, height: 44, borderRadius: 8 }} contentFit="cover" /> : <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: colors.card }} />}
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{m.title}</Text>
                        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{m.date.split('-').reverse().join('.')}</Text>
                      </View>
                      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.primary : colors.muted} />
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <Txt variant="h2">{title}</Txt>
      {children}
    </View>
  );
}

function Toggle({ label, sub, value, onChange }: { label: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{label}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{sub}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
    </View>
  );
}
