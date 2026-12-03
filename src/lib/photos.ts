import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export type PhotoSource = 'camera' | 'library';

/** Opens the camera or library; returns a picked image URI or null */
export async function pickImage(source: PhotoSource, opts: { base64?: boolean; quality?: number } = {}): Promise<ImagePicker.ImagePickerAsset | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: opts.quality ?? 0.8, base64: opts.base64, allowsEditing: false };
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Kein Zugriff auf die Kamera. Bitte in den Einstellungen erlauben.');
    const res = await ImagePicker.launchCameraAsync(options);
    return res.canceled ? null : (res.assets[0] ?? null);
  }
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted && perm.accessPrivileges !== 'limited') throw new Error('Kein Zugriff auf die Fotos. Bitte in den Einstellungen erlauben.');
  }
  const res = await ImagePicker.launchImageLibraryAsync(options);
  return res.canceled ? null : (res.assets[0] ?? null);
}

/** Copies a picked image into the app's private documents folder so it survives cache clean-ups */
export async function persistPhoto(uri: string, id: string): Promise<string> {
  if (Platform.OS === 'web') return uri;
  const dir = new Directory(Paths.document, 'progress');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const dest = new File(dir, `${id}.jpg`);
  if (dest.exists) dest.delete();
  await new File(uri).copy(dest);
  return dest.uri;
}

export function deletePhotoFile(uri: string) {
  if (Platform.OS === 'web') return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}

/** Picks, downsizes and stores the home screen background; returns a uri usable by <Image> */
export async function pickBackground(): Promise<string | null> {
  const asset = await pickImage('library', { quality: 1 });
  if (!asset) return null;
  const ctx = ImageManipulator.manipulate(asset.uri);
  ctx.resize({ width: 1080 });
  const img = await ctx.renderAsync();
  if (Platform.OS === 'web') {
    // blob: urls don't survive a reload -> keep a small data uri
    const res = await img.saveAsync({ base64: true, format: SaveFormat.JPEG, compress: 0.6 });
    if (!res.base64) return null;
    return res.base64.startsWith('data:') ? res.base64 : `data:image/jpeg;base64,${res.base64}`;
  }
  const res = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return persistPhoto(res.uri, `home-bg-${Date.now()}`);
}
