import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

export type LockSupport = 'biometric' | 'passcode' | 'none';

/** What the device can use to unlock the app */
export async function lockSupport(): Promise<LockSupport> {
  if (Platform.OS === 'web') return 'none';
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level >= LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK) return 'biometric';
    if (level === LocalAuthentication.SecurityLevel.SECRET) return 'passcode';
    return 'none';
  } catch {
    return 'none';
  }
}

/** Human label for the biometric method (Face ID, Touch ID, Fingerabdruck …) */
export async function biometricLabel(): Promise<string> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return Platform.OS === 'ios' ? 'Face ID' : 'Gesichtserkennung';
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return Platform.OS === 'ios' ? 'Touch ID' : 'Fingerabdruck';
  } catch {
    // ignore
  }
  return 'Gerätecode';
}

/** Ask for Face ID / fingerprint, falling back to the device passcode */
export async function unlockApp(reason = 'FitLife entsperren'): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Abbrechen',
      fallbackLabel: 'Code eingeben',
      disableDeviceFallback: false,
    });
    return r.success;
  } catch {
    return false;
  }
}

/** Whether the app should lock after being in the background for `awayMs` */
export function shouldRelock(awayMs: number, graceSec: number): boolean {
  return awayMs >= Math.max(0, graceSec) * 1000;
}
