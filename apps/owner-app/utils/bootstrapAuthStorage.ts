import { File, Paths } from 'expo-file-system';

const OWNER_AUTH_SESSION_FILE = 'supabase-owner-auth-session.json';
let memoryStore: Record<string, string> | null = null;

function getAuthFile(): File {
  return new File(Paths.document, OWNER_AUTH_SESSION_FILE);
}

function readAuthStore(): Record<string, string> {
  if (memoryStore) {
    return memoryStore;
  }
  try {
    const file = getAuthFile();
    if (!file.exists) {
      memoryStore = {};
      return memoryStore;
    }
    const raw = file.textSync();
    if (!raw || !raw.trim()) {
      memoryStore = {};
      return memoryStore;
    }
    const parsed = JSON.parse(raw);
    memoryStore =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, string>)
        : {};
    return memoryStore;
  } catch {
    memoryStore = {};
    return memoryStore;
  }
}

function writeAuthStore(next: Record<string, string>): void {
  memoryStore = next;
  try {
    const file = getAuthFile();
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.writeSync(JSON.stringify(next));
  } catch {
    // Graceful fallback to in-memory cache if filesystem write fails
  }
}

export const ownerAuthStorageAdapter = {
  getItem: (key: string): string | null => {
    const val = readAuthStore()[key];
    return typeof val === 'string' ? val : null;
  },
  setItem: (key: string, value: string): void => {
    writeAuthStore({ ...readAuthStore(), [key]: value });
  },
  removeItem: (key: string): void => {
    const next = { ...readAuthStore() };
    delete next[key];
    writeAuthStore(next);
  },
};

(globalThis as { __AGY_AUTH_STORAGE__?: typeof ownerAuthStorageAdapter }).__AGY_AUTH_STORAGE__ =
  ownerAuthStorageAdapter;
