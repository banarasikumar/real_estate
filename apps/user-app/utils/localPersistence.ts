import { File, Paths } from 'expo-file-system';
import type { ChatThemeId } from '../components/chat/ChatWallpaper';

const AUTH_SESSION_FILE = 'supabase-auth-session.json';
const CHAT_PREFS_FILE = 'concierge-chat-prefs.json';

const memoryCache = new Map<string, Record<string, unknown>>();

function readJsonStore(fileName: string): Record<string, unknown> {
  const cached = memoryCache.get(fileName);
  if (cached) {
    return cached;
  }

  try {
    const file = new File(Paths.document, fileName);
    if (!file.exists) {
      const empty: Record<string, unknown> = {};
      memoryCache.set(fileName, empty);
      return empty;
    }
    const raw = file.textSync();
    if (!raw || !raw.trim()) {
      const empty: Record<string, unknown> = {};
      memoryCache.set(fileName, empty);
      return empty;
    }
    const parsed = JSON.parse(raw);
    const normalized =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    memoryCache.set(fileName, normalized);
    return normalized;
  } catch {
    const empty: Record<string, unknown> = {};
    memoryCache.set(fileName, empty);
    return empty;
  }
}

function writeJsonStore(fileName: string, data: Record<string, unknown>): void {
  memoryCache.set(fileName, data);
  try {
    const file = new File(Paths.document, fileName);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.writeSync(JSON.stringify(data));
  } catch {
    // Graceful fallback to in-memory cache if filesystem write fails
  }
}

/**
 * Synchronous, Expo Go–compatible persistent storage adapter for Supabase Auth sessions.
 */
export const expoAuthStorageAdapter = {
  getItem: (key: string): string | null => {
    const store = readJsonStore(AUTH_SESSION_FILE);
    const val = store[key];
    return typeof val === 'string' ? val : null;
  },
  setItem: (key: string, value: string): void => {
    const store = { ...readJsonStore(AUTH_SESSION_FILE), [key]: value };
    writeJsonStore(AUTH_SESSION_FILE, store);
  },
  removeItem: (key: string): void => {
    const next = { ...readJsonStore(AUTH_SESSION_FILE) };
    delete next[key];
    writeJsonStore(AUTH_SESSION_FILE, next);
  },
};

export interface ChatReportRecord {
  conversationId: string;
  reportedUserId?: string;
  reason: string;
  note?: string;
  createdAt: string;
}

interface ConciergeChatPrefs {
  themeId?: ChatThemeId;
  hiddenThreadIds?: string[];
  blockedUserIds?: string[];
  reports?: ChatReportRecord[];
}

function readChatPrefs(): ConciergeChatPrefs {
  return readJsonStore(CHAT_PREFS_FILE) as ConciergeChatPrefs;
}

function writeChatPrefs(next: ConciergeChatPrefs): void {
  writeJsonStore(CHAT_PREFS_FILE, next as Record<string, unknown>);
}

const VALID_THEMES: readonly ChatThemeId[] = ['atelier', 'obsidian', 'terracotta', 'sage'];

export function getChatThemePreference(): ChatThemeId {
  const saved = readChatPrefs().themeId;
  if (saved && VALID_THEMES.includes(saved)) {
    return saved;
  }
  return 'atelier';
}

export function setChatThemePreference(themeId: ChatThemeId): void {
  const prefs = readChatPrefs();
  writeChatPrefs({ ...prefs, themeId });
}

export function getHiddenThreadIds(): string[] {
  const list = readChatPrefs().hiddenThreadIds;
  return Array.isArray(list) ? list : [];
}

export function hideThreadId(id: string): void {
  if (!id) return;
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.hiddenThreadIds) ? prefs.hiddenThreadIds : [];
  if (current.includes(id)) return;
  writeChatPrefs({ ...prefs, hiddenThreadIds: [...current, id] });
}

export function unhideThreadId(id: string): void {
  if (!id) return;
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.hiddenThreadIds) ? prefs.hiddenThreadIds : [];
  writeChatPrefs({ ...prefs, hiddenThreadIds: current.filter((item) => item !== id) });
}

export function getBlockedUserIds(): string[] {
  const list = readChatPrefs().blockedUserIds;
  return Array.isArray(list) ? list : [];
}

export function blockUserId(id: string): void {
  if (!id) return;
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.blockedUserIds) ? prefs.blockedUserIds : [];
  if (current.includes(id)) return;
  writeChatPrefs({ ...prefs, blockedUserIds: [...current, id] });
}

export function unblockUserId(id: string): void {
  if (!id) return;
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.blockedUserIds) ? prefs.blockedUserIds : [];
  writeChatPrefs({ ...prefs, blockedUserIds: current.filter((item) => item !== id) });
}

export function recordChatReport(report: ChatReportRecord): void {
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.reports) ? prefs.reports : [];
  writeChatPrefs({
    ...prefs,
    reports: [report, ...current].slice(0, 50),
  });
}
