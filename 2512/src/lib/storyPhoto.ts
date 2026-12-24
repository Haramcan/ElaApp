import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { photoUri, WEB } from './storage';

const HEIGHT = 1600;

/** Foto als Daten-Adresse für die Story-Zeichenfläche (passend verkleinert); null = nicht lesbar */
export async function storyPhoto(name: string): Promise<string | null> {
  if (WEB) return photoUri(name);
  try {
    const ctx = ImageManipulator.manipulate(photoUri(name));
    ctx.resize({ height: HEIGHT });
    const img = await ctx.renderAsync();
    const res = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    try {
      new File(res.uri).delete();
    } catch {
      // Zwischendatei räumt das System weg
    }
    return res.base64 ? `data:image/jpeg;base64,${res.base64}` : null;
  } catch {
    return null;
  }
}
