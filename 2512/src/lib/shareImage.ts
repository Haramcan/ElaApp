import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** renders a view to a JPEG and opens the share sheet (WhatsApp, Instagram, …) */
export async function shareViewAsImage(ref: RefObject<ComponentRef<typeof View> | null>, title = '2512'): Promise<void> {
  if (Platform.OS === 'web') throw new Error('Teilen als Bild geht nur in der App auf dem Handy.');
  if (!ref.current) throw new Error('Noch nicht bereit.');
  const uri = await captureRef(ref, { format: 'jpg', quality: 0.92, result: 'tmpfile' });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
  await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: title });
}
