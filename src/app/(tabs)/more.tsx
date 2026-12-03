import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Card, Divider, Icon, ListItem, Row, Screen, TILE, Txt } from '../../components/ui';
import { ACTIVITY_LABELS, energyValue, formatNumber, formatWeight } from '../../lib/calc';
import { useToday } from '../../lib/hooks';
import { latestWeightKg, streakInfo, workoutsThisWeek } from '../../lib/selectors';
import { useStore } from '../../lib/store';
import { radius, useTheme } from '../../lib/theme';

interface MenuItem {
  title: string;
  subtitle?: string;
  icon: string;
  tint: string;
  href: string;
  testID?: string;
  /** extra words for the search */
  keywords?: string;
}

export default function More() {
  const { state } = useStore();
  const { colors } = useTheme();
  const today = useToday();
  const [query, setQuery] = useState('');
  const p = state.profile;
  const st = state.settings;
  const remindersOn = state.reminders.filter((r) => r.enabled).length;
  const goalLabel = p.goal === 'lose' ? 'Abnehmen' : p.goal === 'gain' ? 'Zunehmen' : 'Gewicht halten';
  const streak = useMemo(() => streakInfo(state, today).days, [state, today]);
  const openShopping = state.shopping.filter((x) => !x.checked).length;

  const quick: { label: string; icon: string; tint: string; href: string; badge?: number }[] = [
    { label: 'Gym', icon: 'weight-lifter', tint: TILE.red, href: '/gym' },
    { label: 'Rezepte', icon: 'chef-hat', tint: TILE.orange, href: '/food/recipes' },
    { label: 'Einkauf', icon: 'cart-outline', tint: TILE.green, href: '/food/shopping', badge: openShopping },
    { label: 'Duelle', icon: 'sword-cross', tint: TILE.purple, href: '/duels' },
    { label: 'Rückblick', icon: 'chart-box-outline', tint: TILE.blue, href: '/review' },
    { label: 'Fasten', icon: 'timer-sand', tint: TILE.amber, href: '/fasting' },
    { label: 'Gewicht', icon: 'scale-bathroom', tint: TILE.teal, href: '/weight' },
    { label: 'Erfolge', icon: 'trophy-outline', tint: TILE.pink, href: '/achievements' },
  ];

  const groups: { title: string; items: MenuItem[] }[] = [
    {
      title: 'Persönlich',
      items: [
        {
          title: 'Profil',
          subtitle: `${formatWeight(latestWeightKg(state), st.weightUnit)} · ${p.heightCm} cm · ${ACTIVITY_LABELS[p.activity].title}`,
          icon: 'account',
          tint: TILE.blue,
          href: '/settings/profile',
          testID: 'more-profile',
          keywords: 'name alter größe aktivität',
        },
        {
          title: 'Ziele',
          subtitle: `${goalLabel} · ${formatNumber(energyValue(state.goals.calories, st.energyUnit))} ${st.energyUnit}`,
          icon: 'target',
          tint: TILE.red,
          href: '/settings/goals',
          testID: 'more-goals',
          keywords: 'kalorien makros eiweiß wasser schritte',
        },
        { title: 'Erinnerungen', subtitle: `${remindersOn} aktiv`, icon: 'bell-ring-outline', tint: TILE.orange, href: '/settings/reminders', testID: 'more-reminders', keywords: 'benachrichtigung ruhezeiten push' },
        { title: 'Challenges', subtitle: `${state.challenges.filter((c) => c.enabled).length} aktiv`, icon: 'arm-flex', tint: TILE.green, href: '/settings/challenges', testID: 'more-challenges', keywords: 'liegestütze kniebeugen plank' },
      ],
    },
    {
      title: 'Training & Ernährung',
      items: [
        { title: 'Krafttraining & Pläne', subtitle: `${state.gym.plans.length} Pläne · ${state.gym.sessions.length} Trainings`, icon: 'weight-lifter', tint: TILE.red, href: '/gym', keywords: 'gym geräte fitx plan' },
        { title: 'Rezepte & Vorlagen', subtitle: `${state.recipes.length} gespeichert`, icon: 'chef-hat', tint: TILE.orange, href: '/food/recipes' },
        { title: 'Essensplan', icon: 'calendar-month-outline', tint: TILE.amber, href: '/food/meal-plan', keywords: 'woche planen' },
        { title: 'Einkaufsliste', subtitle: openShopping ? `${openShopping} offen` : 'Leer', icon: 'cart-outline', tint: TILE.green, href: '/food/shopping' },
        { title: 'Meine Lebensmittel', subtitle: `${state.customFoods.length} eigene · ${state.favorites.length} Favoriten`, icon: 'food-apple-outline', tint: TILE.teal, href: '/food/my-foods' },
        { title: 'Intervallfasten', subtitle: state.fasting.active ? 'Läuft gerade' : `${state.fasting.targetHours}:${24 - state.fasting.targetHours}`, icon: 'timer-sand', tint: TILE.amber, href: '/fasting' },
      ],
    },
    {
      title: 'Körper & Gesundheit',
      items: [
        { title: 'Gewicht', icon: 'scale-bathroom', tint: TILE.teal, href: '/weight' },
        { title: 'Körpermaße', subtitle: 'Taille, Hüfte, Arme …', icon: 'tape-measure', tint: TILE.indigo, href: '/body' },
        { title: 'Fortschrittsfotos', subtitle: `${state.photos.length} Fotos`, icon: 'camera-outline', tint: TILE.pink, href: '/photos' },
        { title: 'Schlaf & Stimmung', icon: 'weather-night', tint: TILE.indigo, href: '/wellbeing' },
        { title: 'Supplements', subtitle: `${state.supplements.length} angelegt`, icon: 'pill', tint: TILE.green, href: '/supplements', keywords: 'kreatin vitamin' },
        { title: 'Koffein & Alkohol', icon: 'coffee-outline', tint: TILE.amber, href: '/drinks', keywords: 'kaffee bier wein limit' },
        { title: 'Zyklus', subtitle: state.cycle.enabled ? 'Aktiv' : 'Aus', icon: 'calendar-heart', tint: TILE.pink, href: '/cycle', keywords: 'periode' },
      ],
    },
    {
      title: 'Motivation',
      items: [
        { title: 'Duelle', subtitle: 'Gegeneinander antreten – auch per QR-Code', icon: 'sword-cross', tint: TILE.purple, href: '/duels', keywords: 'qr freundin' },
        { title: 'Erfolge', icon: 'trophy-outline', tint: TILE.amber, href: '/achievements', keywords: 'serie streak' },
        { title: 'Wochen- & Monatsrückblick', icon: 'chart-box-outline', tint: TILE.blue, href: '/review' },
        { title: 'Tagesverlauf', icon: 'calendar-month', tint: TILE.gray, href: '/history' },
      ],
    },
    {
      title: 'Einstellungen',
      items: [
        { title: 'Aussehen & Startseite', subtitle: 'Farbe, Icon, Hintergrund, Karten', icon: 'palette-outline', tint: TILE.pink, href: '/settings/appearance', testID: 'more-appearance', keywords: 'design dunkel schrift icon hintergrund ampel' },
        { title: 'App-Einstellungen', subtitle: 'Einheiten, Haptik, Training, App-Sperre', icon: 'cog-outline', tint: TILE.gray, href: '/settings/app', testID: 'more-app', keywords: 'kg kcal vibration face id gym-modus' },
        { title: 'Apple Health / Health Connect', subtitle: st.healthSync ? 'Verbunden' : 'Nicht verbunden', icon: 'heart-pulse', tint: TILE.red, href: '/settings/health', testID: 'more-health' },
        { title: 'Widgets & Live-Anzeige', subtitle: 'Homescreen, Dynamic Island', icon: 'widgets-outline', tint: TILE.blue, href: '/settings/widgets', testID: 'more-widgets' },
        { title: 'KI-Foto-Erkennung', subtitle: 'API-Schlüssel', icon: 'robot-outline', tint: TILE.purple, href: '/settings/ai' },
        {
          title: 'Daten & Backup',
          subtitle: st.autoBackup ? 'Automatisches Backup an' : 'Export, Import, Zurücksetzen',
          icon: 'database-outline',
          tint: TILE.teal,
          href: '/settings/data',
          testID: 'more-data',
          keywords: 'sichern wiederherstellen export',
        },
        { title: 'Einführung ansehen', icon: 'map-marker-path', tint: TILE.green, href: '/tour', keywords: 'tour hilfe' },
        { title: 'Info & Hilfe', icon: 'information-outline', tint: TILE.gray, href: '/settings/about' },
      ],
    },
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? groups
        .map((g) => ({ ...g, items: g.items.filter((it) => `${it.title} ${it.subtitle ?? ''} ${it.keywords ?? ''}`.toLowerCase().includes(q)) }))
        .filter((g) => g.items.length > 0)
    : groups;

  return (
    <Screen>
      <Txt variant="title">Mehr</Txt>

      {/* profile hero */}
      <Card onPress={() => router.push('/settings/profile')} style={{ gap: 14, backgroundColor: colors.primarySoft }} testID="more-hero">
        <Row gap={14}>
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: st.avatar ? colors.card : colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {st.avatar ? (
              <Text style={{ fontSize: 32 }}>{st.avatar}</Text>
            ) : (
              <Txt variant="h1" color={colors.onPrimary}>
                {(p.name || '?').slice(0, 1).toUpperCase()}
              </Txt>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="h2">{p.name || 'Dein Profil'}</Txt>
            <Txt variant="small">
              {goalLabel} · Ziel {formatWeight(p.targetWeightKg, st.weightUnit)}
            </Txt>
          </View>
          <Icon name="chevron-right" color={colors.primary} />
        </Row>
        <Row gap={8}>
          <HeroStat icon="fire" color={colors.fire} value={String(streak)} label="Tage Serie" />
          <HeroStat icon="scale-bathroom" color={colors.water} value={formatWeight(latestWeightKg(state), st.weightUnit)} label="Gewicht" />
          <HeroStat icon="dumbbell" color={colors.primary} value={`${workoutsThisWeek(state, today)}/${state.goals.workoutsPerWeek}`} label="Trainings" />
        </Row>
      </Card>

      {/* search */}
      <Row
        gap={8}
        style={{ backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border }}
      >
        <Icon name="magnify" size={20} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Funktion oder Einstellung suchen …"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Menü durchsuchen"
          testID="more-search"
          style={[{ flex: 1, color: colors.text, fontSize: 15, paddingVertical: 11 }, { outlineStyle: 'none' } as object]}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Suche löschen" hitSlop={8}>
            <Icon name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        ) : null}
      </Row>

      {/* quick access */}
      {!q ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
          {quick.map((x) => (
            <Pressable
              key={x.label}
              onPress={() => router.push(x.href as never)}
              accessibilityRole="button"
              accessibilityLabel={x.label}
              style={({ pressed }) => ({ width: '25%', alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : 1 })}
            >
              <View style={{ width: 54, height: 54, borderRadius: 17, backgroundColor: x.tint, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={x.icon} size={26} color="#ffffff" />
                {x.badge ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      minWidth: 20,
                      height: 20,
                      borderRadius: 10,
                      backgroundColor: colors.danger,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingHorizontal: 4,
                      borderWidth: 2,
                      borderColor: colors.bg,
                    }}
                  >
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{x.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Txt variant="caption" bold>
                {x.label}
              </Txt>
            </Pressable>
          ))}
        </View>
      ) : null}

      {filtered.length === 0 ? (
        <Txt variant="small" center style={{ paddingVertical: 20 }}>
          Nichts gefunden für „{query}“.
        </Txt>
      ) : null}

      {filtered.map((g) => (
        <View key={g.title} style={{ gap: 8 }}>
          <Txt variant="label" style={{ marginTop: 6 }}>
            {g.title}
          </Txt>
          <Card padded={false} style={{ paddingHorizontal: 14 }}>
            {g.items.map((it, i) => (
              <React.Fragment key={it.title}>
                {i > 0 ? <Divider /> : null}
                <ListItem title={it.title} subtitle={it.subtitle} icon={it.icon} tint={it.tint} chevron onPress={() => router.push(it.href as never)} testID={it.testID} />
              </React.Fragment>
            ))}
          </Card>
        </View>
      ))}

      <Txt variant="caption" center style={{ marginTop: 8 }}>
        FitLife 1.0 · Alle Daten bleiben auf deinem Handy
      </Txt>
    </Screen>
  );
}

function HeroStat({ icon, color, value, label }: { icon: string; color: string; value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.card, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center', gap: 2 }}>
      <Icon name={icon} size={18} color={color} />
      <Txt bold numberOfLines={1}>
        {value}
      </Txt>
      <Txt variant="caption">{label}</Txt>
    </View>
  );
}
