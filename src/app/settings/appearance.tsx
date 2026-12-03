import React from 'react';
import { Image, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Button, Card, Divider, Icon, IconButton, Row, Screen, Segmented, SwitchRow, Txt, TILE } from '../../components/ui';
import { deletePhotoFile, pickBackground } from '../../lib/photos';
import { notify } from '../../lib/platform';
import { APP_ICONS, applyAppIcon } from '../../lib/appIcon';
import { useStore } from '../../lib/store';
import { ACCENTS, radius, useTheme } from '../../lib/theme';
import type { AccentColor, AppIconId, DashboardCardId, FontScale } from '../../lib/types';

const CARD_LABELS: Record<DashboardCardId, { label: string; icon: string }> = {
  calories: { label: 'Kalorien & Makros', icon: 'fire' },
  quick: { label: 'Schnellaktionen', icon: 'lightning-bolt' },
  water: { label: 'Wasser', icon: 'cup-water' },
  challenges: { label: 'Tages-Challenges', icon: 'arm-flex' },
  stats: { label: 'Schritte & Trainings', icon: 'shoe-print' },
  week: { label: 'Wochenziel-Ring', icon: 'circle-double' },
  supplements: { label: 'Supplements', icon: 'pill' },
  drinks: { label: 'Koffein & Alkohol', icon: 'coffee-outline' },
  cycle: { label: 'Zyklus', icon: 'calendar-heart' },
  fastWeight: { label: 'Fasten & Gewicht', icon: 'timer-sand' },
  wellbeing: { label: 'Schlaf & Stimmung', icon: 'weather-night' },
  shortcuts: { label: 'Ideen & Rückblick', icon: 'lightbulb-on-outline' },
  tip: { label: 'Tipp des Tages', icon: 'lightbulb-outline' },
};

const AVATARS = ['', '💪', '🏋️', '🏃', '🧘', '🚴', '🥗', '🔥', '⚡', '🦁', '🐺', '🦊', '🐼', '🌸', '🌟', '😎', '👑', '❤️'];

