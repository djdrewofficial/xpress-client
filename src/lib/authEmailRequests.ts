import AsyncStorage from '@react-native-async-storage/async-storage';

/* When this device last asked for a sign-up confirmation or password-reset
   email. An emailed token-hash link that arrives without one asks first. */
const KEY = 'xpress.authEmailRequestedAt';

export async function noteAuthEmailRequested(now = Date.now()): Promise<void> {
  await AsyncStorage.setItem(KEY, String(now)).catch(() => {});
}

export async function lastAuthEmailRequest(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) ? value : null;
}

export async function clearAuthEmailRequest(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}
