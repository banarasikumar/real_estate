import { createClient } from '@supabase/supabase-js';

export interface AuthStorageAdapter {
  getItem: (key: string) => string | null | Promise<string | null>;
  setItem: (key: string, value: string) => void | Promise<void>;
  removeItem: (key: string) => void | Promise<void>;
}

const memoryFallbackStore = new Map<string, string>();
let registeredStorage: AuthStorageAdapter | null = null;

/**
 * Allows native apps (Expo Go / React Native) to register persistent auth storage
 * if loaded dynamically after module initialization.
 */
export function registerAuthStorage(adapter: AuthStorageAdapter): void {
  registeredStorage = adapter;
}

export function hasPersistentAuthStorage(): boolean {
  if (registeredStorage) {
    return true;
  }
  const globalStorage = (globalThis as { __AGY_AUTH_STORAGE__?: AuthStorageAdapter })
    ?.__AGY_AUTH_STORAGE__;
  if (globalStorage) {
    return true;
  }
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function getActiveStorage(): AuthStorageAdapter {
  if (registeredStorage) {
    return registeredStorage;
  }

  const globalStorage = (globalThis as { __AGY_AUTH_STORAGE__?: AuthStorageAdapter })
    ?.__AGY_AUTH_STORAGE__;
  if (globalStorage) {
    return globalStorage;
  }

  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }

  return {
    getItem: (key) => memoryFallbackStore.get(key) ?? null,
    setItem: (key, value) => {
      memoryFallbackStore.set(key, value);
    },
    removeItem: (key) => {
      memoryFallbackStore.delete(key);
    },
  };
}

export const authStorage: AuthStorageAdapter = {
  getItem: (key) => getActiveStorage().getItem(key),
  setItem: (key, value) => getActiveStorage().setItem(key, value),
  removeItem: (key) => getActiveStorage().removeItem(key),
};

const delegatingAuthStorage: AuthStorageAdapter = authStorage;

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://dummy.supabase.co';
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'dummy-key';

const isBrowserEnv =
  typeof window !== 'undefined' && typeof (window as { document?: unknown }).document !== 'undefined';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: delegatingAuthStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: isBrowserEnv,
  },
});
