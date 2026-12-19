import { expoAuthStorageAdapter, hydrateAuthSessionStoreAsync } from './localPersistence';

// Must run synchronously BEFORE `@repo/api` evaluates `createClient()`
// so Supabase hydrates the persisted session immediately on app / Expo Go startup.
(globalThis as { __AGY_AUTH_STORAGE__?: typeof expoAuthStorageAdapter }).__AGY_AUTH_STORAGE__ =
  expoAuthStorageAdapter;

// Non-blocking fallback hydration in case sync FileSystem reads are unavailable.
void hydrateAuthSessionStoreAsync();
