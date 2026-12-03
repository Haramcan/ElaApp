import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppEffects } from '../components/AppEffects';
import { AppLockGate } from '../components/AppLock';
import { CelebrationProvider } from '../components/Celebration';
import { ToastProvider } from '../components/Toast';
import { StoreProvider, useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ThemedApp />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

function ThemedApp() {
  const { ready } = useStore();
  const { colors, isDark } = useTheme();

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.bg,
      card: colors.card,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <WebFrame>
    <ThemeProvider value={navTheme}>
      <ToastProvider>
        <CelebrationProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AppEffects />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.primary,
            headerTitleStyle: { color: colors.text, fontWeight: '600' },
            headerShadowVisible: false,
            headerBackTitle: 'Zurück',
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="scan" options={{ title: 'Barcode scannen', presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="food/search" options={{ title: 'Lebensmittel hinzufügen' }} />
          <Stack.Screen name="food/add" options={{ title: 'Portion wählen' }} />
          <Stack.Screen name="food/custom" options={{ title: 'Eigenes Lebensmittel' }} />
          <Stack.Screen name="food/quick" options={{ title: 'Schnell-Eintrag' }} />
          <Stack.Screen name="food/entry" options={{ title: 'Eintrag bearbeiten' }} />
          <Stack.Screen name="food/my-foods" options={{ title: 'Meine Lebensmittel' }} />
          <Stack.Screen name="food/recipes" options={{ title: 'Rezepte & Vorlagen' }} />
          <Stack.Screen name="food/recipe-edit" options={{ title: 'Rezept' }} />
          <Stack.Screen name="food/shopping" options={{ title: 'Einkaufsliste' }} />
          <Stack.Screen name="food/meal-plan" options={{ title: 'Essensplan' }} />
          <Stack.Screen name="food/suggest" options={{ title: 'Essens-Ideen' }} />
          <Stack.Screen name="food/photo" options={{ title: 'Kalorien per Foto' }} />
          <Stack.Screen name="gym/muscles" options={{ title: 'Muskel-Übersicht' }} />
          <Stack.Screen name="gym/import" options={{ title: 'Plan importieren' }} />
          <Stack.Screen name="duel-qr" options={{ title: 'Duell-QR-Code' }} />
          <Stack.Screen name="duel-scan" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="tour" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="supplements" options={{ title: 'Supplements' }} />
          <Stack.Screen name="body" options={{ title: 'Körpermaße' }} />
          <Stack.Screen name="drinks" options={{ title: 'Koffein & Alkohol' }} />
          <Stack.Screen name="cycle" options={{ title: 'Zyklus' }} />
          <Stack.Screen name="settings/appearance" options={{ title: 'Aussehen & Startseite' }} />
          <Stack.Screen name="duels" options={{ title: 'Duelle' }} />
          <Stack.Screen name="duel" options={{ title: 'Duell' }} />
          <Stack.Screen name="review" options={{ title: 'Wochenrückblick' }} />
          <Stack.Screen name="wellbeing" options={{ title: 'Schlaf & Stimmung' }} />
          <Stack.Screen name="photos" options={{ title: 'Fortschrittsfotos' }} />
          <Stack.Screen name="settings/ai" options={{ title: 'KI-Foto-Erkennung' }} />
          <Stack.Screen name="settings/health" options={{ title: 'Apple Health / Health Connect' }} />
          <Stack.Screen name="settings/widgets" options={{ title: 'Widgets & Live-Anzeige' }} />
          <Stack.Screen name="workout/log" options={{ title: 'Aktivität eintragen' }} />
          <Stack.Screen name="workout/session" options={{ title: 'Workout', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="workout/plan" options={{ title: 'Workout' }} />
          <Stack.Screen name="gym/index" options={{ title: 'Krafttraining' }} />
          <Stack.Screen name="gym/session" options={{ title: 'Training', gestureEnabled: false }} />
          <Stack.Screen name="gym/exercises" options={{ title: 'Geräte & Übungen' }} />
          <Stack.Screen name="gym/exercise" options={{ title: 'Übung' }} />
          <Stack.Screen name="gym/session-detail" options={{ title: 'Training' }} />
          <Stack.Screen name="gym/plans" options={{ title: 'Trainingspläne' }} />
          <Stack.Screen name="gym/plan-edit" options={{ title: 'Plan bearbeiten' }} />
          <Stack.Screen name="gym/generator" options={{ title: 'Plan erstellen lassen' }} />
          <Stack.Screen name="challenge" options={{ title: 'Tages-Challenges' }} />
          <Stack.Screen name="weight" options={{ title: 'Gewicht & Maße' }} />
          <Stack.Screen name="fasting" options={{ title: 'Intervallfasten' }} />
          <Stack.Screen name="achievements" options={{ title: 'Erfolge' }} />
          <Stack.Screen name="history" options={{ title: 'Verlauf' }} />
          <Stack.Screen name="settings/profile" options={{ title: 'Profil' }} />
          <Stack.Screen name="settings/goals" options={{ title: 'Ziele' }} />
          <Stack.Screen name="settings/reminders" options={{ title: 'Erinnerungen' }} />
          <Stack.Screen name="settings/reminder-edit" options={{ title: 'Erinnerung bearbeiten' }} />
          <Stack.Screen name="settings/challenges" options={{ title: 'Challenges verwalten' }} />
          <Stack.Screen name="settings/app" options={{ title: 'App-Einstellungen' }} />
          <Stack.Screen name="settings/data" options={{ title: 'Daten & Backup' }} />
          <Stack.Screen name="settings/about" options={{ title: 'Info & Hilfe' }} />
        </Stack>
        <AppLockGate />
        </CelebrationProvider>
      </ToastProvider>
    </ThemeProvider>
    </WebFrame>
  );
}

/** On wide browser windows the app is shown as a phone-sized column */
function WebFrame({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: isDark ? '#050505' : '#d9dbd5', alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 480, backgroundColor: colors.bg, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}
