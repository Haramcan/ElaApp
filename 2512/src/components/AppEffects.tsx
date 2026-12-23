import { setFeedbackPrefs } from '../lib/feedback';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';

import { dateKey } from '../lib/date';
import { setupNotificationHandler, syncNotifications } from '../lib/notifications';
import { runAutoBackup } from '../lib/storage';
import { backfillThumbs } from '../lib/thumbs';
import { useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';
import { updateWidget } from '../lib/widgetData';
import { Button } from './ui';

const NATIVE = Platform.OS !== 'web';
const RELOCK_AFTER_MS = 60_000;

/** background jobs: notifications, widget, notification taps */
export function AppEffects() {
  const { data, updateSettings } = useStore();
  const { colors } = useTheme();
  const [today, setToday] = useState(dateKey());
  useEffect(() => setFeedbackPrefs(data.settings), [data.settings]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(dateKey());
    });
    return () => sub.remove();
  }, []);

  // kleine Vorschaubilder für ältere Fotos einmal im Hintergrund nachholen
  const photoNames = useMemo(() => data.memories.flatMap((m) => m.photos), [data.memories]);
  useEffect(() => {
    const t = setTimeout(() => backfillThumbs(photoNames), 4000);
    return () => clearTimeout(t);
  }, [photoNames]);

  useEffect(() => {
    if (!NATIVE) return;
    setupNotificationHandler();
    // beim Kaltstart meldet sich dieselbe Mitteilung zweimal – nur einmal öffnen
    let handled = '';
    const open = (r: Notifications.NotificationResponse) => {
      const key = `${r.notification.request.identifier}:${r.notification.date}`;
      const url = r.notification.request.content.data?.url;
      if (key === handled) return;
      handled = key;
      if (typeof url === 'string' && url.startsWith('/')) setTimeout(() => router.push(url as never), 300);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!NATIVE) return;
    const t = setTimeout(() => {
      void syncNotifications(data);
      void updateWidget(data, colors.primary);
    }, 1500);
    return () => clearTimeout(t);
  }, [data, colors.primary, today]);

  // automatic backup: once a day / week, a few seconds after start or after returning to the app
  const backupBusy = useRef(false);
  useEffect(() => {
    const ab = data.settings.autoBackup;
    if (!NATIVE || !ab?.enabled || !ab.folder || backupBusy.current) return;
    const every = (ab.interval === 'daily' ? 1 : 7) * 86_400_000;
    if (ab.lastAt && Date.now() - ab.lastAt < every) return;
    const t = setTimeout(async () => {
      backupBusy.current = true;
      try {
        await runAutoBackup(data, ab.folder!);
        const now = Date.now();
        updateSettings({ autoBackup: { ...ab, lastAt: now, lastError: undefined }, lastBackupAt: now });
      } catch (e) {
        updateSettings({ autoBackup: { ...ab, lastAt: Date.now(), lastError: e instanceof Error ? e.message : String(e) } });
      } finally {
        backupBusy.current = false;
      }
    }, 5000);
    return () => clearTimeout(t);
  }, [data, today, updateSettings]);

  return null;
}

/** covers the app until fingerprint / device code succeeds (if enabled) */
export function LockGate({ children }: { children: React.ReactNode }) {
  const { data } = useStore();
  const { colors } = useTheme();
  const enabled = NATIVE && !!data.settings.lock;
  const [locked, setLocked] = useState(enabled);
  const hiddenAt = useRef<number | null>(null);
  const busy = useRef(false);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: '2512 entsperren', cancelLabel: 'Abbrechen', disableDeviceFallback: false });
      // ohne Code/Fingerabdruck auf dem Handy gibt es nichts zu prüfen – nicht aussperren
      if (r.success || r.error === 'not_enrolled' || r.error === 'passcode_not_set' || r.error === 'not_available') setLocked(false);
    } catch {
      // "Entsperren" lässt sich nochmal antippen
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') hiddenAt.current = Date.now();
      if (s === 'active' && hiddenAt.current && Date.now() - hiddenAt.current > RELOCK_AFTER_MS) {
        setLocked(true);
      }
      if (s === 'active') hiddenAt.current = null;
    });
    return () => sub.remove();
  }, [enabled]);

  useEffect(() => {
    if (!locked || !enabled) return;
    const t = setTimeout(() => void unlock(), 0);
    return () => clearTimeout(t);
  }, [locked, enabled, unlock]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {locked && enabled ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 30 }}>
          <Text style={{ fontSize: 44, color: colors.text, fontFamily: font.serifItalic }}>2512</Text>
          <Text style={{ fontFamily: font.sans, color: colors.muted, fontSize: 15 }}>Eure Erinnerungen sind geschützt.</Text>
          <Button title="Entsperren" icon="finger-print" onPress={() => void unlock()} />
        </View>
      ) : null}
    </View>
  );
}
