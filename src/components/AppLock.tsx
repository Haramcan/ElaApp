import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState as RNAppState, Platform, View } from 'react-native';

import { biometricLabel, shouldRelock, unlockApp } from '../lib/appLock';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { Button, Icon, Txt } from './ui';

/** Covers the app with a lock screen while it is locked (Face ID / fingerprint / passcode) */
export function AppLockGate() {
  const { state } = useStore();
  const { colors } = useTheme();
  const enabled = state.settings.appLock && state.onboarded && Platform.OS !== 'web';
  const grace = state.settings.appLockGraceSec;
  const [locked, setLocked] = useState(enabled);
  const [label, setLabel] = useState('Face ID');
  const busy = useRef(false);
  const backgroundAt = useRef<number | null>(null);

  // turning the lock off in the settings unlocks immediately
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  if (prevEnabled !== enabled) {
    setPrevEnabled(enabled);
    if (!enabled) setLocked(false);
  }

  const tryUnlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const ok = await unlockApp();
    busy.current = false;
    if (ok) setLocked(false);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void biometricLabel().then(setLabel);
  }, [enabled]);

  // prompt right away when locked and visible
  useEffect(() => {
    if (!enabled || !locked || RNAppState.currentState !== 'active') return;
    const t = setTimeout(() => void tryUnlock(), 250);
    return () => clearTimeout(t);
  }, [enabled, locked, tryUnlock]);

  useEffect(() => {
    if (!enabled) return;
    const sub = RNAppState.addEventListener('change', (s) => {
      if (s === 'background') {
        backgroundAt.current = Date.now();
      } else if (s === 'active' && backgroundAt.current !== null) {
        const away = Date.now() - backgroundAt.current;
        backgroundAt.current = null;
        if (shouldRelock(away, grace)) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [enabled, grace]);

  if (!enabled || !locked) return null;

  return (
    <View
      testID="app-lock"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        gap: 16,
      }}
    >
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="lock" size={40} color={colors.primary} />
      </View>
      <Txt variant="h2">FitLife ist gesperrt</Txt>
      <Txt variant="small" style={{ textAlign: 'center' }}>
        Entsperre mit {label}, um deine Daten zu sehen.
      </Txt>
      <Button title={`Mit ${label} entsperren`} icon="lock-open-variant-outline" onPress={() => void tryUnlock()} full={false} />
    </View>
  );
}
