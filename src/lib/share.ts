import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

/** Opens the share sheet; on platforms without one the text is copied and `onCopied` is called */
export async function shareText(text: string, onCopied: () => void) {
  try {
    if (Platform.OS === 'web') {
      const nav = (globalThis as { navigator?: { share?: (d: { text: string }) => Promise<void> } }).navigator;
      if (nav?.share) await nav.share({ text });
      else {
        await Clipboard.setStringAsync(text);
        onCopied();
      }
      return;
    }
    await Share.share({ message: text });
  } catch {
    await Clipboard.setStringAsync(text).catch(() => {});
    onCopied();
  }
}
