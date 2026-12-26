// ganz oben: die Weg-Aufzeichnung muss bekannt sein, bevor irgendetwas anderes startet
import { resumeTracking } from '../lib/track';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Caveat_500Medium } from '@expo-google-fonts/caveat/500Medium';
import { Caveat_600SemiBold } from '@expo-google-fonts/caveat/600SemiBold';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppEffects, LockGate } from '../components/AppEffects';
import { StartAnimation } from '../components/Intro';
import { CloudHost } from '../components/CloudHost';
import { PerfMonitor } from '../components/PerfMonitor';
import { SafeScreen } from '../components/SafeScreen';
import { installGlobalErrorLog } from '../lib/errors';
import { MusicHost } from '../components/MusicHost';
import { UpdateBanner } from '../components/UpdateBanner';
import { EggHost } from '../components/EggHost';
import { EggOverlay } from '../components/EggOverlay';
import { HuntHost } from '../components/HuntHost';
import { MailHost } from '../components/MailHost';
import { ThoughtToast } from '../components/ThoughtToast';
import { WelcomeHost } from '../components/WelcomeHost';
import { TouchEffects } from '../components/TouchEffects';
import { StoreProvider } from '../lib/store';
import { font, useTheme } from '../lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
installGlobalErrorLog();

export default function RootLayout() {
  const [loaded, error] = useFonts({ Caveat_500Medium, Caveat_600SemiBold, Fraunces_400Regular, Fraunces_400Regular_Italic, Fraunces_500Medium, Fraunces_600SemiBold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);
  useEffect(() => {
    void resumeTracking();
  }, []);
  if (!loaded && !error) return null;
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
  // Storys sind schwarz – Uhrzeit und Akku dann hell
  const dark = usePathname().startsWith('/story');
  // solange die Start-Animation alles verdeckt, wird die App dahinter nicht gezeichnet
  const [hidden, setHidden] = useState(true);
  const reveal = useCallback(() => setHidden(false), []);
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, primary: colors.primary, background: colors.bg, card: colors.bg, text: colors.text, border: colors.border } };
  return (
    <ThemeProvider value={navTheme}>
      <LockGate>
        <TouchEffects>
          <StatusBar style={isDark || dark ? 'light' : 'dark'} />
          <AppEffects />
          <PerfMonitor />
          <View style={{ flex: 1, opacity: hidden ? 0 : 1 }}>
          <SafeScreen>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerTitleStyle: { color: colors.text, fontFamily: font.serifMedium, fontSize: 19 },
              headerTintColor: colors.text,
              headerShadowVisible: false,
              // only the arrow – never the name of the previous screen like "(tabs)"
              headerBackButtonDisplayMode: 'minimal',
              headerBackTitle: 'Zurück',
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="memory/[id]" options={{ headerShown: false, animation: 'fade_from_bottom', animationDuration: 320 }} />
            <Stack.Screen name="edit" options={{ title: 'Erinnerung', presentation: 'modal' }} />
            <Stack.Screen name="viewer" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#000' } }} />
            <Stack.Screen name="settings" options={{ title: 'Einstellungen' }} />
            <Stack.Screen name="appearance" options={{ title: 'Aussehen' }} />
            <Stack.Screen name="slideshow" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#000' } }} />
            <Stack.Screen name="story" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#000' } }} />
            <Stack.Screen name="story-new" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#000' } }} />
            <Stack.Screen name="year" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#100D0E' } }} />
            <Stack.Screen name="photobook" options={{ title: 'Fotobuch' }} />
            <Stack.Screen name="sync" options={{ title: 'Abgleichen' }} />
            <Stack.Screen name="days" options={{ title: 'Wichtige Tage' }} />
            <Stack.Screen name="gifts" options={{ title: 'Wunschliste' }} />
            <Stack.Screen name="ideas" options={{ title: 'Bucketlist' }} />
            <Stack.Screen name="review" options={{ title: 'Rückblick' }} />
            <Stack.Screen name="idea/[id]" options={{ title: 'Bucketlist' }} />
            <Stack.Screen name="capsules" options={{ title: 'Zeitkapseln' }} />
            <Stack.Screen name="capsule/new" options={{ title: 'Neue Zeitkapsel', presentation: 'modal' }} />
            <Stack.Screen name="capsule/[id]" options={{ title: 'Zeitkapsel' }} />
            <Stack.Screen name="question" options={{ title: 'Frage des Tages' }} />
            <Stack.Screen name="share-card" options={{ title: 'Als Bild teilen' }} />
            <Stack.Screen name="month" options={{ title: 'Monatsrückblick' }} />
            <Stack.Screen name="welcome-edit" options={{ title: 'Willkommensbrief' }} />
            <Stack.Screen name="eggs" options={{ title: 'Geheimnisse' }} />
            <Stack.Screen name="egg-edit" options={{ title: 'Geheimnisse verstecken' }} />
            <Stack.Screen name="secret" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
            <Stack.Screen name="hunt/edit" options={{ title: 'Schatzsuche bauen' }} />
            <Stack.Screen name="hunt/run" options={{ title: 'Unterwegs' }} />
            <Stack.Screen name="route/[id]" options={{ title: 'Unser Weg' }} />
            <Stack.Screen name="hunt/[id]" options={{ title: 'Schatzsuche' }} />
            <Stack.Screen name="mailbox" options={{ title: 'Briefkasten' }} />
            <Stack.Screen name="mail/new" options={{ title: 'Brief schreiben' }} />
            <Stack.Screen name="mail/[id]" options={{ title: '' }} />
            <Stack.Screen name="letters" options={{ title: 'Öffne mich, wenn …' }} />
            <Stack.Screen name="letter/new" options={{ title: 'Brief schreiben' }} />
            <Stack.Screen name="letter/[id]" options={{ title: '' }} />
            <Stack.Screen name="reunion" options={{ title: 'Nächstes Wiedersehen', presentation: 'modal' }} />
            <Stack.Screen name="push" options={{ title: 'Sofort-Mitteilungen' }} />
            <Stack.Screen name="lost" options={{ title: 'Verlorene Fotos' }} />
            <Stack.Screen name="rescue" options={{ title: 'Notfall-Schlüssel', presentation: 'modal' }} />
          </Stack>
          </SafeScreen>
          </View>
          <UpdateBanner />
          <MusicHost />
          <CloudHost />
          <MailHost />
          <HuntHost />
          <EggHost />
          <ThoughtToast />
          <WelcomeHost />
          <StartAnimation onReveal={reveal} />
          <EggOverlay />
        </TouchEffects>
      </LockGate>
    </ThemeProvider>
  );
}
