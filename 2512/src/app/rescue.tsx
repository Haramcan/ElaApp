import Ionicons from '@expo/vector-icons/Ionicons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import makeQr from 'qrcode-generator';
import React, { useRef, useState } from 'react';
import { Alert, Platform, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QrCode } from '../components/QrCode';
import { Button, Txt } from '../components/ui';
import { codeGroups, markRescueSaved, pairCode } from '../lib/cloud';
import { useCloud } from '../lib/cloudSync';
import { cue } from '../lib/feedback';
import { shareViewAsImage } from '../lib/shareImage';
import { usePeople } from '../lib/store';
import { font, useTheme } from '../lib/theme';

const INK = '#3b2a26';
const PAPER = '#fbf6ee';
const ROSE = '#c25b6a';

const STEPS = ['2512 auf dem neuen Handy installieren', 'Mehr → Mit Partner abgleichen', '„Code scannen“ – oder „Code einfügen“ und die Zeichen unten abtippen', 'Kurz warten: Erinnerungen, Kapseln und Fotos kommen zurück'];

function today() {
  return new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** die Notfall-Karte als PDF (zum Drucken oder in „Dateien“ ablegen) */
function rescueHtml(code: string, groups: string[], names: string, date: string): string {
  const qr = makeQr(0, 'M');
  qr.addData(code);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  const rows = [0, 4, 8, 12].map((i) => `<div class="row">${groups.slice(i, i + 4).join('<span>·</span>')}</div>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  @page { margin: 0 }
  body { margin: 0; font-family: Georgia, serif; color: ${INK}; background: #fff; }
  .card { margin: 48px auto; width: 480px; border: 2px dashed ${ROSE}; border-radius: 22px; padding: 34px 38px; background: ${PAPER}; }
  .kicker { font: 600 11px Helvetica, sans-serif; letter-spacing: 3px; color: ${ROSE}; text-transform: uppercase; }
  h1 { margin: 6px 0 2px; font-size: 30px; font-weight: 400; }
  .sub { font: 13px Helvetica, sans-serif; color: #7b6a64; }
  .qr { width: 210px; margin: 22px auto 12px; background: #fff; padding: 8px; border-radius: 12px; }
  .row { font: 600 19px 'Courier New', monospace; letter-spacing: 2px; text-align: center; margin: 4px 0; }
  .row span { color: #c8b8b0; margin: 0 6px; }
  ol { font: 13px/1.6 Helvetica, sans-serif; padding-left: 18px; margin: 20px 0 14px; }
  .warn { font: 12px Helvetica, sans-serif; color: #7b6a64; border-top: 1px solid #e8dcd4; padding-top: 12px; }
  </style></head><body><div class="card">
  <div class="kicker">2512 · Notfall-Schlüssel</div>
  <h1>Unser Schlüssel</h1>
  <div class="sub">${names} · gesichert am ${date}</div>
  <div class="qr">${svg}</div>
  ${rows}
  <ol>${STEPS.map((s) => `<li>${s}</li>`).join('')}</ol>
  <div class="warn">🔒 Wer diese Karte hat, kann eure Erinnerungen lesen. Gut aufheben – nicht teilen.</div>
  </div></body></html>`;
}

export default function RescueScreen() {
  const { config } = useCloud();
  const people = usePeople();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState<'' | 'img' | 'pdf'>('');
  const [date] = useState(today);

  if (!config) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 10 }}>
        <Ionicons name="cloud-offline-outline" size={36} color={colors.faint} />
        <Txt variant="h2">Noch nicht verbunden</Txt>
        <Txt variant="small" style={{ textAlign: 'center' }}>Die Notfall-Karte gibt es, sobald der Online-Abgleich eingerichtet ist.</Txt>
      </View>
    );
  }

  const code = pairCode(config);
  const groups = codeGroups(config);
  const names = `${people.a} & ${people.b}`;
  const W = Math.min(width - 32, 400);

  const saved = () => {
    markRescueSaved();
    cue('chime', 'success');
  };
  const asImage = async () => {
    setBusy('img');
    try {
      await shareViewAsImage(ref, 'Notfall-Schlüssel sichern');
      saved();
    } catch (e) {
      Alert.alert('Sichern', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };
  const asPdf = async () => {
    setBusy('pdf');
    try {
      const html = rescueHtml(code, groups, names, date);
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (!(await Sharing.isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Notfall-Schlüssel sichern', UTI: 'com.adobe.pdf' });
      }
      saved();
    } catch (e) {
      Alert.alert('Sichern', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, gap: 18, alignItems: 'center', paddingBottom: insets.bottom + 40 }}>
      <Txt variant="small" style={{ textAlign: 'center', maxWidth: 340 }}>
        Wenn ein Handy verloren geht oder kaputt ist, holt ihr mit dieser Karte alles zurück. Speichere sie dort, wo nur du rankommst – oder druck sie aus.
      </Txt>

      <View ref={ref} collapsable={false} style={{ width: W, backgroundColor: PAPER, borderRadius: 22, padding: 24, borderWidth: 2, borderColor: ROSE, borderStyle: 'dashed', gap: 4 }}>
        <Text style={{ color: ROSE, fontFamily: font.sansSemi, fontSize: 10.5, letterSpacing: 2.6 }}>2512 · NOTFALL-SCHLÜSSEL</Text>
        <Text style={{ color: INK, fontFamily: font.serif, fontSize: 28 }}>Unser Schlüssel</Text>
        <Text style={{ color: '#7b6a64', fontFamily: font.sans, fontSize: 12.5 }}>
          {names} · {date}
        </Text>
        <View style={{ alignItems: 'center', marginVertical: 16 }}>
          <QrCode value={code} size={Math.min(200, W - 80)} />
        </View>
        {[0, 4, 8, 12].map((i) => (
          <Text key={i} style={{ color: INK, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 15, letterSpacing: 1, textAlign: 'center', marginVertical: 2 }} numberOfLines={1} adjustsFontSizeToFit>
            {groups.slice(i, i + 4).join('   ')}
          </Text>
        ))}
        <View style={{ marginTop: 16, gap: 5 }}>
          {STEPS.map((s, i) => (
            <View key={s} style={{ flexDirection: 'row', gap: 8 }}>
              <Text style={{ color: ROSE, fontFamily: font.sansSemi, fontSize: 12.5, width: 14 }}>{i + 1}</Text>
              <Text style={{ color: INK, fontFamily: font.sans, fontSize: 12.5, flex: 1, lineHeight: 18 }}>{s}</Text>
            </View>
          ))}
        </View>
        <Text style={{ color: ROSE, fontFamily: font.hand, fontSize: 20, marginTop: 14, transform: [{ rotate: '-2deg' }] }}>Gut aufheben – nicht teilen 🔒</Text>
      </View>

      <View style={{ width: W, gap: 10 }}>
        <Button title="Als Bild sichern" icon="image-outline" loading={busy === 'img'} disabled={!!busy} onPress={() => void asImage()} />
        <Button title="Als PDF sichern / drucken" icon="document-text-outline" variant="secondary" loading={busy === 'pdf'} disabled={!!busy} onPress={() => void asPdf()} />
        {config.rescueSavedAt ? (
          <Txt variant="small" style={{ textAlign: 'center' }}>
            ✓ Zuletzt gesichert am {new Date(config.rescueSavedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}
          </Txt>
        ) : (
          <Txt variant="small" style={{ textAlign: 'center' }}>Tipp: in einen privaten Ordner, in den Passwort-Manager oder ausgedruckt zu wichtigen Papieren.</Txt>
        )}
      </View>
    </ScrollView>
  );
}
