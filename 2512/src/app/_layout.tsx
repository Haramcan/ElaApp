import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppEffects, LockGate } from '../components/AppEffects';
import { StoreProvider } from '../lib/store';
import { useTheme } from '../lib/theme';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StoreProvider>
          <ThemedApp />
        </StoreProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ThemedApp() {
  const { colors, isDark } = useTheme();
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, primary: colors.primary, background: colors.bg, card: colors.bg, text: colors.text, border: colors.border } };
  return (
    <ThemeProvider value={navTheme}>
      <LockGate>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <AppEffects />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerTintColor: colors.primary,
              headerTitleStyle: { color: colors.text, fontWeight: '700' },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="memory/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="edit" options={{ title: 'Erinnerung', presentation: 'modal' }} />
            <Stack.Screen name="viewer" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#000' } }} />
            <Stack.Screen name="settings" options={{ title: 'Einstellungen' }} />
            <Stack.Screen name="ideas" options={{ title: 'Bucketlist' }} />
            <Stack.Screen name="review" options={{ title: 'Rückblick' }} />
            <Stack.Screen name="map" options={{ headerShown: false }} />
            <Stack.Screen name="idea/[id]" options={{ title: 'Bucketlist' }} />
            <Stack.Screen name="capsules" options={{ title: 'Zeitkapseln' }} />
            <Stack.Screen name="capsule/new" options={{ title: 'Neue Zeitkapsel', presentation: 'modal' }} />
            <Stack.Screen name="capsule/[id]" options={{ title: 'Zeitkapsel' }} />
            <Stack.Screen name="question" options={{ title: 'Frage des Tages' }} />
            <Stack.Screen name="share-card" options={{ title: 'Als Bild teilen' }} />
            <Stack.Screen name="month" options={{ title: 'Monatsrückblick' }} />
          </Stack>
      </LockGate>
    </ThemeProvider>
  );
}
