import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../components/DatePicker';
import { openAppSettings } from '../lib/permissions';
import { signingExpiry } from '../lib/signing';
import { PermissionsCard } from '../components/PermissionsCard';
import { Button, Card, Field, Txt } from '../components/ui';
import { checkNow, restartIntoUpdate, updateDate, updatesAvailable } from '../lib/appUpdate';
import { requestNotificationPermission, sendTestNotification } from '../lib/notifications';
import { pickPackage, sharePackage } from '../lib/partner';
import { exportBackup, folderLabel, importBackup, pickBackupFolder, runAutoBackup } from '../lib/storage';
import { useStore } from '../lib/store';
import { font, useTheme } from '../lib/theme';
import { DEFAULT_NOTIFY, type NotifySettings } from '../lib/types';

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Settings() {
  const { data, updateSettings, mergeData } = useStore();
  const { colors } = useTheme();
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
      if (Platform.OS === 'web') return;
      Alert.alert('Benachrichtigungen sind aus', Platform.OS === 'ios' ? 'Einstellungen → 2512 → Mitteilungen → „Mitteilungen erlauben“' : 'Einstellungen → Apps → 2512 → Benachrichtigungen', [
        { text: 'Später', style: 'cancel' },
        { text: 'Einstellungen öffnen', onPress: openAppSettings },
      ]);
      return;
    }
    updateSettings({ notify: { ...nfy, ...patch } });
  };

  const ab = s.autoBackup;
  const changeFolder = async () => {
    const folder = await pickBackupFolder();
    if (folder) updateSettings({ autoBackup: { enabled: true, interval: ab?.interval ?? 'weekly', folder } });
  };
  const toggleAuto = async (on: boolean) => {
    if (!on) {
      if (ab) updateSettings({ autoBackup: { ...ab, enabled: false } });
      return;
    }
    if (Platform.OS === 'web') {
      notify('Backup', 'Automatisches Backup geht nur in der App auf dem Handy.');
      return;
    }
    if (ab?.folder) updateSettings({ autoBackup: { ...ab, enabled: true } });
    else {
      await changeFolder();
    }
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
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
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
        <View style={{ gap: 8 }}>
          <Txt variant="label">Dieses Handy gehört</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['a', 'b'] as const).map((p) => {
              const active = s.me === p;
              const name = (p === 'a' ? s.person1 : s.person2)?.trim() || (p === 'a' ? 'Name 1' : 'Name 2');
              return (
                <Pressable key={p} onPress={() => updateSettings({ me: p })} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: active ? colors.text : colors.bg }}>
                  <Text style={{ color: active ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 14 }}>{name}</Text>
                </Pressable>
              );
            })}
          </View>
          <Txt variant="small">Für die Frage des Tages: Du antwortest nur für dich, die Antwort des anderen bleibt verdeckt, bis ihr beide geantwortet habt.</Txt>
        </View>
        <DateField label="Zusammen seit" value={s.togetherSince} onChange={(v) => updateSettings({ togetherSince: v })} allowClear />
        <Txt variant="small">Mit Datum zeigt die Startseite (und das Widget) die Tage zusammen und den nächsten Jahrestag.</Txt>
      </Card>

      <Pressable onPress={() => router.push('/appearance')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 18, padding: 18, opacity: pressed ? 0.7 : 1 })}>
        <Ionicons name="color-palette-outline" size={20} color={colors.muted} />
        <View style={{ flex: 1 }}>
          <Txt variant="h2">Aussehen</Txt>
          <Txt variant="small">Farbe, Hell/Dunkel, Hintergründe, Herzchen-Effekt</Txt>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.faint} />
      </Pressable>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Benachrichtigungen</Txt>
        <Button title="Sofort-Mitteilungen einrichten" icon="flash-outline" variant="secondary" onPress={() => router.push('/push')} />
        <Row label="Benachrichtigungen an" value={nfy.enabled} onChange={(v) => void setNotify({ enabled: v })} />
        {nfy.enabled ? (
          <>
            <Row label="„Heute vor einem Jahr“" sub="Morgens, wenn es an dem Tag eine Erinnerung gibt" value={nfy.onThisDay} onChange={(v) => void setNotify({ onThisDay: v })} />
            <Row label="Jahrestage, Geburtstage & Jubiläen" value={nfy.anniversary} onChange={(v) => void setNotify({ anniversary: v })} />
            <Row label="Geplante Dates & Reisen" sub="Am Tag selbst – bei Reisen auch am Abend vorher und 3 Std. vor Abflug" value={nfy.planned} onChange={(v) => void setNotify({ planned: v })} />
            <Row label="Zeitkapsel kann geöffnet werden" value={nfy.capsules} onChange={(v) => void setNotify({ capsules: v })} />
            <Row label="Frage des Tages" sub="Um 19 Uhr, nur wenn du noch nicht geantwortet hast – und nach dem Abgleich, wenn dein Schatz geantwortet hat" value={nfy.question} onChange={(v) => void setNotify({ question: v })} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontFamily: font.sans, flex: 1, minWidth: 0, color: colors.text, fontSize: 15 }}>Uhrzeit morgens</Text>
              {[7, 8, 9, 10, 12].map((h) => (
                <Pressable key={h} onPress={() => void setNotify({ hour: h })} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: nfy.hour === h ? colors.text : colors.cardAlt }}>
                  <Text style={{ color: nfy.hour === h ? colors.bg : colors.text, fontFamily: font.sansSemi }}>{h}</Text>
                </Pressable>
              ))}
            </View>
            <Button title="Test-Benachrichtigung" icon="notifications-outline" variant="ghost" onPress={() => void sendTestNotification()} />
          </>
        ) : null}
      </Card>

      <PermissionsCard />

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Privatsphäre</Txt>
        <Row label="App-Sperre" sub="Fingerabdruck oder Displaysperre beim Öffnen" value={!!s.lock} onChange={(v) => void setLock(v)} />
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Mit deinem Partner teilen</Txt>
        <Button title="Mit Partner abgleichen" icon="sync-outline" onPress={() => router.push('/sync')} />
        <Txt variant="small">Oder per Datei, wenn ihr nicht zusammen seid:</Txt>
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
              notify('Übernommen', `${n.memories} Erinnerung(en), ${n.ideas} Bucketlist-Einträge und ${n.capsules} Zeitkapsel(n) wurden zusammengeführt.`);
            })
          }
        />
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Automatisches Backup</Txt>
        <Row label="Automatisch sichern" sub={ab?.enabled && ab.folder ? `In „${folderLabel(ab.folder)}/2512-Backup“` : 'Kopiert Erinnerungen, Fotos und Sprachnachrichten in einen Ordner'} value={!!ab?.enabled} onChange={(v) => void toggleAuto(v)} />
        {ab?.enabled ? (
          <>
            <View style={{ flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 999, padding: 3 }}>
              {(['daily', 'weekly'] as const).map((iv) => (
                <Pressable key={iv} onPress={() => updateSettings({ autoBackup: { ...ab, interval: iv } })} style={{ flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 999, backgroundColor: ab.interval === iv ? colors.card : 'transparent' }}>
                  <Text style={{ fontFamily: ab.interval === iv ? font.sansSemi : font.sansMedium, color: ab.interval === iv ? colors.text : colors.muted, fontSize: 13 }}>{iv === 'daily' ? 'Täglich' : 'Wöchentlich'}</Text>
                </Pressable>
              ))}
            </View>
            <Txt variant="small">
              {ab.lastAt && !ab.lastError ? `Zuletzt gesichert: ${new Date(ab.lastAt).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ab.lastError ? `Letztes Backup fehlgeschlagen: ${ab.lastError}` : 'Das erste Backup startet gleich automatisch.'}
              {' '}Tipp: Ein Google-Drive- oder OneDrive-Ordner auf dem Handy sichert zusätzlich in die Cloud.
            </Txt>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Jetzt sichern" icon="save-outline" variant="secondary" loading={busy === 'auto'} disabled={!!busy} onPress={() => void run('auto', async () => {
                const r = await runAutoBackup(data, ab.folder!);
                const now = Date.now();
                updateSettings({ autoBackup: { ...ab, lastAt: now, lastError: undefined }, lastBackupAt: now });
                notify('Gesichert', r.copied ? `${r.copied} neue Datei(en) kopiert.` : 'Alles war schon gesichert.');
              })} style={{ flex: 1 }} />
              <Button title="Ordner ändern" variant="ghost" onPress={() => void changeFolder()} style={{ flex: 1 }} />
            </View>
          </>
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Sichern</Txt>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.muted} style={{ marginTop: 2 }} />
          <Text style={{ fontFamily: font.sans, flex: 1, color: colors.muted, fontSize: 14, lineHeight: 20 }}>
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
            updateSettings({ lastBackupAt: Date.now() });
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
        <Button title="Verlorene Fotos suchen" icon="search-outline" variant="ghost" onPress={() => router.push('/lost')} />
      </Card>

      <AppVersion />
    </ScrollView>
  );
}

/** version line + "Nach Update suchen" */
function AppVersion() {
  const { colors } = useTheme();
  const [state, setState] = useState<'idle' | 'busy' | 'none' | 'error'>('idle');
  const d = updateDate();
  const stamp = d ? ` · Update vom ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}` : '';
  const check = async () => {
    setState('busy');
    const res = await checkNow();
    if (res === 'ready') {
      setState('idle');
      Alert.alert('Neue Version', 'Ein Update wurde geladen. Jetzt neu starten?', [
        { text: 'Später', style: 'cancel' },
        { text: 'Neu starten', onPress: () => void restartIntoUpdate() },
      ]);
    } else setState(res);
  };
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Txt variant="small" style={{ textAlign: 'center' }}>2512 · Version {Constants.expoConfig?.version ?? '1.0.0'}{stamp} · Karten © OpenStreetMap</Txt>
      {signingExpiry() ? (
        <Txt variant="small" style={{ textAlign: 'center' }}>
          App-Signatur gültig bis {signingExpiry()!.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}, {signingExpiry()!.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr – vorher mit Sideloadly erneuern
        </Txt>
      ) : null}
      {updatesAvailable ? (
        <Pressable onPress={() => void check()} disabled={state === 'busy'} hitSlop={8}>
          <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13.5 }}>
            {state === 'busy' ? 'Suche …' : state === 'none' ? 'Du hast die neueste Version' : state === 'error' ? 'Keine Verbindung – nochmal versuchen' : 'Nach Update suchen'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Row({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.sans, color: colors.text, fontSize: 15.5 }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: font.sans, color: colors.muted, fontSize: 12.5 }}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
    </View>
  );
}
