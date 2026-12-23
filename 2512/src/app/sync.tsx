import Ionicons from '@expo/vector-icons/Ionicons';
import { cue } from '../lib/feedback';
import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocalSync } from '../../modules/local-sync';
import { CloudCard } from '../components/CloudCard';
import { QrCode } from '../components/QrCode';
import { isPairCode, joinCloud } from '../lib/cloud';
import { runCloudSync } from '../lib/cloudSync';
import { Button, Txt } from '../components/ui';
import { markAllKnown, newMediaCount, pickPackage, sharePackage } from '../lib/partner';
import { useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';
import { canHost, canScan, decodeTarget, encodeTarget, readReceived, startHost, stopHost, syncWithHost, updateHostData, type SyncTarget } from '../lib/wifiSync';
import { ensurePermission } from '../lib/permissions';

type Mode = 'choose' | 'host' | 'scan' | 'working' | 'done' | 'error';

export default function SyncScreen() {
  const { data, mergeData } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('choose');
  const [target, setTarget] = useState<SyncTarget | null>(null);
  const [status, setStatus] = useState('');
  const [summary, setSummary] = useState('');
  const [perm, requestPerm] = useCameraPermissions();
  const scanned = useRef(false);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // host: stop serving when leaving the screen
  useEffect(() => () => stopHost(), []);

  // host: react to the partner's requests
  useEffect(() => {
    if (mode !== 'host' || !LocalSync) return;
    const a = LocalSync.addListener('onActivity', (e) => {
      if (e.path.startsWith('media')) setStatus('Fotos & Videos werden übertragen …');
      else if (e.path === 'data') setStatus('Daten werden übertragen …');
    });
    const r = LocalSync.addListener('onReceived', () => {
      const incoming = readReceived();
      if (!incoming) return;
      const n = mergeData(incoming);
      dataRef.current = n.data;
      updateHostData(n.data);
      markAllKnown(n.data);
      cue('chime', 'success');
      setSummary(`${n.memories} Erinnerungen vom anderen Handy abgeglichen.`);
      setMode('done');
    });
    return () => {
      a.remove();
      r.remove();
    };
  }, [mode, mergeData]);

  const host = () => {
    try {
      setTarget(startHost(data));
      setStatus('Wartet auf das andere Handy …');
      setMode('host');
    } catch (e) {
      setSummary(e instanceof Error ? e.message : String(e));
      setMode('error');
    }
  };

  const scan = async () => {
    if (!perm?.granted) {
      if (!(await ensurePermission('kamera'))) return;
      await requestPerm();
    }
    scanned.current = false;
    setMode('scan');
  };

  const onCode = async (text: string) => {
    if (scanned.current) return;
    if (isPairCode(text)) {
      scanned.current = true;
      try {
        joinCloud(text);
        cue('chime', 'success');
        void runCloudSync({ getData: () => dataRef.current, mergeData }, { quiet: true });
        setSummary('Online verbunden 💞 Ab jetzt gleicht ihr euch automatisch ab – auch wenn ihr nicht zusammen seid. Die Fotos kommen nach und nach.');
        setMode('done');
      } catch (e) {
        setSummary(e instanceof Error ? e.message : String(e));
        setMode('error');
      }
      return;
    }
    const t = decodeTarget(text);
    if (!t) return;
    scanned.current = true;
    setMode('working');
    try {
      const res = await syncWithHost(t, dataRef.current, setStatus);
      const n = mergeData(res.incoming);
      markAllKnown(n.data);
      cue('chime', 'success');
      setSummary(`${n.memories} Erinnerungen abgeglichen · ${res.received} Dateien empfangen · ${res.sent} gesendet.`);
      setMode('done');
    } catch (e) {
      setSummary(e instanceof Error ? e.message : String(e));
      setMode('error');
    }
  };

  if (!canScan) {
    return (
      <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 22, paddingBottom: insets.bottom + 40 }}>
        <CloudCard />
        <View style={{ alignItems: 'center', padding: 20, gap: 10 }}>
          <Ionicons name="wifi-outline" size={36} color={colors.faint} />
          <Txt variant="h2">WLAN nur in der App</Txt>
          <Txt variant="small" style={{ textAlign: 'center' }}>Der WLAN-Abgleich verbindet zwei Handys direkt miteinander.</Txt>
        </View>
      </ScrollView>
    );
  }

  if (mode === 'scan') {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={(r) => void onCode(r.data)} />
        <View style={{ position: 'absolute', left: 30, right: 30, top: '28%', aspectRatio: 1, borderWidth: 2, borderColor: 'rgba(255,255,255,0.8)', borderRadius: 24 }} />
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 30, alignItems: 'center', gap: 14 }}>
          <Text style={{ color: '#fff', fontFamily: font.sansMedium, fontSize: 15, textAlign: 'center' }}>Den Code auf dem anderen Handy scannen</Text>
          <Button title="Abbrechen" variant="secondary" onPress={() => setMode('choose')} style={{ backgroundColor: 'rgba(255,255,255,0.9)' }} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 20, gap: 22, paddingBottom: insets.bottom + 40 }}>
      {mode === 'choose' ? (
        <>
          <CloudCard onScan={() => void scan()} />
          <Txt variant="label">Zusammen am selben Ort</Txt>
          <Txt variant="small">Gleicht eure Erinnerungen direkt zwischen zwei Handys ab – ohne Internet, ohne Cloud. Dafür im selben WLAN sein, oder ein Handy macht einen Hotspot und das andere verbindet sich damit.</Txt>
          {canHost ? <Choice icon="qr-code-outline" title="Code zeigen" sub="Dieses Handy wartet, das andere scannt" onPress={host} /> : null}
          <Choice icon="scan-outline" title="Code scannen" sub={canHost ? 'Auf dem anderen Handy zuerst „Code zeigen“ tippen' : 'Auf dem Android-Handy „Code zeigen“ tippen, dann hier scannen'} onPress={() => void scan()} />
          {!canHost ? <Txt variant="small">Auf dem iPhone kann nur gescannt werden – den Code zeigt immer das Android-Handy. Der Abgleich geht trotzdem in beide Richtungen.</Txt> : null}
          <Txt variant="label">Ohne Internet-Abgleich</Txt>
          <FileSync />
          <View style={{ gap: 6 }}>
            <Txt variant="label">Gut zu wissen</Txt>
            <Txt variant="small">Neues kommt dazu, geänderte Erinnerungen werden auf den neuesten Stand gebracht. Gelöscht wird beim Abgleich nichts. Die Wunschliste bleibt geheim und wird nie übertragen.</Txt>
          </View>
        </>
      ) : null}

      {mode === 'host' && target ? (
        <View style={{ alignItems: 'center', gap: 18, paddingTop: 10 }}>
          <QrCode value={encodeTarget(target)} size={250} />
          <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22, textAlign: 'center' }}>Auf dem anderen Handy „Code scannen“</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ActivityIndicator color={colors.muted} />
            <Txt variant="small">{status}</Txt>
          </View>
          <Txt variant="small" style={{ textAlign: 'center' }}>Bildschirm bitte anlassen, bis der Abgleich fertig ist.</Txt>
          <Button title="Abbrechen" variant="ghost" onPress={() => { stopHost(); setMode('choose'); }} />
        </View>
      ) : null}

      {mode === 'working' ? (
        <View style={{ alignItems: 'center', gap: 14, paddingTop: 60 }}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 20 }}>Abgleich läuft</Text>
          <Txt variant="small">{status}</Txt>
        </View>
      ) : null}

      {mode === 'done' || mode === 'error' ? (
        <View style={{ alignItems: 'center', gap: 14, paddingTop: 50 }}>
          <Ionicons name={mode === 'done' ? 'checkmark-circle-outline' : 'alert-circle-outline'} size={56} color={mode === 'done' ? colors.primary : colors.danger} />
          <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 24 }}>{mode === 'done' ? 'Fertig abgeglichen' : 'Hat nicht geklappt'}</Text>
          <Txt variant="small" style={{ textAlign: 'center', maxWidth: 300 }}>{summary}</Txt>
          <Button title={mode === 'done' ? 'Fertig' : 'Nochmal versuchen'} variant={mode === 'done' ? 'primary' : 'secondary'} onPress={() => { stopHost(); setMode('choose'); }} />
        </View>
      ) : null}
    </ScrollView>
  );
}

