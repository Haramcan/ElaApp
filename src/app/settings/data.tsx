import { File } from 'expo-file-system';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Platform, Share, View } from 'react-native';

import { useToast } from '../../components/Toast';
import { Button, Card, Divider, IconButton, Input, ListItem, Row, Screen, Stepper, SwitchRow, Txt, TILE } from '../../components/ui';
import { folderLabel, listBackups, parseBackup, pickBackupFolder, readBackupFile, runBackup, type BackupFile } from '../../lib/autoBackup';
import { formatShortDate } from '../../lib/date';
import { formatNumber, nutrientsFor } from '../../lib/calc';
import { cancelAll } from '../../lib/notifications';
import { confirm, notify } from '../../lib/platform';
import { mealLabel } from '../../lib/selectors';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import type { AppState } from '../../lib/types';

function download(filename: string, content: string, mime: string) {
  const g = globalThis as any;
  if (!g.document || !g.Blob || !g.URL) return false;
  const blob = new g.Blob([content], { type: mime });
  const url = g.URL.createObjectURL(blob);
  const a = g.document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => g.URL.revokeObjectURL(url), 1000);
  return true;
}

export default function DataSettings() {
  const { state, actions } = useStore();
  const toast = useToast();
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const { colors } = useTheme();
  const [backups, setBackups] = useState<BackupFile[]>(() => listBackups());
  useFocusEffect(useCallback(() => setBackups(listBackups()), []));

  const exportJson = async () => {
    const json = JSON.stringify({ app: 'FitLife', exportedAt: new Date().toISOString(), data: state });
    if (Platform.OS === 'web') {
      actions.markBackup();
      download(`fitlife-backup-${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
      toast('Backup heruntergeladen');
      return;
    }
    try {
      const res = await Share.share({ title: 'FitLife Backup', message: json });
      if (res.action === Share.sharedAction) actions.markBackup();
    } catch {
      notify('Fehler', 'Das Backup konnte nicht geteilt werden.');
    }
  };

  const exportCsv = async () => {
    const rows = [['Datum', 'Mahlzeit', 'Lebensmittel', 'Marke', 'Menge', 'Einheit', 'kcal', 'Eiweiß (g)', 'Kohlenhydrate (g)', 'Fett (g)'].join(';')];
    const sorted = [...state.foodLog].sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));
    for (const e of sorted) {
      const n = nutrientsFor(e.food, e.amount);
      const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
      rows.push(
        [
          e.date,
          mealLabel(e.meal),
          esc(e.food.name),
          esc(e.food.brand ?? ''),
          formatNumber(e.amount, 1),
          e.food.unit,
          formatNumber(n.kcal, 0),
          formatNumber(n.protein, 1),
          formatNumber(n.carbs, 1),
          formatNumber(n.fat, 1),
        ].join(';'),
      );
    }
    const csv = rows.join('\n');
    if (Platform.OS === 'web') {
      download('fitlife-ernaehrung.csv', '﻿' + csv, 'text/csv');
      toast('CSV heruntergeladen');
      return;
    }
    try {
      await Share.share({ title: 'FitLife Ernährungstagebuch', message: csv });
    } catch {
      notify('Fehler', 'Der Export konnte nicht geteilt werden.');
    }
  };

  const applyBackup = async (data: Partial<AppState>) => {
    const ok = await confirm('Backup wiederherstellen?', 'Alle aktuellen Daten werden durch das Backup ersetzt.', 'Wiederherstellen', true);
    if (!ok) return;
    actions.importData(data);
    setImportText('');
    setShowImport(false);
    toast({ message: 'Backup wiederhergestellt', icon: 'check' });
  };

  const doImport = async () => {
    try {
      await applyBackup(parseBackup(importText));
    } catch (e) {
      notify('Ungültige Daten', e instanceof Error ? e.message : 'Kein gültiges Backup.');
    }
  };

  const restoreFrom = async (uri: string) => {
    try {
      await applyBackup(await readBackupFile(uri));
    } catch (e) {
      notify('Backup', e instanceof Error ? e.message : 'Das Backup konnte nicht gelesen werden.');
    }
  };

  const restoreFromPicker = async () => {
    try {
      const res = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
      if (res.canceled) return;
      await restoreFrom(res.result.uri);
    } catch (e) {
      notify('Backup', e instanceof Error ? e.message : 'Die Datei konnte nicht geöffnet werden.');
    }
  };

  const backupNow = async () => {
    const r = await runBackup(state);
    if (r.ok) {
      actions.markAutoBackup(Date.now());
      setBackups(listBackups());
      toast({ message: r.folderError ? 'Gesichert – aber der Ordner war nicht erreichbar' : 'Backup gespeichert', icon: r.folderError ? 'alert' : 'check' });
    } else {
      notify('Backup', r.error ?? 'Das Backup konnte nicht gespeichert werden.');
    }
  };

  const chooseFolder = async () => {
    const f = await pickBackupFolder();
    if (!f) return;
    actions.updateSettings({ autoBackupFolder: f.uri });
    toast({ message: `Backups gehen jetzt auch nach „${f.name}“`, icon: 'folder' });
  };

  const reset = async () => {
    const ok = await confirm('Alle Daten löschen?', 'Profil, Tagebuch, Gewicht, Trainings und Einstellungen werden unwiderruflich gelöscht.', 'Alles löschen', true);
    if (!ok) return;
    await cancelAll();
    actions.resetAll();
    router.replace('/onboarding');
  };

  return (
    <Screen edges={['bottom']}>
      <Card style={{ gap: 10 }}>
        <Txt variant="h3">Übersicht</Txt>
        <Txt variant="small">
          {state.foodLog.length} Mahlzeiten-Einträge · {state.workouts.length} Aktivitäten · {state.weights.length} Gewichtseinträge · {state.customFoods.length} eigene
          Lebensmittel
        </Txt>
        <Txt variant="caption">Alle Daten werden ausschließlich lokal auf deinem Gerät gespeichert. Es gibt kein Konto und keine Cloud.</Txt>
      </Card>

      <Txt variant="label">Automatisches Backup</Txt>
      <Card padded={false} style={{ paddingHorizontal: 14 }}>
        <SwitchRow
          title="Täglich automatisch sichern"
          subtitle={
            state.lastAutoBackupAt
              ? `Letztes Backup: ${new Date(state.lastAutoBackupAt).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
              : 'Noch kein automatisches Backup'
          }
          value={state.settings.autoBackup}
          onChange={(v) => actions.updateSettings({ autoBackup: v })}
          icon="backup-restore" tint={TILE.teal}
          testID="auto-backup-switch"
        />
        {state.settings.autoBackup ? (
          <View style={{ gap: 10, paddingBottom: 14 }}>
            <Row justify="space-between">
              <Txt style={{ flex: 1 }}>Aufbewahren</Txt>
              <Stepper
                value={state.settings.autoBackupKeep}
                onChange={(v) => actions.updateSettings({ autoBackupKeep: v })}
                min={2}
                max={30}
                format={(v) => `${v} Tage`}
                label="Backups aufbewahren"
              />
            </Row>
            {Platform.OS === 'ios' ? (
              <Card style={{ backgroundColor: colors.waterSoft, gap: 4 }}>
                <Txt variant="small" bold>
                  📁 So findest du die Backups
                </Txt>
                <Txt variant="small">
                  Dateien-App → „Auf meinem iPhone“ → FitLife → Backups. Von dort kannst du eine Datei mit „Bewegen“ in iCloud Drive legen – dann bleibt sie
                  auch erhalten, wenn die App gelöscht wird.
                </Txt>
              </Card>
            ) : null}
            {Platform.OS === 'android' ? (
              <View style={{ gap: 6 }}>
                <Txt bold>Zusätzlich in Ordner speichern</Txt>
                <Txt variant="caption">
                  Empfohlen: z. B. „Download/FitLife“ – dort bleiben die Backups auch erhalten, wenn die App gelöscht wird.
                </Txt>
                <Row gap={8}>
                  <Button
                    small
                    variant="soft"
                    icon="folder-outline"
                    title={state.settings.autoBackupFolder ? folderLabel(state.settings.autoBackupFolder) : 'Ordner wählen'}
                    full={false}
                    style={{ flex: 1 }}
                    onPress={() => void chooseFolder()}
                    testID="backup-folder"
                  />
                  {state.settings.autoBackupFolder ? (
                    <IconButton icon="close" label="Ordner entfernen" onPress={() => actions.updateSettings({ autoBackupFolder: '' })} />
                  ) : null}
                </Row>
              </View>
            ) : null}
            {Platform.OS === 'web' ? <Txt variant="caption">Automatische Backups laufen in der installierten App.</Txt> : null}
            <Button title="Jetzt sichern" icon="content-save-outline" variant="secondary" small onPress={() => void backupNow()} testID="backup-now" />
          </View>
        ) : null}
      </Card>

      {backups.length > 0 ? (
        <>
          <Txt variant="label">Gespeicherte Backups</Txt>
          <Card padded={false} style={{ paddingHorizontal: 14 }}>
            {backups.slice(0, 7).map((b, i) => (
              <View key={b.uri}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  title={formatShortDate(b.date)}
                  subtitle={`${formatNumber(b.size / 1024)} KB`}
                  icon="file-document-outline" tint={TILE.blue}
                  right={<Button small variant="ghost" title="Wiederherstellen" full={false} onPress={() => void restoreFrom(b.uri)} />}
                />
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <Txt variant="label">Manuell</Txt>
      <Card style={{ gap: 10 }}>
        <Txt variant="h3">Backup</Txt>
        <Txt variant="small">Sichere deine Daten regelmäßig, z. B. vor einem Handywechsel.</Txt>
        <Button title="Backup exportieren (JSON)" icon="export" onPress={() => void exportJson()} testID="data-export" />
        <Button title="Ernährungstagebuch als CSV" icon="file-delimited-outline" variant="secondary" onPress={() => void exportCsv()} />
        {showImport ? (
          <>
            <Input label="Backup-Text einfügen" value={importText} onChangeText={setImportText} multiline numberOfLines={5} placeholder='{"app":"FitLife", ...}' autoCorrect={false} autoCapitalize="none" testID="data-import-text" />
            <Button title="Wiederherstellen" icon="import" onPress={() => void doImport()} disabled={importText.trim().length < 10} testID="data-import" />
          </>
        ) : (
          <Row gap={8}>
            {Platform.OS !== 'web' ? (
              <Button title="Aus Datei" icon="file-import-outline" variant="secondary" full={false} style={{ flex: 1 }} onPress={() => void restoreFromPicker()} testID="data-import-file" />
            ) : null}
            <Button title="Text einfügen" icon="import" variant="secondary" full={false} style={{ flex: 1 }} onPress={() => setShowImport(true)} />
          </Row>
        )}
      </Card>

      <Card style={{ gap: 10 }}>
        <Txt variant="h3">Zurücksetzen</Txt>
        <Button title="Alle Daten löschen" icon="delete-forever" variant="danger" onPress={() => void reset()} testID="data-reset" />
      </Card>
    </Screen>
  );
}
