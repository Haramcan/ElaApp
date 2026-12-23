import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import { Camera } from 'expo-camera';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Alert, Linking, Platform } from 'react-native';

/**
 * Freundliche Berechtigungs-Abfrage:
 * 1. beim ersten Mal kurz erklären, wofür – dann fragt das Handy selbst ("Erlauben")
 * 2. wurde es abgelehnt, direkt in die Einstellungen von 2512 springen können
 */

export type PermissionKind = 'mikrofon' | 'kamera' | 'standort' | 'fotos';

interface Perm {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
}

const INFO: Record<PermissionKind, { title: string; why: string; setting: string; get: () => Promise<Perm>; ask: () => Promise<Perm> }> = {
  mikrofon: {
    title: 'Mikrofon erlauben',
    why: 'Damit du Sprachnachrichten aufnehmen kannst – für Briefe, Erinnerungen und Überraschungen. Aufgenommen wird nur, solange du auf Aufnahme tippst.',
    setting: 'Mikrofon',
    get: getRecordingPermissionsAsync,
    ask: requestRecordingPermissionsAsync,
  },
  kamera: {
    title: 'Kamera erlauben',
    why: 'Für Fotos direkt aus der App und zum Scannen von QR-Codes (Abgleich & Schatzsuche).',
    setting: 'Kamera',
    get: Camera.getCameraPermissionsAsync,
    ask: Camera.requestCameraPermissionsAsync,
  },
  standort: {
    title: 'Standort erlauben',
    why: 'Für Orte auf der Karte, den Kompass der Schatzsuche und euren Weg, wenn du ihn aufzeichnest. Sonst nur, während die App offen ist.',
    setting: 'Standort → „Beim Verwenden der App“',
    get: Location.getForegroundPermissionsAsync,
    ask: Location.requestForegroundPermissionsAsync,
  },
  fotos: {
    title: 'Fotos erlauben',
    why: 'Damit du Bilder aus deiner Galerie zu Erinnerungen und Briefen hinzufügen kannst.',
    setting: 'Fotos',
    get: ImagePicker.getMediaLibraryPermissionsAsync,
    ask: ImagePicker.requestMediaLibraryPermissionsAsync,
  },
};

/** ältere installierte Versionen (bis 1.9) hatten keine Mikrofon-Freigabe – dann hilft nur die neue Version */
function micMissingInBuild(): boolean {
  if (Platform.OS === 'web') return false;
  const v = (Constants.nativeAppVersion ?? Constants.expoConfig?.version ?? '0').split('.').map(Number);
  return v[0] < 1 || (v[0] === 1 && v[1] < 10);
}

const ask = (title: string, text: string, ok: string) =>
  new Promise<boolean>((resolve) => {
    if (Platform.OS === 'web') return resolve(true);
    Alert.alert(title, text, [
      { text: 'Später', style: 'cancel', onPress: () => resolve(false) },
      { text: ok, onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });

/**
 * Benachrichtigungen anbieten (z. B. nach dem Willkommensbrief): sonst merkt man nicht,
 * wenn Post kommt, jemand an einen denkt oder die Schatzsuche startet.
 */
export async function offerNotifications(alreadyOn: boolean, partner: string, enable: () => void) {
  if (alreadyOn || Platform.OS === 'web') return;
  const go = await ask('Benachrichtigungen einschalten?', `Damit du merkst, wenn ${partner} dir einen Brief schreibt, an dich denkt oder eine Überraschung wartet. Gleich fragt dein Handy – tippe auf „Erlauben“.`, 'Einschalten');
  if (!go) return;
  const { requestNotificationPermission } = await import('./notifications');
  if (await requestNotificationPermission()) {
    enable();
    return;
  }
  const open = await ask('Benachrichtigungen sind aus', Platform.OS === 'ios' ? 'Einstellungen → 2512 → Mitteilungen → „Mitteilungen erlauben“' : 'Einstellungen → Apps → 2512 → Benachrichtigungen', 'Einstellungen öffnen');
  if (open) openAppSettings();
}

export function openAppSettings() {
  void Linking.openSettings();
}

/** sorgt für die Berechtigung – mit Erklärung vorher und Weg in die Einstellungen danach */
export async function ensurePermission(kind: PermissionKind): Promise<boolean> {
  if (Platform.OS === 'web' && kind !== 'standort') return true;
  const info = INFO[kind];
  try {
    const now = await info.get();
    if (now.granted) return true;

    if (kind === 'mikrofon' && micMissingInBuild()) {
      Alert.alert('Neue App-Version nötig', 'In dieser installierten Version fehlt die Mikrofon-Freigabe – deshalb taucht 2512 auch nicht in den Mikrofon-Einstellungen auf. Mit Version 1.10 (einmal neu installieren) geht es. Deine Daten bleiben erhalten.');
      return false;
    }

    // noch nie gefragt (oder darf nochmal fragen): erst erklären, dann fragt das Handy
    if (now.canAskAgain) {
      const go = await ask(info.title, `${info.why}\n\nGleich fragt dein Handy – tippe dann auf „Erlauben“.`, 'Weiter');
      if (!go) return false;
      const res = await info.ask();
      if (res.granted) return true;
      if (res.canAskAgain) return false;
    }

    // abgelehnt: in die Einstellungen
    const where = Platform.OS === 'ios' ? `Einstellungen → 2512 → ${info.setting}` : `Einstellungen → Apps → 2512 → Berechtigungen → ${info.setting}`;
    const open = await ask(`${info.setting} ist aus`, `${info.why}\n\nDu kannst es hier einschalten:\n${where}`, 'Einstellungen öffnen');
    if (open) openAppSettings();
    return false;
  } catch {
    return false;
  }
}
