import * as Updates from 'expo-updates';

import { flushSave } from './storage';

/** when the running version was published (undefined in development) */
export const updateDate = (): Date | undefined => (Updates.isEnabled ? Updates.createdAt ?? undefined : undefined);
export const updatesAvailable = !__DEV__ && Updates.isEnabled;

/** asks the server for a newer version and downloads it */
export async function checkNow(): Promise<'none' | 'ready' | 'error'> {
  if (!updatesAvailable) return 'none';
  try {
    const res = await Updates.checkForUpdateAsync();
    if (!res.isAvailable) return 'none';
    await Updates.fetchUpdateAsync();
    return 'ready';
  } catch {
    return 'error';
  }
}

export async function restartIntoUpdate() {
  flushSave();
  await Updates.reloadAsync();
}
