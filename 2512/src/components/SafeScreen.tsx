import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';

import { restartIntoUpdate, updatesAvailable } from '../lib/appUpdate';
import { errorReport, logError } from '../lib/errors';
import { font, useTheme } from '../lib/theme';

interface State {
  error: Error | null;
  details: boolean;
}

/**
 * Fängt Fehler beim Aufbau eines Bildschirms ab: statt dass sich die App schließt,
 * kommt eine freundliche Seite. Die Erinnerungen sind davon nie betroffen – die liegen sicher gespeichert.
 */
export class SafeScreen extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null, details: false };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const e = new Error(error.message);
    e.stack = `${error.stack ?? ''}\n--- Bildschirm ---${info.componentStack ?? ''}`;
    logError('screen', e);
  }

  reset = () => this.setState({ error: null, details: false });

  home = () => {
    try {
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch {
      // Navigation noch nicht bereit – dann einfach neu aufbauen
    }
    this.reset();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return <Oops error={this.state.error} details={this.state.details} onRetry={this.reset} onHome={this.home} onDetails={() => this.setState((s) => ({ details: !s.details }))} />;
  }
}

function Oops({ error, details, onRetry, onHome, onDetails }: { error: Error; details: boolean; onRetry: () => void; onHome: () => void; onDetails: () => void }) {
  const { colors } = useTheme();
  const share = () => void Share.share({ message: `2512 – Fehlerbericht\n\n${errorReport()}` });
  const btn = (label: string, onPress: () => void, primary?: boolean) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: primary ? colors.text : 'transparent', borderWidth: primary ? 0 : 1, borderColor: colors.border, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 22, alignItems: 'center', opacity: pressed ? 0.75 : 1, alignSelf: 'stretch' })}
    >
      <Text style={{ color: primary ? colors.bg : colors.text, fontFamily: font.sansSemi, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}>
      <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="heart-half-outline" size={38} color={colors.primary} />
      </View>
      <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 26, textAlign: 'center' }}>Hoppla, da ist was gestolpert</Text>
      <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 14.5, textAlign: 'center', lineHeight: 21, maxWidth: 320 }}>
        Eure Erinnerungen sind sicher gespeichert – nur diese Seite ließ sich gerade nicht öffnen.
      </Text>
      <Text style={{ color: colors.primary, fontFamily: font.hand, fontSize: 22, transform: [{ rotate: '-2deg' }] }}>nichts ist verloren 💞</Text>
      <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8, maxWidth: 340, width: '100%' }}>
        {btn('Zur Startseite', onHome, true)}
        {btn('Nochmal versuchen', onRetry)}
        {updatesAvailable ? btn('App neu starten', () => void restartIntoUpdate()) : null}
        {btn('Fehlerbericht schicken', share)}
      </View>
      <Pressable onPress={onDetails} hitSlop={8}>
        <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 12.5 }}>{details ? 'Details ausblenden' : 'Details'}</Text>
      </Pressable>
      {details ? (
        <Text selectable style={{ color: colors.muted, fontFamily: font.sans, fontSize: 11.5, alignSelf: 'stretch' }}>
          {error.message}
        </Text>
      ) : null}
    </ScrollView>
  );
}
