import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { loadNotificationPrefs, registerPushToken, unregisterPushToken } from '@/lib/appNotifications';
import {
  PUSH_ASKED_KEY,
  readStoredPushToken,
  storePushToken,
} from '@/lib/pushTokenStore';

export { readStoredPushToken, teardownPushRegistration } from '@/lib/pushTokenStore';

function projectId(): string | undefined {
  const eas = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  return typeof eas === 'string' && eas ? eas : undefined;
}

/**
 * Request permission (if still undetermined), fetch the Expo push token, and
 * register it with XOS. Safe to call repeatedly — re-registers on token change.
 * No-ops on web (and during static render) so Metro SSR never loads native modules.
 */
export async function syncPushRegistration(authUserId: string | null): Promise<{
  registered: boolean;
  token: string | null;
  reason?: string;
}> {
  if (Platform.OS === 'web') return { registered: false, token: null, reason: 'web' };
  if (!authUserId) return { registered: false, token: null, reason: 'signed_out' };

  // Dynamic requires keep expo-notifications / expo-device off the web SSR graph.
  // Guard so a native-module failure never takes down sign-in.
  let Notifications: typeof import('expo-notifications');
  let Device: typeof import('expo-device');
  try {
    // Native modules stay off the web SSR graph.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Notifications = require('expo-notifications') as typeof import('expo-notifications');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Device = require('expo-device') as typeof import('expo-device');
  } catch {
    return { registered: false, token: null, reason: 'native_unavailable' };
  }

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    // Android 13+ only prompts after at least one channel exists; create before
    // requesting permission / fetching the Expo push token.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Xpress DJs',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#4b328e',
        sound: 'default',
      });
    }

    if (!Device.isDevice) return { registered: false, token: null, reason: 'simulator' };

    const prefs = await loadNotificationPrefs(authUserId);
    if (prefs.ok && !prefs.prefs.pushEnabled) {
      const existing = await readStoredPushToken();
      if (existing) {
        await unregisterPushToken(existing);
        await storePushToken(null);
      }
      return { registered: false, token: null, reason: 'prefs_off' };
    }

    // expo-notifications types import PermissionResponse from 'expo', which this
    // SDK build does not re-export cleanly — read the runtime fields via a narrow shape.
    type Perm = { granted?: boolean; canAskAgain?: boolean; ios?: { status?: number } };
    const current = (await Notifications.getPermissionsAsync()) as Perm;
    let granted =
      current.granted === true ||
      current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    if (!granted && current.canAskAgain !== false) {
      await AsyncStorage.setItem(PUSH_ASKED_KEY, '1').catch(() => {});
      const asked = (await Notifications.requestPermissionsAsync()) as Perm;
      granted =
        asked.granted === true ||
        asked.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    }
    if (!granted) {
      return { registered: false, token: null, reason: 'denied' };
    }

    const id = projectId();
    // projectId is required for Expo push tokens in release; omit only as fallback.
    const tokenResult = id
      ? await Notifications.getExpoPushTokenAsync({ projectId: id })
      : await Notifications.getExpoPushTokenAsync();
    const token = tokenResult.data;
    if (!token) return { registered: false, token: null, reason: 'no_token' };

    const previous = await readStoredPushToken();
    const result = await registerPushToken({
      expoPushToken: token,
      platform: Platform.OS,
      deviceName: Device.deviceName,
    });
    if (!result.ok) return { registered: false, token, reason: 'register_failed' };

    await storePushToken(token);
    if (previous && previous !== token) {
      await unregisterPushToken(previous);
    }
    return { registered: true, token };
  } catch {
    return { registered: false, token: null, reason: 'native_error' };
  }
}