function Choice({ icon, title, sub, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; sub: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, opacity: pressed ? 0.75 : 1 })}>
      <Ionicons name={icon} size={28} color={colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 21 }}>{title}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13.5, marginTop: 2 }}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.faint} />
    </Pressable>
  );
}

/** sync via a file (WhatsApp, AirDrop, Mail …): only what is new since the last exchange */
function FileSync() {
  const { data, mergeData } = useStore();
  const { colors } = useTheme();
  const [busy, setBusy] = useState('');
  // recounted after every send/receive (tick) and whenever the data changes
  const [tick, setTick] = useState(0);
  const fresh = useMemo(() => newMediaCount(data) + tick * 0, [data, tick]);

  const send = async (onlyNew: boolean) => {
    try {
      setBusy('Bereite vor …');
      await sharePackage(data, { onlyNew, onProgress: (d, t) => setBusy(t ? `Fotos ${d}/${t} …` : 'Bereite vor …') });
      setTick((x) => x + 1);
    } catch (e) {
      Alert.alert('Senden', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };
  const receive = async () => {
    try {
      setBusy('Datei wird gelesen …');
      const incoming = await pickPackage();
      if (!incoming) return;
      const n = mergeData(incoming);
      cue('chime', 'success');
      Alert.alert('Abgeglichen 💞', `${n.memories} Erinnerungen, ${n.ideas} Bucketlist-Einträge und ${n.capsules} Zeitkapseln wurden zusammengeführt – nichts wurde überschrieben.`);
      setTick((x) => x + 1);
    } catch (e) {
      Alert.alert('Empfangen', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chatbubbles-outline" size={19} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 20 }}>Per WhatsApp abgleichen</Text>
          <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Auch wenn ihr nicht zusammen seid</Text>
        </View>
      </View>
      <Txt variant="small">Du schickst eine Datei mit allem, was neu ist. Auf dem anderen Handy wird sie hier mit „Datei öffnen“ geöffnet – alles wird ergänzt. Dann kommt eine Datei zurück.</Txt>
      <Button title={busy && !busy.startsWith('Datei') ? busy : fresh ? `Neues senden · ${fresh} ${fresh === 1 ? 'Foto' : 'Fotos'}` : 'Neues senden'} icon="paper-plane-outline" loading={!!busy && !busy.startsWith('Datei')} disabled={!!busy} onPress={() => void send(true)} />
      <Button title={busy.startsWith('Datei') ? busy : 'Datei öffnen'} icon="download-outline" variant="secondary" loading={busy.startsWith('Datei')} disabled={!!busy} onPress={() => void receive()} />
      <Pressable onPress={() => void send(false)} disabled={!!busy} hitSlop={6} style={{ alignSelf: 'center' }}>
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12.5 }}>Alles nochmal komplett senden</Text>
      </Pressable>
    </View>
  );
}
