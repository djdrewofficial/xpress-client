import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { createEncryptedStorage, type ByteStore } from '@/lib/encryptedStorage';

const SECURE_OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

/**
 * Supabase auth storage: AES-encrypted values in AsyncStorage, key in SecureStore.
 * On web (and during static render) falls back to AsyncStorage only — SecureStore
 * is native, and the browser already isolates site storage per origin.
 */
export function createSessionStorage(): ByteStore {
  if (Platform.OS === 'web') return AsyncStorage;

  return createEncryptedStorage({
    storage: AsyncStorage,
    secure: {
      getItemAsync: (key) => SecureStore.getItemAsync(key, SECURE_OPTS),
      setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, SECURE_OPTS),
      deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, SECURE_OPTS),
    },
    randomBytes: (size) => Crypto.getRandomBytes(size),
  });
}
