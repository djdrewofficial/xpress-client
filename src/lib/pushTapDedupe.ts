import AsyncStorage from '@react-native-async-storage/async-storage';

/* A cold-start tap must open once. Expo keeps getLastNotificationResponse until
   cleared, so a later sign-in would replay it without this. Memory covers the
   same session; AsyncStorage covers a process kill before clear finishes. */

const KEY = 'xpress.handledPushTapIds';
const memory = new Set<string>();
let loaded: Promise<void> | null = null;

async function ensureLoaded(): Promise<void> {
  if (!loaded) {
    loaded = (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return;
        for (const id of parsed) {
          if (typeof id === 'string' && id) memory.add(id);
        }
      } catch {
        /* ignore */
      }
    })();
  }
  await loaded;
}

export async function pushTapAlreadyHandled(id: string | null | undefined): Promise<boolean> {
  const key = (id ?? '').trim();
  if (!key) return false;
  await ensureLoaded();
  return memory.has(key);
}

export async function markPushTapHandled(id: string | null | undefined): Promise<void> {
  const key = (id ?? '').trim();
  if (!key) return;
  await ensureLoaded();
  if (memory.has(key)) return;
  memory.add(key);
  // Cap the persisted set so a long-lived install does not grow forever.
  const list = [...memory].slice(-40);
  memory.clear();
  for (const entry of list) memory.add(entry);
  await AsyncStorage.setItem(KEY, JSON.stringify(list)).catch(() => {});
}

/** Test helper: drop memory + storage between cases. */
export async function resetPushTapDedupeForTests(): Promise<void> {
  memory.clear();
  loaded = null;
  await AsyncStorage.removeItem(KEY).catch(() => {});
}
