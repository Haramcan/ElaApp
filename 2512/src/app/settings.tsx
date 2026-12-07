import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import React, { useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../components/DatePicker';
import { Button, Card, Field, Txt } from '../components/ui';
import { exportBackup, importBackup } from '../lib/storage';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') (globalThis as any).alert?.(`${title}\n${msg}`);
  else Alert.alert(title, msg);
}

export default function Settings() {
  const { data, updateSettings, mergeBackup } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const photoCount = data.memories.reduce((n, m) => n + m.photos.length, 0);

  const doExport = async () => {
    try {
      setBusy('export');
      const res = await exportBackup(data);
      notify('Backup fertig', `Ordner „${res.folder}“ mit ${data.memories.length} Erinnerungen und ${res.photos} Fotos wurde gespeichert.`);
    } catch (e) {
      notify('Backup', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const doImport = async () => {
    try {
      setBusy('import');
      const incoming = await importBackup();
      const n = mergeBackup(incoming);
      notify('Wiederhergestellt', `${n} Erinnerungen wurden übernommen.`);
    } catch (e) {
      notify('Wiederherstellen', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 14 }}>
        <Txt variant="h2">Ihr zwei</Txt>
        <Field label="Namen" value={data.settings.names ?? ''} onChangeText={(t) => updateSettings({ names: t || undefined })} placeholder="z. B. Can & Ela" icon="people-outline" />
        <DateField label="Zusammen seit" value={data.settings.togetherSince} onChange={(v) => updateSettings({ togetherSince: v })} allowClear />
        <Txt variant="small">Mit Datum zeigt die Startseite, wie viele Tage ihr schon zusammen seid und wann der nächste Jahrestag ist.</Txt>
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h2">Sichern</Txt>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Ionicons name="shield-checkmark" size={20} color={colors.primary} style={{ marginTop: 2 }} />
          <Text style={{ flex: 1, color: colors.muted, fontSize: 14, lineHeight: 20 }}>
            Alle Erinnerungen und Fotos ({data.memories.length} / {photoCount}) liegen nur in dieser App. Wird die App gelöscht oder das Handy getauscht, sind sie weg – also ab und zu ein Backup machen, z. B. in den Ordner „Download“ oder auf einen USB-Stick.
          </Text>
        </View>
        <Button title="Backup in Ordner speichern" icon="save-outline" onPress={() => void doExport()} loading={busy === 'export'} disabled={!!busy || !data.memories.length} />
        <Button title="Backup wiederherstellen" icon="refresh" variant="secondary" onPress={() => void doImport()} loading={busy === 'import'} disabled={!!busy} />
        <Txt variant="small">Beim Wiederherstellen den Ordner „2512-Backup-…“ selbst auswählen. Vorhandene Erinnerungen bleiben erhalten.</Txt>
      </Card>

      <Txt variant="small" style={{ textAlign: 'center' }}>2512 · Version {Constants.expoConfig?.version ?? '1.0.0'}</Txt>
    </ScrollView>
  );
}
