import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../components/DatePicker';
import { Button, Card, Field, Txt } from '../components/ui';
import { requestNotificationPermission, sendTestNotification } from '../lib/notifications';
import { pickPackage, sharePackage } from '../lib/partner';
import { exportBackup, importBackup } from '../lib/storage';
import { useStore } from '../lib/store';
import { ACCENTS, useTheme } from '../lib/theme';
import { DEFAULT_NOTIFY, type NotifySettings, type ThemeMode } from '../lib/types';

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Settings() {
  const { data, updateSettings, mergeData } = useStore();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState('');
  const s = data.settings;
  const nfy: NotifySettings = { ...DEFAULT_NOTIFY, ...s.notify };
  const photoCount = data.memories.reduce((n, m) => n + m.photos.length, 0);

  const run = async (key: string, fn: () => Promise<void>) => {
    try {
      setBusy(key);
      await fn();
    } catch (e) {
      notify('Hinweis', errText(e));
    } finally {
      setBusy(null);
      setProgress('');
    }
  };

  const setNotify = async (patch: Partial<NotifySettings>) => {
    if (patch.enabled && !(await requestNotificationPermission())) {
      notify('Benachrichtigungen', 'Bitte erlaube Benachrichtigungen für 2512 in den Handy-Einstellungen.');
      return;
    }
    updateSettings({ notify: { ...nfy, ...patch } });
  };

  const setLock = async (on: boolean) => {
    if (on) {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        notify('App-Sperre', 'Auf diesem Handy ist kein Fingerabdruck und keine Displaysperre eingerichtet.');
        return;
      }
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'App-Sperre einschalten' });
      if (!r.success) return;
    }
    updateSettings({ lock: on });
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 14 }}>
        <Txt variant="h2">Ihr zwei</Txt>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="Name 1" value={s.person1 ?? ''} onChangeText={(t) => updateSettings({ person1: t || undefined, names: undefined })} placeholder="z. B. Can" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Name 2" value={s.person2 ?? ''} onChangeText={(t) => updateSettings({ person2: t || undefined, names: undefined })} placeholder="z. B. Ela" />
          </View>
        </View>
        <DateField label="Zusammen seit" value={s.togetherSince} onChange={(v) => updateSettings({ togetherSince: v })} allowClear />
        <Txt variant="small">Mit Datum zeigt die Startseite (und das Widget) die Tage zusammen und den nächsten Jahrestag.</Txt>
      </Card>

      <Card style={{ gap: 14 }}>
        <Txt variant="h2">Design</Txt>
        <Txt variant="label">Farbe</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {ACCENTS.map((a) => {
            const active = (s.accent ?? 'rose') === a.key;
            return (
              <Pressable key={a.key} onPress={() => updateSettings({ accent: a.key })} style={{ alignItems: 'center', gap: 4, width: 56 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: isDark ? a.dark : a.light, borderWidth: active ? 3 : 0, borderColor: colors.text, alignItems: 'center', justifyContent: 'center' }}>
                  {active ? <Ionicons name="checkmark" size={22} color="#fff" /> : null}
                </View>
                <Text style={{ color: active ? colors.text : colors.muted, fontSize: 12, fontWeight: active ? '700' : '400' }}>{a.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Txt variant="label">Hell / Dunkel</Txt>
        <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 14, padding: 4 }}>
          {([['system', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']] as [ThemeMode, string][]).map(([m, label]) => {
            const active = (s.mode ?? 'system') === m;
            return (
              <Pressable key={m} onPress={() => updateSettings({ mode: m })} style={{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 11, backgroundColor: active ? colors.card : 'transparent' }}>
                <Text style={{ color: active ? colors.text : colors.muted, fontWeight: '700' }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Benachrichtigungen</Txt>
        <Row label="Benachrichtigungen an" value={nfy.enabled} onChange={(v) => void setNotify({ enabled: v })} />
        {nfy.enabled ? (
          <>
            <Row label="„Heute vor einem Jahr“" sub="Morgens, wenn es an dem Tag eine Erinnerung gibt" value={nfy.onThisDay} onChange={(v) => void setNotify({ onThisDay: v })} />
            <Row label="Jahrestag & 100-Tage-Jubiläen" value={nfy.anniversary} onChange={(v) => void setNotify({ anniversary: v })} />
            <Row label="Geplante Dates & Reisen" sub="Am Tag selbst" value={nfy.planned} onChange={(v) => void setNotify({ planned: v })} />
            <Row label="Zeitkapsel kann geöffnet werden" value={nfy.capsules} onChange={(v) => void setNotify({ capsules: v })} />
            <Row label="Frage des Tages" sub="Abends um 20 Uhr" value={nfy.question} onChange={(v) => void setNotify({ question: v })} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ flex: 1, minWidth: 0, color: colors.text, fontSize: 15 }}>Uhrzeit morgens</Text>
              {[7, 8, 9, 10, 12].map((h) => (
                <Pressable key={h} onPress={() => void setNotify({ hour: h })} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: nfy.hour === h ? colors.primary : colors.cardAlt }}>
                  <Text style={{ color: nfy.hour === h ? '#fff' : colors.text, fontWeight: '700' }}>{h}</Text>
                </Pressable>
              ))}
            </View>
            <Button title="Test-Benachrichtigung" icon="notifications-outline" variant="ghost" onPress={() => void sendTestNotification()} />
          </>
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Privatsphäre</Txt>
        <Row label="App-Sperre" sub="Fingerabdruck oder Displaysperre beim Öffnen" value={!!s.lock} onChange={(v) => void setLock(v)} />
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Mit deinem Partner teilen</Txt>
        <Txt variant="small">Schick alle Erinnerungen (mit Fotos, Sprachnachrichten, Bucketlist, Zeitkapseln) als Datei, z. B. per WhatsApp. Auf dem anderen Handy: Datei speichern → „Von Partner übernehmen“. Doppelte werden zusammengeführt, nichts wird gelöscht.</Txt>
        <Button title={progress || 'Alles an Partner senden'} icon="paper-plane-outline" loading={busy === 'send'} disabled={!!busy || !data.memories.length} onPress={() => void run('send', () => sharePackage(data, { onProgress: (d, t) => setProgress(`Bereite vor … ${d}/${t}`) }))} />
        <Button
          title="Von Partner übernehmen"
          icon="download-outline"
          variant="secondary"
          loading={busy === 'receive'}
          disabled={!!busy}
          onPress={() =>
            void run('receive', async () => {
              const incoming = await pickPackage();
              if (!incoming) return;
              const n = mergeData(incoming);
              notify('Übernommen ❤️', `${n.memories} Erinnerung(en), ${n.ideas} Bucketlist-Einträge und ${n.capsules} Zeitkapsel(n) wurden zusammengeführt.`);
            })
          }
        />
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Sichern</Txt>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Ionicons name="shield-checkmark" size={20} color={colors.primary} style={{ marginTop: 2 }} />
          <Text style={{ flex: 1, color: colors.muted, fontSize: 14, lineHeight: 20 }}>
            Alles ({data.memories.length} Erinnerungen, {photoCount} Fotos) liegt nur in dieser App. Wird sie gelöscht oder das Handy getauscht, ist es weg – also ab und zu ein Backup machen, z. B. in „Download“.
          </Text>
        </View>
        <Button
          title="Backup in Ordner speichern"
          icon="save-outline"
          loading={busy === 'export'}
          disabled={!!busy || !data.memories.length}
          onPress={() => void run('export', async () => {
            const res = await exportBackup(data);
            notify('Backup fertig', `Ordner „${res.folder}“ mit ${data.memories.length} Erinnerungen und ${res.files} Dateien wurde gespeichert.`);
          })}
        />
        <Button
          title="Backup wiederherstellen"
          icon="refresh"
          variant="secondary"
          loading={busy === 'import'}
          disabled={!!busy}
          onPress={() => void run('import', async () => {
            const n = mergeData(await importBackup());
            notify('Wiederhergestellt', `${n.memories} Erinnerungen wurden übernommen.`);
          })}
        />
        <Txt variant="small">Beim Wiederherstellen den Ordner „2512-Backup-…“ selbst auswählen. Vorhandene Erinnerungen bleiben erhalten.</Txt>
      </Card>

      <Txt variant="small" style={{ textAlign: 'center' }}>2512 · Version {Constants.expoConfig?.version ?? '1.0.0'} · Karten © OpenStreetMap</Txt>
    </ScrollView>
  );
}

function Row({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontSize: 15.5 }}>{label}</Text>
        {sub ? <Text style={{ color: colors.muted, fontSize: 12.5 }}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
    </View>
  );
}