export default function Appearance() {
  const { state, actions } = useStore();
  const { colors, isDark } = useTheme();
  const s = state.settings;
  const set = actions.updateSettings;
  const order = s.dashboardCards;

  const move = (id: DashboardCardId, dir: -1 | 1) => {
    const list = [...order];
    const i = list.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set({ dashboardCards: list });
  };
  const chooseIcon = async (id: AppIconId) => {
    const prev = s.appIcon;
    set({ appIcon: id });
    if (Platform.OS === 'web') return;
    const ok = await applyAppIcon(id);
    if (!ok) {
      set({ appIcon: prev });
      notify('App-Icon', 'Dein Gerät unterstützt das Wechseln des App-Icons leider nicht.');
    }
  };
  const chooseBg = async () => {
    try {
      const uri = await pickBackground();
      if (!uri) return;
      if (s.homeBg) deletePhotoFile(s.homeBg);
      set({ homeBg: uri });
    } catch (e) {
      notify('Bild', e instanceof Error ? e.message : 'Das Bild konnte nicht geladen werden.');
    }
  };
  const removeBg = () => {
    deletePhotoFile(s.homeBg);
    set({ homeBg: '' });
  };
  const toggleCard = (id: DashboardCardId, visible: boolean) =>
    set({ hiddenCards: visible ? s.hiddenCards.filter((x) => x !== id) : [...s.hiddenCards, id] });

  return (
    <Screen edges={['bottom']}>
      <Txt variant="label">Farbe</Txt>
      <Card style={{ gap: 12 }}>
        <Row gap={10} wrap justify="space-between">
          {(Object.keys(ACCENTS) as AccentColor[]).map((a) => {
            const sel = s.accent === a;
            const c = isDark ? ACCENTS[a].dark : ACCENTS[a].light;
            return (
              <Pressable
                key={a}
                onPress={() => set({ accent: a })}
                accessibilityRole="button"
                accessibilityLabel={`Akzentfarbe ${ACCENTS[a].name}`}
                accessibilityState={{ selected: sel }}
                testID={`accent-${a}`}
                style={{ alignItems: 'center', gap: 4, width: 44 }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: c,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: sel ? 3 : 0,
                    borderColor: colors.text,
                  }}
                >
                  {sel ? <Icon name="check" size={20} color="#fff" /> : null}
                </View>
                <Txt variant="caption">{ACCENTS[a].name}</Txt>
              </Pressable>
            );
          })}
        </Row>
        <Txt bold>Design</Txt>
        <Segmented
          testIDPrefix="appearance-theme"
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Hell' },
            { value: 'dark', label: 'Dunkel' },
          ]}
          value={s.theme}
          onChange={(v) => set({ theme: v })}
        />
        <SwitchRow title="Echtes Schwarz" subtitle="Im Dunkelmodus – schont den Akku bei OLED-Displays" value={s.amoled} onChange={(v) => set({ amoled: v })} icon="circle" tint={TILE.gray} testID="amoled" />
      </Card>

      <Txt variant="label">Text & Layout</Txt>
      <Card style={{ gap: 12 }}>
        <Txt bold>Schriftgröße</Txt>
        <Segmented
          testIDPrefix="font"
          options={[
            { value: 'small' as FontScale, label: 'Klein' },
            { value: 'normal' as FontScale, label: 'Normal' },
            { value: 'large' as FontScale, label: 'Groß' },
            { value: 'xlarge' as FontScale, label: 'Sehr groß' },
          ]}
          value={s.fontScale}
          onChange={(v) => set({ fontScale: v })}
        />
        <Txt variant="small">So sieht Text in dieser Größe aus.</Txt>
        <SwitchRow title="Kompakt" subtitle="Weniger Abstände – mehr auf einen Blick" value={s.compact} onChange={(v) => set({ compact: v })} icon="arrow-collapse-vertical" tint={TILE.indigo} testID="compact" />
        <SwitchRow
          title="Ohne Zahlen (Ampel)"
          subtitle="Zeigt nur „Viel Platz“, „Im Zielbereich“ … statt Kalorien – entspannter tracken"
          value={s.hideCalories}
          onChange={(v) => set({ hideCalories: v })}
          icon="traffic-light-outline" tint={TILE.amber}
          testID="hide-calories"
        />
        <Txt bold>Kalorienring zeigt</Txt>
        <Segmented
          options={[
            { value: 'remaining', label: 'Übrig' },
            { value: 'eaten', label: 'Gegessen' },
          ]}
          value={s.ringMode}
          onChange={(v) => set({ ringMode: v })}
        />
        <SwitchRow title="Feier-Animationen" subtitle="Kurze Animation, wenn du ein Ziel erreichst" value={s.celebrations} onChange={(v) => set({ celebrations: v })} icon="party-popper" tint={TILE.pink} />
      </Card>

      <Txt variant="label">App-Icon</Txt>
      <Card style={{ gap: 10 }}>
        <Row justify="space-between">
          {APP_ICONS.map((ic) => {
            const sel = s.appIcon === ic.id;
            return (
              <Pressable
                key={ic.id}
                onPress={() => void chooseIcon(ic.id)}
                accessibilityRole="button"
                accessibilityLabel={`App-Icon ${ic.label}`}
                accessibilityState={{ selected: sel }}
                testID={`icon-${ic.id}`}
                style={{ alignItems: 'center', gap: 6 }}
              >
                <View style={{ padding: 3, borderRadius: 20, borderWidth: 2, borderColor: sel ? colors.primary : 'transparent' }}>
                  <Image source={ic.preview} style={{ width: 60, height: 60, borderRadius: 15 }} />
                </View>
                <Txt variant="caption" bold={sel}>
                  {ic.label}
                </Txt>
              </Pressable>
            );
          })}
        </Row>
        <Txt variant="caption">
          {Platform.OS === 'web'
            ? 'Das Icon wechselt in der installierten App.'
            : Platform.OS === 'ios'
              ? 'iOS zeigt beim Wechsel kurz einen Hinweis – das ist normal.'
              : 'Android: Das neue Icon erscheint nach dem Schließen der App (ggf. Icon neu auf den Homescreen ziehen).'}
        </Txt>
      </Card>

      <Txt variant="label">Hintergrundbild Startseite</Txt>
      <Card style={{ gap: 12 }}>
        <Row gap={12}>
          <View style={{ width: 72, height: 110, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
            {s.homeBg ? (
              <>
                <Image source={{ uri: s.homeBg }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, opacity: s.homeBgDim }]} />
              </>
            ) : (
              <Icon name="image-outline" size={28} color={colors.muted} />
            )}
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Button title={s.homeBg ? 'Anderes Bild' : 'Bild auswählen'} icon="image-plus" variant="soft" small onPress={() => void chooseBg()} testID="bg-pick" />
            {s.homeBg ? <Button title="Entfernen" icon="close" variant="ghost" small onPress={removeBg} testID="bg-remove" /> : null}
          </View>
        </Row>
        {s.homeBg ? (
          <>
            <Txt bold>Abdunkeln</Txt>
            <Segmented
              testIDPrefix="bg-dim"
              options={[
                { value: 0.15, label: 'Wenig' },
                { value: 0.35, label: 'Mittel' },
                { value: 0.55, label: 'Stark' },
                { value: 0.75, label: 'Sehr stark' },
              ]}
              value={s.homeBgDim}
              onChange={(v) => set({ homeBgDim: v })}
            />
          </>
        ) : (
          <Txt variant="caption">Zum Beispiel ein Motivationsbild oder ein Foto aus dem Urlaub.</Txt>
        )}
      </Card>

      <Txt variant="label">Profilbild</Txt>
      <Card>
        <Row gap={8} wrap>
          {AVATARS.map((a) => {
            const sel = s.avatar === a;
            return (
              <Pressable
                key={a || 'none'}
                onPress={() => set({ avatar: a })}
                accessibilityRole="button"
                accessibilityLabel={a ? `Profilbild ${a}` : 'Kein Profilbild (Initiale)'}
                testID={`avatar-${a || 'none'}`}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: sel ? colors.primarySoft : colors.cardAlt,
                  borderWidth: sel ? 2 : 0,
                  borderColor: colors.primary,
                }}
              >
                {a ? <Text style={{ fontSize: 22 }}>{a}</Text> : <Txt bold>{(state.profile.name || '?').slice(0, 1).toUpperCase()}</Txt>}
              </Pressable>
            );
          })}
        </Row>
      </Card>

      <Txt variant="label">Startseite</Txt>
      <Txt variant="caption">Karten ein- und ausblenden und mit den Pfeilen sortieren.</Txt>
      <Card padded={false} style={{ paddingHorizontal: 12 }}>
        {order.map((id, i) => {
          const visible = !s.hiddenCards.includes(id);
          return (
            <View key={id}>
              {i > 0 ? <Divider /> : null}
              <Row gap={6} style={{ paddingVertical: 8 }}>
                <View style={{ width: 34, height: 34, borderRadius: radius.sm, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={CARD_LABELS[id].icon} size={18} color={visible ? colors.primary : colors.muted} />
                </View>
                <Txt bold style={{ flex: 1, opacity: visible ? 1 : 0.5 }}>
                  {CARD_LABELS[id].label}
                </Txt>
                <IconButton icon="chevron-up" size={18} label="Nach oben" onPress={() => move(id, -1)} disabled={i === 0} />
                <IconButton icon="chevron-down" size={18} label="Nach unten" onPress={() => move(id, 1)} disabled={i === order.length - 1} />
                <Switch
                  value={visible}
                  onValueChange={(v: boolean) => toggleCard(id, v)}
                  testID={`card-${id}`}
                  accessibilityLabel={CARD_LABELS[id].label}
                  trackColor={{ false: colors.track, true: colors.primary }}
                  thumbColor="#ffffff"
                />
              </Row>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
