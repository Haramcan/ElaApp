import { Alert, Platform } from 'react-native';

import type { PhotoSource } from './storage';

/** asks "Kamera oder Galerie?" (web: always the gallery) */
export function choosePhotoSource(title = 'Foto hinzufügen'): Promise<PhotoSource | null> {
  if (Platform.OS === 'web') return Promise.resolve('library');
  return new Promise((resolve) => {
    Alert.alert(title, undefined, [
      { text: 'Foto machen', onPress: () => resolve('camera') },
      { text: 'Aus der Galerie', onPress: () => resolve('library') },
      { text: 'Abbrechen', style: 'cancel', onPress: () => resolve(null) },
    ], { cancelable: true, onDismiss: () => resolve(null) });
  });
}
