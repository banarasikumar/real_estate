import type { Conversation, ChatMessage } from '@repo/api';

const MAX_CACHED_THREADS = 50;
const MAX_CACHED_MESSAGE_THREADS = 25;

export interface CachedThreadPreview {
  last_message: string;
  last_message_at: string;
}

const threadCache = new Map<string, Conversation>();
const messagesCache = new Map<string, ChatMessage[]>();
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
  messages?: ChatMessage[] | null
): void {
  if (!id || !Array.isArray(messages)) return;
  const key = String(id);
  if (messagesCache.has(key)) {
    messagesCache.delete(key);
  }
  messagesCache.set(key, messages);

  if (messagesCache.size > MAX_CACHED_MESSAGE_THREADS) {
    const oldestKey = messagesCache.keys().next().value;
    if (oldestKey !== undefined) {
      messagesCache.delete(oldestKey);
      signedUrlsCache.delete(oldestKey);
    }
  }
}

export function getChatMessages(id?: string | null): ChatMessage[] | undefined {
  if (!id) return undefined;
  return messagesCache.get(String(id));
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
