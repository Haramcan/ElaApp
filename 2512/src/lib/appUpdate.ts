/** over-the-air updates exist only in the installed app */
export const updateDate = (): Date | undefined => undefined;
export const updatesAvailable = false;
export async function checkNow(): Promise<'none' | 'ready' | 'error'> {
  return 'none';
}
export async function restartIntoUpdate() {}
