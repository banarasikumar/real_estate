import { File, Paths } from 'expo-file-system';
import type { ChatMessage, Conversation } from '@repo/api';
import type { ChatThemeId } from '../components/chat/chatThemes';

const AUTH_SESSION_FILE = 'supabase-auth-session.json';
const CHAT_PREFS_FILE = 'concierge-chat-prefs.json';
const CHAT_CACHE_FILE = 'concierge-chat-cache.json';
const MAX_PERSISTED_CONVERSATIONS = 30;
const MAX_PERSISTED_THREADS = 25;
const MAX_PERSISTED_MESSAGES_PER_THREAD = 25;

const memoryCache = new Map<string, Record<string, unknown>>();
const flushTimers = new Map<string, ReturnType<typeof setTimeout>>();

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

function scheduleWriteJsonStore(
  fileName: string,
  data: Record<string, unknown>,
  delayMs = 80
): void {
  memoryCache.set(fileName, data);
  const existing = flushTimers.get(fileName);
  if (existing) {
    clearTimeout(existing);
  }
  const timer = setTimeout(() => {
    flushTimers.delete(fileName);
    const latest = memoryCache.get(fileName) || data;
    try {
      const file = new File(Paths.document, fileName);
      if (!file.exists) {
        file.create({ intermediates: true, overwrite: true });
      }
      file.writeSync(JSON.stringify(latest));
    } catch {
      // Graceful fallback to in-memory cache if filesystem write fails
    }
  }, delayMs);
  flushTimers.set(fileName, timer);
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

interface PersistedChatCacheStore {
  conversationsByUser?: Record<string, Conversation[]>;
  messagesByThread?: Record<string, ChatMessage[]>;
  threadOrder?: string[];
  [key: string]: unknown;
}

function readChatCacheStore(): PersistedChatCacheStore {
  return readJsonStore(CHAT_CACHE_FILE) as PersistedChatCacheStore;
}

export function getPersistedConversations(userId?: string | null): Conversation[] {
  if (!userId) return [];
  const store = readChatCacheStore();
  const list = store.conversationsByUser?.[userId];
  return Array.isArray(list) ? list : [];
}

export function savePersistedConversations(
  userId?: string | null,
  conversations?: Conversation[] | null
): void {
  if (!userId || !Array.isArray(conversations)) return;
  const store = readChatCacheStore();
  const trimmed = conversations.slice(0, MAX_PERSISTED_CONVERSATIONS);
  scheduleWriteJsonStore(CHAT_CACHE_FILE, {
    ...store,
    conversationsByUser: {
      ...(store.conversationsByUser || {}),
      [userId]: trimmed,
    },
  });
}

export function getPersistedThreadMessages(threadId?: string | null): ChatMessage[] | undefined {
  if (!threadId) return undefined;
  const key = String(threadId);
  const store = readChatCacheStore();
  const list = store.messagesByThread?.[key];
  return Array.isArray(list) && list.length > 0 ? list : undefined;
}

export function savePersistedThreadMessages(
  threadId?: string | null,
  messages?: ChatMessage[] | null
): void {
  if (!threadId || !Array.isArray(messages)) return;
  const key = String(threadId);
  const store = readChatCacheStore();
  const nextByThread: Record<string, ChatMessage[]> = {
    ...(store.messagesByThread || {}),
    [key]: messages
      .filter((m) => !m.id.startsWith('temp_') && !m.id.startsWith('temp-'))
      .slice(-MAX_PERSISTED_MESSAGES_PER_THREAD),
  };

  const order = (Array.isArray(store.threadOrder) ? store.threadOrder : []).filter(
    (id) => id !== key
  );
  order.push(key);
  while (order.length > MAX_PERSISTED_THREADS) {
    const oldest = order.shift();
    if (oldest) {
      delete nextByThread[oldest];
    }
  }

  scheduleWriteJsonStore(CHAT_CACHE_FILE, {
    ...store,
    messagesByThread: nextByThread,
    threadOrder: order,
  });
}
