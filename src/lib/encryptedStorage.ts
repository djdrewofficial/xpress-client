import aesjs from 'aes-js';

const PREFIX = 'enc1:';

export type ByteStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export type KeyStore = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

export type EncryptedStorageOptions = {
  storage: ByteStore;
  secure: KeyStore;
  /** 32 random bytes for a new AES-256 key. */
  randomBytes: (size: number) => Uint8Array;
  keyId?: string;
};

function toHex(bytes: Uint8Array): string {
  return aesjs.utils.hex.fromBytes(bytes);
}

function fromHex(hex: string): Uint8Array {
  return aesjs.utils.hex.toBytes(hex);
}

/**
 * AES-256-CTR session store: the key lives in SecureStore (small), ciphertext
 * in AsyncStorage (large). Values written before encryption are migrated on
 * the next read. SecureStore's ~2KB limit cannot hold a Supabase session.
 */
export function createEncryptedStorage(opts: EncryptedStorageOptions): ByteStore {
  const keyName = opts.keyId ?? 'xpress.session.aes';
  let keyPromise: Promise<Uint8Array> | null = null;

  async function aesKey(): Promise<Uint8Array> {
    if (!keyPromise) {
      keyPromise = (async () => {
        const existing = await opts.secure.getItemAsync(keyName);
        if (existing && /^[0-9a-f]{64}$/i.test(existing)) return fromHex(existing);
        const bytes = opts.randomBytes(32);
        await opts.secure.setItemAsync(keyName, toHex(bytes));
        return bytes;
      })();
    }
    return keyPromise;
  }

  async function encrypt(plain: string): Promise<string> {
    const key = await aesKey();
    const iv = opts.randomBytes(16);
    const aes = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(iv));
    const encrypted = aes.encrypt(aesjs.utils.utf8.toBytes(plain));
    return `${PREFIX}${toHex(iv)}:${toHex(encrypted)}`;
  }

  async function decrypt(payload: string): Promise<string | null> {
    if (!payload.startsWith(PREFIX)) return null;
    const body = payload.slice(PREFIX.length);
    const colon = body.indexOf(':');
    if (colon < 0) return null;
    const ivHex = body.slice(0, colon);
    const dataHex = body.slice(colon + 1);
    if (!/^[0-9a-f]+$/i.test(ivHex) || !/^[0-9a-f]+$/i.test(dataHex)) return null;
    try {
      const key = await aesKey();
      const aes = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(fromHex(ivHex)));
      const plain = aes.decrypt(fromHex(dataHex));
      return aesjs.utils.utf8.fromBytes(plain);
    } catch {
      return null;
    }
  }

  return {
    async getItem(key) {
      const raw = await opts.storage.getItem(key);
      if (raw == null) return null;
      if (raw.startsWith(PREFIX)) {
        const plain = await decrypt(raw);
        return plain;
      }
      // Legacy plaintext session — rewrite encrypted so the next launch is protected.
      try {
        const sealed = await encrypt(raw);
        await opts.storage.setItem(key, sealed);
      } catch {
        /* keep serving plaintext if rewrite fails */
      }
      return raw;
    },
    async setItem(key, value) {
      const sealed = await encrypt(value);
      await opts.storage.setItem(key, sealed);
    },
    async removeItem(key) {
      await opts.storage.removeItem(key);
    },
  };
}

export const ENC_PREFIX = PREFIX;
