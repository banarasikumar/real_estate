import {
  getThreadSnapshot,
  hydrateInboxFromCache,
  hydrateThreadFromCache,
  primeChatThread as storePrimeChatThread,
  registerChatPersistenceBridge,
  setThreadMessages,
  setThreadSignedUrls,
  updateThreadPreviewInStore,
  type ChatMessage,
  type Conversation,
} from '@repo/api';
import {
  getPersistedInboxSnapshot,
  getPersistedThreadMessagesSync,
  readPersistedThreadMessagesAsync,
  savePersistedInboxSnapshot,
  savePersistedThreadMessages,
} from '../utils/localPersistence';

const prefsListeners = new Set<() => void>();
let bridgeRegistered = false;

export function ensureUserChatPersistenceBridge(): void {
  if (bridgeRegistered) return;
  bridgeRegistered = true;
  registerChatPersistenceBridge({
    onInboxChanged: (userId, conversations, unreadCounts) => {
      savePersistedInboxSnapshot(userId, conversations, unreadCounts);
    },
    onThreadChanged: (threadId, messages, hasMore) => {
      savePersistedThreadMessages(threadId, messages, hasMore);
    },
  });
}

/**
 * Hydrates cached inbox conversations synchronously and top thread tails asynchronously
 * from local split files into `@repo/api` RAM store.
 */
export function hydrateUserChatFromDisk(userId?: string | null): boolean {
  if (!userId) return false;
  ensureUserChatPersistenceBridge();

  const inbox = getPersistedInboxSnapshot(userId);
  if (!inbox || inbox.conversations.length === 0) {
    return false;
  }

  hydrateInboxFromCache(userId, inbox.conversations, inbox.unreadCounts);

  const topIds = inbox.conversations.slice(0, 15).map((c) => c.id);
  void Promise.all(
    topIds.map(async (tid) => {
      const snap = getThreadSnapshot(tid);
      if (snap.hydrated && snap.messages.length > 0) return;
      const disk = await readPersistedThreadMessagesAsync(tid);
      if (disk) {
        hydrateThreadFromCache(tid, disk.messages, disk.hasMore);
      }
    })
  );

  return true;
}

/**
 * Synchronously hydrates one specific thread from disk on `onPressIn` if RAM missed it.
 */
export function ensureThreadHydratedFromDiskSync(threadId?: string | null): void {
  if (!threadId) return;
  ensureUserChatPersistenceBridge();
  const snap = getThreadSnapshot(threadId);
  if (snap.hydrated) return;
  const disk = getPersistedThreadMessagesSync(threadId);
  if (disk) {
    hydrateThreadFromCache(threadId, disk.messages, disk.hasMore);
  }
}

const inflightAsyncHydrations = new Set<string>();

/**
 * Non-blocking disk hydration fallback used on conversation tap so the open slide
 * animation never stalls on synchronous JSON parsing if a thread missed the top-15 preload.
 */
export function ensureThreadHydratedFromDiskAsync(threadId?: string | null): void {
  if (!threadId) return;
  ensureUserChatPersistenceBridge();
  const snap = getThreadSnapshot(threadId);
  if (snap.hydrated || inflightAsyncHydrations.has(threadId)) return;
  inflightAsyncHydrations.add(threadId);
  void readPersistedThreadMessagesAsync(threadId)
    .then((disk) => {
      if (disk) {
        hydrateThreadFromCache(threadId, disk.messages, disk.hasMore);
      }
    })
    .catch(() => undefined)
    .finally(() => {
      inflightAsyncHydrations.delete(threadId);
    });
}

export function primeChatThread(thread?: Conversation | null): void {
  storePrimeChatThread(thread);
}

export function getChatThread(id?: string | null): Conversation | undefined {
  return getThreadSnapshot(id).thread ?? undefined;
}

export function primeChatMessages(
  id?: string | null,
  messages?: ChatMessage[] | null,
  hasMore?: boolean
): void {
  if (!id || !Array.isArray(messages)) return;
  setThreadMessages(id, messages, hasMore, true);
}

export function getChatMessages(id?: string | null): ChatMessage[] | undefined {
  if (!id) return undefined;
  ensureThreadHydratedFromDiskSync(id);
  const snap = getThreadSnapshot(id);
  return snap.hydrated ? snap.messages : undefined;
}

export function primeChatSignedUrls(
  id?: string | null,
  urls?: Record<string, string> | null
): void {
  if (!id || !urls) return;
  setThreadSignedUrls(id, urls);
}

export function getChatSignedUrls(id?: string | null): Record<string, string> | undefined {
  if (!id) return undefined;
  return getThreadSnapshot(id).signedUrls;
}

export function updateCachedThreadPreview(
  id?: string | null,
  lastMessage?: string | null,
  lastMessageAt?: string | null
): void {
  if (!id || !lastMessage) return;
  updateThreadPreviewInStore(id, lastMessage, lastMessageAt ?? undefined);
}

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
