import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Share, Text, TextInput, View } from 'react-native';

import { createCloud, joinCloud, leaveCloud, pairCode } from '../lib/cloud';
import { runCloudSync, useCloud } from '../lib/cloudSync';
import { cue } from '../lib/feedback';
import { offerNotifications } from '../lib/permissions';
import { inPopupSlot } from '../lib/popups';
import { DEFAULT_NOTIFY } from '../lib/types';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import { QrCode } from './QrCode';
import { Button, Txt } from './ui';

function ago(t?: number): string {
  if (!t) return 'noch nie';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'gerade eben';
  const m = Math.round(s / 60);
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60);
  if (h < 24) return `vor ${h} Std.`;
  return new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}

/** Online-Abgleich: einmal verbinden, danach geht alles von selbst */
export function CloudCard({ onScan }: { onScan?: () => void }) {
  const { data, mergeData, updateSettings } = useStore();
  const { colors } = useTheme();
  const cloud = useCloud();
  const c = cloud.config;
  const [showCode, setShowCode] = useState(false);
  const [paste, setPaste] = useState<string | null>(null);

  const deps = { getData: () => data, mergeData };
  const syncNow = () => {
    void runCloudSync(deps, { quiet: true }).then(() => cue('chime', 'success'));
  };

  const askNotify = () => void inPopupSlot('notify', () => offerNotifications(!!data.settings.notify?.enabled, 'dein Schatz', () => updateSettings({ notify: { ...DEFAULT_NOTIFY, ...data.settings.notify, enabled: true } })));
  const create = () => {
    createCloud();
    setShowCode(true);
    askNotify();
    void runCloudSync(deps, { quiet: true });
  };
  const join = (text: string) => {
    try {
      joinCloud(text.trim());
      setPaste(null);
      cue('chime', 'success');
      void runCloudSync(deps, { quiet: true });
      askNotify();
    } catch (e) {
      Alert.alert('Code', e instanceof Error ? e.message : String(e));
    }
  };
  const leave = () =>
    Alert.alert('Online-Abgleich trennen?', 'Auf diesem Handy bleibt alles erhalten. Zum Wiederverbinden brauchst du den Code vom anderen Handy.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Trennen', style: 'destructive', onPress: () => { leaveCloud(); setShowCode(false); } },
    ]);
  const shareCode = () => {
    if (!c) return;
    void Share.share({ message: `Unser geheimer 2512-Code – in der App unter „Mit Partner abgleichen → Code einfügen“ eintragen. Nicht weitergeben 💞\n\n${pairCode(c)}` });
  };

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={c ? 'cloud-done-outline' : 'cloud-outline'} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 20 }}>Online abgleichen</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>{c ? 'Verbunden · geht ganz von selbst' : 'Von überall – verschlüsselt'}</Text>
      </View>
      {c ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.lastError ? colors.danger : '#4caf7a' }} /> : null}
    </View>
  );

  const pasteBox =
    paste !== null ? (
      <View style={{ gap: 8 }}>
        <TextInput
          value={paste}
          onChangeText={setPaste}
          placeholder="Code einfügen oder abtippen"
          placeholderTextColor={colors.faint}
          autoCapitalize="none"
          autoCorrect={false}
          multiline
          style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, color: colors.text, fontFamily: font.sans, fontSize: 13, minHeight: 60 }}
        />
        <Button title="Verbinden" icon="link-outline" disabled={!paste.trim()} onPress={() => join(paste)} />
      </View>
    ) : null;

  if (!c) {
    return (
      <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 12 }}>
        {header}
        <Txt variant="small">Einmal verbinden – danach landet alles Neue automatisch auf dem anderen Handy, egal wo ihr seid. Alles wird auf dem Handy verschlüsselt, bevor es hochgeht; lesen kann es nur, wer euren Code hat.</Txt>
        <Button title="Code erstellen" icon="key-outline" onPress={create} />
        <Txt variant="small" style={{ textAlign: 'center' }}>Nur auf einem Handy erstellen – das andere scannt ihn dann.</Txt>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {onScan ? <Button title="Code scannen" icon="scan-outline" variant="secondary" onPress={onScan} style={{ flex: 1 }} /> : null}
          <Button title="Code einfügen" icon="clipboard-outline" variant="secondary" onPress={() => setPaste(paste === null ? '' : null)} style={{ flex: 1 }} />
        </View>
        {pasteBox}
      </View>
    );
  }

  const m = cloud.media;
  const progress = cloud.running
    ? m && m.upTotal + m.downTotal > 0
      ? `Fotos: ${m.up}/${m.upTotal} hoch · ${m.down}/${m.downTotal} runter`
      : cloud.phase
    : c.lastError
      ? `Zuletzt nicht geklappt: ${c.lastError}`
      : `Zuletzt abgeglichen: ${ago(c.lastSync)}`;

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 12 }}>
      {header}
      <Txt variant="small" color={c.lastError && !cloud.running ? colors.danger : undefined}>{progress}</Txt>
      {cloud.news ? <Txt variant="small">Zuletzt neu – {cloud.news}</Txt> : null}
      {!c.rescueSavedAt ? (
        <Pressable onPress={() => router.push('/rescue')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.cardAlt, opacity: pressed ? 0.75 : 1 })}>
          <Ionicons name="shield-checkmark-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: font.sansSemi, fontSize: 14 }}>Notfall-Schlüssel sichern</Text>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Falls ein Handy weg ist, holt ihr damit alles zurück.</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.faint} />
        </Pressable>
      ) : null}
      <Button title={cloud.running ? 'Gleicht ab …' : 'Jetzt abgleichen'} icon="sync-outline" loading={cloud.running} disabled={cloud.running} onPress={syncNow} />
      <Button title={showCode ? 'Code ausblenden' : 'Code fürs andere Handy'} icon="qr-code-outline" variant="secondary" onPress={() => setShowCode((s) => !s)} />
      {showCode ? (
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 6 }}>
          <QrCode value={pairCode(c)} size={220} />
          <Txt variant="small" style={{ textAlign: 'center', maxWidth: 290 }}>Auf dem anderen Handy: „Mit Partner abgleichen“ → „Code scannen“. Wer diesen Code hat, kann eure Erinnerungen lesen – also nur euch beiden zeigen.</Txt>
          <Button title="Als Text schicken" icon="share-outline" variant="ghost" onPress={shareCode} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 22 }}>
        {c.rescueSavedAt ? (
          <Pressable onPress={() => router.push('/rescue')} hitSlop={6}>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Notfall-Karte</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={leave} hitSlop={6}>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Online-Abgleich trennen</Text>
        </Pressable>
      </View>
    </View>
  );
}
