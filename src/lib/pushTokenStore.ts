import AsyncStorage from '@react-native-async-storage/async-storage';

import { deletePushToken, unregisterAllPushTokensForUser } from '@/lib/appNotifications';

const TOKEN_KEY = 'xpress.appPushToken';
export const PUSH_ASKED_KEY = 'xpress.pushPermissionAsked';

export async function readStoredPushToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function storePushToken(token: string | null): Promise<void> {
  try {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Sign-out / account deletion: drop only THIS device's token row so other
 * phones keep receiving push. Prefs-off uses deactivateAllPushForUser instead.
 */
export async function teardownPushRegistration(_authUserId: string | null): Promise<void> {
  const token = await readStoredPushToken();
  if (token) await deletePushToken(token);
  await storePushToken(null);
}

/** Notification prefs off: stop push on every device for this login. */
export async function deactivateAllPushForUser(authUserId: string | null): Promise<void> {
  await unregisterAllPushTokensForUser(authUserId);
  await storePushToken(null);
}

export async function hasAskedPushPermission(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PUSH_ASKED_KEY)) === '1';
  } catch {
    return false;
  }
}
