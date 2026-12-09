import assert from 'node:assert/strict';
import test from 'node:test';

import { createEncryptedStorage, ENC_PREFIX } from './encryptedStorage.ts';

function memoryStores() {
  const bytes = new Map<string, string>();
  const keys = new Map<string, string>();
  let seed = 1;
  return {
    storage: {
      async getItem(key: string) {
        return bytes.has(key) ? bytes.get(key)! : null;
      },
      async setItem(key: string, value: string) {
        bytes.set(key, value);
      },
      async removeItem(key: string) {
        bytes.delete(key);
      },
      dump: () => bytes,
    },
    secure: {
      async getItemAsync(key: string) {
        return keys.has(key) ? keys.get(key)! : null;
      },
      async setItemAsync(key: string, value: string) {
        keys.set(key, value);
      },
      async deleteItemAsync(key: string) {
        keys.delete(key);
      },
      dump: () => keys,
    },
    randomBytes(size: number) {
      const out = new Uint8Array(size);
      for (let i = 0; i < size; i += 1) out[i] = (seed++ * 17) & 0xff;
      return out;
    },
  };
}

test('writes ciphertext, not the plaintext session', async () => {
  const mem = memoryStores();
  const store = createEncryptedStorage({
    storage: mem.storage,
    secure: mem.secure,
    randomBytes: mem.randomBytes,
  });
  const session = JSON.stringify({ access_token: 'secret-token', user: { id: 'u1' } });
  await store.setItem('sb-auth', session);
  const raw = mem.storage.dump().get('sb-auth')!;
  assert.ok(raw.startsWith(ENC_PREFIX));
  assert.ok(!raw.includes('secret-token'));
  assert.equal(await store.getItem('sb-auth'), session);
  assert.ok(mem.secure.dump().get('xpress.session.aes'));
});

test('migrates a legacy plaintext value on read', async () => {
  const mem = memoryStores();
  await mem.storage.setItem('sb-auth', '{"access_token":"legacy"}');
  const store = createEncryptedStorage({
    storage: mem.storage,
    secure: mem.secure,
    randomBytes: mem.randomBytes,
  });
  assert.equal(await store.getItem('sb-auth'), '{"access_token":"legacy"}');
  const raw = mem.storage.dump().get('sb-auth')!;
  assert.ok(raw.startsWith(ENC_PREFIX));
  assert.ok(!raw.includes('legacy'));
});

test('removeItem clears the ciphertext', async () => {
  const mem = memoryStores();
  const store = createEncryptedStorage({
    storage: mem.storage,
    secure: mem.secure,
    randomBytes: mem.randomBytes,
  });
  await store.setItem('sb-auth', 'value');
  await store.removeItem('sb-auth');
  assert.equal(await store.getItem('sb-auth'), null);
});
