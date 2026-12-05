import type { Conversation, ChatMessage } from '@repo/api';
import {
  getPersistedThreadMessages,
  savePersistedThreadMessages,
} from '../utils/localPersistence';

const MAX_CACHED_THREADS = 50;
const MAX_CACHED_MESSAGE_THREADS = 25;

export interface CachedThreadPreview {
  last_message: string;
  last_message_at: string;
}

const threadCache = new Map<string, Conversation>();
const messagesCache = new Map<string, ChatMessage[]>();
const hasMoreHistoryMap = new Map<string, boolean>();
const signedUrlsCache = new Map<string, Record<string, string>>();
const previewOverrides = new Map<string, CachedThreadPreview>();
const prefsListeners = new Set<() => void>();

/**
 * Primes Frame-1 conversation data so `app/chat/[id].tsx` renders immediately on push.
 */
export function primeChatThread(thread?: Conversation | null): void {
  if (!thread?.id) return;
  const key = String(thread.id);
  const override = previewOverrides.get(key);
  const merged =
    override &&
    (!thread.last_message ||
      thread.last_message === 'Inquiry initiated' ||
      new Date(override.last_message_at).getTime() >=
        (thread.last_message_at ? new Date(thread.last_message_at).getTime() : 0))
      ? {
          ...thread,
          last_message: override.last_message,
          last_message_at: override.last_message_at,
        }
      : thread;

  if (threadCache.has(key)) {
    threadCache.delete(key);
  }
  threadCache.set(key, merged);

  if (threadCache.size > MAX_CACHED_THREADS) {
    const oldestKey = threadCache.keys().next().value;
    if (oldestKey !== undefined) {
      threadCache.delete(oldestKey);
    }
  }
}

export function getChatThread(id?: string | null): Conversation | undefined {
  if (!id) return undefined;
  return threadCache.get(String(id));
}

/**
 * Stores fetched/sent/realtime messages per thread so re-opening or opening prefetched
 * chats renders real messages immediately on Frame 1 with zero loading skeleton flash.
 */
export function primeChatMessages(
  id?: string | null,
  messages?: ChatMessage[] | null,
  hasMore?: boolean
): void {
  if (!id || !Array.isArray(messages)) return;
  const key = String(id);
  if (messagesCache.has(key)) {
    messagesCache.delete(key);
  }
  messagesCache.set(key, messages);
  if (typeof hasMore === 'boolean') {
    hasMoreHistoryMap.set(key, hasMore);
  }
  savePersistedThreadMessages(key, messages);

  if (messagesCache.size > MAX_CACHED_MESSAGE_THREADS) {
    const oldestKey = messagesCache.keys().next().value;
    if (oldestKey !== undefined) {
      messagesCache.delete(oldestKey);
      hasMoreHistoryMap.delete(oldestKey);
      signedUrlsCache.delete(oldestKey);
    }
  }
}

export function getChatMessages(id?: string | null): ChatMessage[] | undefined {
  if (!id) return undefined;
  const key = String(id);
  const inMemory = messagesCache.get(key);
  if (inMemory) {
    return inMemory;
  }
  const fromDisk = getPersistedThreadMessages(key);
  if (fromDisk && fromDisk.length > 0) {
    messagesCache.set(key, fromDisk);
    return fromDisk;
  }
  return undefined;
}

export function setChatThreadHasMore(id?: string | null, hasMore?: boolean): void {
  if (!id || typeof hasMore !== 'boolean') return;
  hasMoreHistoryMap.set(String(id), hasMore);
}

export function getChatThreadHasMore(id?: string | null): boolean | undefined {
  if (!id) return undefined;
  return hasMoreHistoryMap.get(String(id));
}

/**
 * Merges a freshly fetched latest-N tail slice with any older in-memory messages already loaded
 * so refreshing the tail never discards scrolled-up history.
 */
export function mergeLatestThreadMessages(
  existing: ChatMessage[],
  incomingLatest: ChatMessage[]
): ChatMessage[] {
  if (!existing || existing.length === 0) return incomingLatest;
  if (!incomingLatest || incomingLatest.length === 0) return existing;

  const earliestIncomingMs = incomingLatest[0]?.created_at
    ? new Date(incomingLatest[0].created_at).getTime()
    : Number.POSITIVE_INFINITY;
  const incomingIds = new Set(incomingLatest.map((m) => m.id));
  const incomingTempIds = new Set(
    incomingLatest.map((m) => m.client_temp_id).filter((v): v is string => Boolean(v))
  );

  const olderKept = existing.filter((m) => {
    if (incomingIds.has(m.id)) return false;
    if (m.client_temp_id && incomingTempIds.has(m.client_temp_id)) return false;
    if (m.id.startsWith('temp_') || m.id.startsWith('temp-')) {
      return true;
    }
    const createdMs = m.created_at ? new Date(m.created_at).getTime() : 0;
    return Number.isFinite(createdMs) && createdMs < earliestIncomingMs;
  });

  const combined = [...olderKept, ...incomingLatest];
  return Array.from(new Map(combined.map((m) => [m.id, m])).values());
}

export function primeChatSignedUrls(
  id?: string | null,
  urls?: Record<string, string> | null
): void {
  if (!id || !urls || Object.keys(urls).length === 0) return;
  const key = String(id);
  const existing = signedUrlsCache.get(key) || {};
  signedUrlsCache.set(key, { ...existing, ...urls });
}

export function getChatSignedUrls(id?: string | null): Record<string, string> | undefined {
  if (!id) return undefined;
  return signedUrlsCache.get(String(id));
}

/**
 * Records the latest human-readable preview + timestamp for a thread across both
 * `threadCache` and `previewOverrides` so the Inbox card stays live immediately on return.
 */
export function updateCachedThreadPreview(
  id?: string | null,
  lastMessage?: string | null,
  lastMessageAt?: string | null
): void {
  if (!id) return;
  const key = String(id);
  const trimmed = (lastMessage || '').trim();
  const timestamp = lastMessageAt || new Date().toISOString();
  if (!trimmed) return;

  const existingOverride = previewOverrides.get(key);
  const nextMs = new Date(timestamp).getTime();
  const prevMs = existingOverride?.last_message_at
    ? new Date(existingOverride.last_message_at).getTime()
    : 0;

  if (!existingOverride || Number.isNaN(prevMs) || nextMs >= prevMs) {
    previewOverrides.set(key, {
      last_message: trimmed,
      last_message_at: timestamp,
    });
  }

  const cachedThread = threadCache.get(key);
  if (cachedThread) {
    const threadMs = cachedThread.last_message_at
      ? new Date(cachedThread.last_message_at).getTime()
      : 0;
    const threadMsg = (cachedThread.last_message || '').trim();
    if (
      !threadMsg ||
      threadMsg === 'Inquiry initiated' ||
      Number.isNaN(threadMs) ||
      nextMs >= threadMs
    ) {
      threadCache.set(key, {
        ...cachedThread,
        last_message: trimmed,
        last_message_at: timestamp,
      });
    }
  }
}

export function getCachedThreadPreview(
  id?: string | null
): CachedThreadPreview | undefined {
  if (!id) return undefined;
  return previewOverrides.get(String(id));
}

/**
 * Lightweight listener bus syncing chat mutations (theme, block, delete, previews, read counts) back to Inbox.
 */
export function subscribeChatPrefsChange(listener: () => void): () => void {
  prefsListeners.add(listener);
  return () => {
    prefsListeners.delete(listener);
  };
}

export function notifyChatPrefsChange(): void {
  prefsListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  });
}
