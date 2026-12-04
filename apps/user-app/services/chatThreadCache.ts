import type { Conversation } from '@repo/api';

const MAX_CACHED_THREADS = 50;
const threadCache = new Map<string, Conversation>();
const prefsListeners = new Set<() => void>();

/**
 * Primes Frame-1 conversation data so `app/chat/[id].tsx` renders immediately on push.
 */
export function primeChatThread(thread?: Conversation | null): void {
  if (!thread?.id) return;
  const key = String(thread.id);
  if (threadCache.has(key)) {
    threadCache.delete(key);
  }
  threadCache.set(key, thread);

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
 * Lightweight listener bus syncing chat mutations (theme, block, delete, read counts) back to Inbox.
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
