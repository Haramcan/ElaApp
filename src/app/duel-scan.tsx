import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useToast } from '../components/Toast';
import { Button, Icon, IconButton, Row, Txt } from '../components/ui';
import { applyDuelCode, extractDuelCode } from '../lib/duel';
import { useHaptics } from '../lib/platform';
import { useStore } from '../lib/store';

/** Scans the QR code of another phone and applies the duel invite / score */
export default function DuelScan() {
  const { state, actions } = useStore();
  const toast = useToast();
  const haptics = useHaptics();
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState('');
  const locked = useRef(false);

  const onScanned = (res: BarcodeScanningResult) => {
    if (locked.current) return;
    const code = extractDuelCode(String(res.data ?? ''));
    if (!code) {
      setError('Das ist kein FitLife-Duell-Code.');
      return;
    }
    locked.current = true;
    try {
      const { duel, isNew } = applyDuelCode(state, code, state.profile.name || 'Ich');
      actions.saveDuel(duel);
      haptics.success();
      toast({ message: isNew ? `Duell gegen ${duel.opponentName} angenommen! 🔥` : `Stand von ${duel.opponentName} aktualisiert`, icon: 'sword-cross' });
      router.replace({ pathname: '/duel', params: { id: duel.id } });
    } catch (e) {
      haptics.warning();
      setError(e instanceof Error ? e.message : 'Ungültiger Code');
      setTimeout(() => {
        locked.current = false;
      }, 1500);
    }
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/duels'));

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {permission?.granted ? (
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScanned} />
      ) : null}
      <SafeAreaView style={{ flex: 1, justifyContent: 'space-between', padding: 16 }}>
        <Row justify="space-between">
          <IconButton icon="close" label="Schließen" color="#fff" bg="rgba(0,0,0,0.4)" onPress={close} testID="duel-scan-close" />
          <Txt bold color="#fff">
            Duell-QR scannen
          </Txt>
          <View style={{ width: 40 }} />
        </Row>
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 240, height: 240, borderRadius: 24, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)' }} />
        </View>
        <View style={{ gap: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 16, padding: 14 }}>
          {!permission?.granted ? (
            <>
              <Row gap={8}>
                <Icon name="camera-off" color="#fff" />
                <Txt color="#fff" style={{ flex: 1 }}>
                  {Platform.OS === 'web' ? 'Scannen geht in der installierten App.' : 'Für das Scannen braucht FitLife Zugriff auf die Kamera.'}
                </Txt>
              </Row>
              {Platform.OS !== 'web' ? <Button title="Kamera erlauben" icon="camera" onPress={() => void requestPermission()} /> : null}
            </>
          ) : (
            <Txt color="#fff" center>
              Halte die Kamera auf den QR-Code im Duell des anderen Handys.
            </Txt>
          )}
          {error ? (
            <Txt color="#ffb4a8" center>
              {error}
            </Txt>
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}
