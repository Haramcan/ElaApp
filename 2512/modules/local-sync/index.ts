import { requireOptionalNativeModule, type EventSubscription } from 'expo';

interface LocalSyncNative {
  getIpAddresses(): { name: string; address: string }[];
  start(rootPath: string, port: number, token: string): number;
  stop(): void;
  addListener(event: 'onReceived', cb: (e: { path: string }) => void): EventSubscription;
  addListener(event: 'onActivity', cb: (e: { method: string; path: string }) => void): EventSubscription;
}

/** null on web / iOS – the Wi-Fi sync only exists in the Android app */
export const LocalSync = requireOptionalNativeModule<LocalSyncNative>('LocalSync');
