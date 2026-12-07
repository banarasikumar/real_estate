import { supabase } from './client';
import type { ChatMessage, Conversation } from './database.types';
import {
  formatMessagePreview,
  getConversationById,
  getMessageAttachments,
  type ConversationMessagesPage,
  type InboxBootstrapResult,
} from './chat';

const MAX_RAM_THREADS = 60;

export interface InboxSnapshot {
  conversations: Conversation[];
  unreadCounts: Record<string, number>;
  bootstrapped: boolean;
}

export interface ThreadSnapshot {
  thread: Conversation | null;
  messages: ChatMessage[];
  hasMore: boolean;
  signedUrls: Record<string, string>;
  hydrated: boolean;
}

export interface ChatPersistenceBridge {
  onInboxChanged?: (
    userId: string,
    conversations: Conversation[],
    unreadCounts: Record<string, number>
  ) => void;
  onThreadChanged?: (threadId: string, messages: ChatMessage[], hasMore: boolean) => void;
}

const EMPTY_INBOX_SNAPSHOT: InboxSnapshot = Object.freeze({
  conversations: [],
  unreadCounts: {},
  bootstrapped: false,
});

const EMPTY_THREAD_SNAPSHOT: ThreadSnapshot = Object.freeze({
  thread: null,
  messages: [],
  hasMore: false,
  signedUrls: {},
  hydrated: false,
});

const activeUserIdsByConv = new Map<string, Set<string>>();
const conversationsByUser = new Map<string, Conversation[]>();
const unreadCountsByUser = new Map<string, Record<string, number>>();
const inboxBootstrappedByUser = new Map<string, boolean>();
const inboxSnapshots = new Map<string, InboxSnapshot>();

const threadsById = new Map<string, Conversation>();
const messagesByThread = new Map<string, ChatMessage[]>();
const hasMoreByThread = new Map<string, boolean>();
const signedUrlsByThread = new Map<string, Record<string, string>>();
const threadHydrated = new Map<string, boolean>();
const threadSnapshots = new Map<string, ThreadSnapshot>();
const previewOverrides = new Map<string, { last_message: string; last_message_at: string }>();

const inboxListeners = new Map<string, Set<() => void>>();
const threadListeners = new Map<string, Set<() => void>>();
const persistenceBridges = new Set<ChatPersistenceBridge>();

let activeOpenThreadId: string | null = null;

interface RealtimeRegistration {
  refCount: number;
  unsubscribe: () => void;
}
const realtimeByUser = new Map<string, RealtimeRegistration>();

function emitInbox(userId: string): void {
  inboxSnapshots.delete(userId);
  const listeners = inboxListeners.get(userId);
  if (!listeners) return;
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

function emitThread(threadId: string): void {
  threadSnapshots.delete(threadId);
  const listeners = threadListeners.get(threadId);
  if (!listeners) return;
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

function notifyPersistInbox(userId: string): void {
  const convs = conversationsByUser.get(userId) || [];
  const counts = unreadCountsByUser.get(userId) || {};
  persistenceBridges.forEach((bridge) => {
    try {
      bridge.onInboxChanged?.(userId, convs, counts);
    } catch {
      // ignore persistence bridge errors
    }
  });
}

function notifyPersistThread(threadId: string): void {
  const msgs = messagesByThread.get(threadId) || [];
  const hasMore = hasMoreByThread.get(threadId) ?? false;
  persistenceBridges.forEach((bridge) => {
    try {
      bridge.onThreadChanged?.(threadId, msgs, hasMore);
    } catch {
      // ignore persistence bridge errors
    }
  });
}

function sortConversationsDesc(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => {
    const ta = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
    const tb = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
    return tb - ta;
  });
}

function mergeConversationPreview(conv: Conversation): Conversation {
  const override = previewOverrides.get(conv.id);
  if (!override) return conv;
  const currMsg = (conv.last_message || '').trim();
  const currMs = conv.last_message_at ? new Date(conv.last_message_at).getTime() : 0;
  const nextMs = override.last_message_at ? new Date(override.last_message_at).getTime() : 0;
  if (
    !currMsg ||
    currMsg === 'Inquiry initiated' ||
    (Number.isFinite(nextMs) && nextMs >= currMs)
  ) {
    return {
      ...conv,
      last_message: override.last_message,
      last_message_at: override.last_message_at,
    };
  }
  return conv;
}

function touchThreadLru(threadId: string, messages: ChatMessage[]): void {
  if (messagesByThread.has(threadId)) {
    messagesByThread.delete(threadId);
  }
  messagesByThread.set(threadId, messages);

  while (messagesByThread.size > MAX_RAM_THREADS) {
    const oldestKey = messagesByThread.keys().next().value;
    if (!oldestKey) break;
    if (oldestKey === activeOpenThreadId) {
      if (messagesByThread.size <= 1) break;
      const keep = messagesByThread.get(oldestKey);
      messagesByThread.delete(oldestKey);
      if (keep) messagesByThread.set(oldestKey, keep);
      continue;
    }
    messagesByThread.delete(oldestKey);
    hasMoreByThread.delete(oldestKey);
    signedUrlsByThread.delete(oldestKey);
    threadHydrated.delete(oldestKey);
    threadSnapshots.delete(oldestKey);
  }
}

export function mergeTailWithExistingMessages(
  existing: ChatMessage[],
  incomingTail: ChatMessage[]
): ChatMessage[] {
  if (!existing || existing.length === 0) return incomingTail;
  if (!incomingTail || incomingTail.length === 0) return existing;

  const earliestIncomingMs = incomingTail[0]?.created_at
    ? new Date(incomingTail[0].created_at).getTime()
    : Number.POSITIVE_INFINITY;
  const incomingIds = new Set(incomingTail.map((m) => m.id));
  const incomingTempIds = new Set(
    incomingTail.map((m) => m.client_temp_id).filter((v): v is string => Boolean(v))
  );

  const kept = existing.filter((m) => {
    if (incomingIds.has(m.id)) return false;
    if (m.client_temp_id && incomingTempIds.has(m.client_temp_id)) return false;
    if (m.id.startsWith('temp_') || m.id.startsWith('temp-')) return true;
    const ms = m.created_at ? new Date(m.created_at).getTime() : 0;
    return Number.isFinite(ms) && ms < earliestIncomingMs;
  });

  const combined = [...kept, ...incomingTail];
  const deduped = Array.from(new Map(combined.map((m) => [m.id, m])).values());
  deduped.sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
    return ta - tb;
  });
  return deduped;
}

function messageListsEqualTail(a: ChatMessage[], b: ChatMessage[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  if (a.length === 0) return true;
  const lastA = a[a.length - 1];
  const lastB = b[b.length - 1];
  return (
    a[0]?.id === b[0]?.id &&
    lastA?.id === lastB?.id &&
    lastA?.is_read === lastB?.is_read &&
    lastA?.delivered_at === lastB?.delivered_at &&
    lastA?.status === lastB?.status
  );
}

export function registerChatPersistenceBridge(bridge: ChatPersistenceBridge): () => void {
  persistenceBridges.add(bridge);
  return () => {
    persistenceBridges.delete(bridge);
  };
}

export function setActiveOpenThreadId(threadId: string | null): void {
  activeOpenThreadId = threadId ? String(threadId) : null;
}

export function getInboxSnapshot(userId?: string | null): InboxSnapshot {
  if (!userId) return EMPTY_INBOX_SNAPSHOT;
  const existing = inboxSnapshots.get(userId);
  if (existing) return existing;

  const snap: InboxSnapshot = {
    conversations: conversationsByUser.get(userId) || [],
    unreadCounts: unreadCountsByUser.get(userId) || {},
    bootstrapped: inboxBootstrappedByUser.get(userId) ?? false,
  };
  inboxSnapshots.set(userId, snap);
  return snap;
}

export function getThreadSnapshot(threadId?: string | null): ThreadSnapshot {
  if (!threadId) return EMPTY_THREAD_SNAPSHOT;
  const key = String(threadId);
  const existing = threadSnapshots.get(key);
  if (existing) return existing;

  const snap: ThreadSnapshot = {
    thread: threadsById.get(key) || null,
    messages: messagesByThread.get(key) || [],
    hasMore: hasMoreByThread.get(key) ?? false,
    signedUrls: signedUrlsByThread.get(key) || {},
    hydrated: threadHydrated.get(key) ?? false,
  };
  threadSnapshots.set(key, snap);
  return snap;
}

export function subscribeInbox(userId: string, listener: () => void): () => void {
  let set = inboxListeners.get(userId);
  if (!set) {
    set = new Set();
    inboxListeners.set(userId, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      inboxListeners.delete(userId);
    }
  };
}

export function subscribeThread(threadId: string, listener: () => void): () => void {
  const key = String(threadId);
  let set = threadListeners.get(key);
  if (!set) {
    set = new Set();
    threadListeners.set(key, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      threadListeners.delete(key);
    }
  };
}

function trackConvUser(convId: string, userId: string): void {
  let set = activeUserIdsByConv.get(convId);
  if (!set) {
    set = new Set();
    activeUserIdsByConv.set(convId, set);
  }
  set.add(userId);
}

export function primeChatThread(thread?: Conversation | null): void {
  if (!thread?.id) return;
  const key = String(thread.id);
  const merged = mergeConversationPreview(thread);
  const prev = threadsById.get(key);
  threadsById.set(key, merged);
  if (
    !prev ||
    prev.last_message !== merged.last_message ||
    prev.last_message_at !== merged.last_message_at ||
    prev.properties?.title !== merged.properties?.title
  ) {
    emitThread(key);
  }
}

export function hydrateInboxFromCache(
  userId: string,
  conversations: Conversation[],
  unreadCounts?: Record<string, number>
): void {
  if (!userId) return;
  const existing = conversationsByUser.get(userId);
  if (existing && existing.length > 0 && inboxBootstrappedByUser.get(userId)) {
    return;
  }
  if (!conversations || conversations.length === 0) return;

  const merged = sortConversationsDesc(
    conversations.map((conv) => {
      trackConvUser(conv.id, userId);
      const next = mergeConversationPreview(conv);
      threadsById.set(conv.id, next);
      emitThread(conv.id);
      return next;
    })
  );

  conversationsByUser.set(userId, merged);
  if (unreadCounts) {
    unreadCountsByUser.set(userId, { ...unreadCounts });
  }
  emitInbox(userId);
}

export function hydrateThreadFromCache(
  threadId: string,
  messages: ChatMessage[],
  hasMore = false
): void {
  if (!threadId || !Array.isArray(messages)) return;
  const key = String(threadId);
  const existing = messagesByThread.get(key);
  if (existing && existing.length > 0 && threadHydrated.get(key)) {
    return;
  }

  touchThreadLru(key, messages);
  hasMoreByThread.set(key, hasMore);
  threadHydrated.set(key, true);
  emitThread(key);
}

export function applyInboxBootstrap(
  userId: string,
  result: InboxBootstrapResult
): void {
  if (!userId) return;

  for (const [convId, page] of Object.entries(result.messagesByConversation || {})) {
    const existing = messagesByThread.get(convId) || [];
    const incoming = Array.isArray(page.messages) ? page.messages : [];
    const mergedMsgs =
      existing.length > 0 ? mergeTailWithExistingMessages(existing, incoming) : incoming;
    const resolvedHasMore =
      existing.length > incoming.length
        ? (hasMoreByThread.get(convId) ?? Boolean(page.hasMore))
        : Boolean(page.hasMore);

    const changed =
      !threadHydrated.get(convId) ||
      !messageListsEqualTail(existing, mergedMsgs) ||
      hasMoreByThread.get(convId) !== resolvedHasMore;

    touchThreadLru(convId, mergedMsgs);
    hasMoreByThread.set(convId, resolvedHasMore);
    threadHydrated.set(convId, true);

    if (mergedMsgs.length > 0) {
      const latest = mergedMsgs[mergedMsgs.length - 1];
      const preview = formatMessagePreview(
        latest.text || '',
        getMessageAttachments(latest)
      );
      if (preview) {
        previewOverrides.set(convId, {
          last_message: preview,
          last_message_at: latest.created_at,
        });
      }
    }

    if (changed) {
      emitThread(convId);
      notifyPersistThread(convId);
    }
  }

  const nextConvs = sortConversationsDesc(
    (result.conversations || []).map((conv) => {
      trackConvUser(conv.id, userId);
      const merged = mergeConversationPreview(conv);
      threadsById.set(conv.id, merged);
      return merged;
    })
  );

  conversationsByUser.set(userId, nextConvs);
  unreadCountsByUser.set(userId, { ...(result.unreadCounts || {}) });
  inboxBootstrappedByUser.set(userId, true);

  // Ensure every conversation in `nextConvs` gets marked hydrated even if empty
  for (const conv of nextConvs) {
    if (!threadHydrated.get(conv.id)) {
      touchThreadLru(conv.id, []);
      hasMoreByThread.set(conv.id, false);
      threadHydrated.set(conv.id, true);
    }
    emitThread(conv.id);
  }

  emitInbox(userId);
  notifyPersistInbox(userId);
}

export function setThreadMessages(
  threadId: string,
  updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[]),
  hasMore?: boolean,
  persist = true
): ChatMessage[] {
  const key = String(threadId);
  const prev = messagesByThread.get(key) || [];
  const next = typeof updater === 'function' ? updater(prev) : updater;

  touchThreadLru(key, next);
  if (typeof hasMore === 'boolean') {
    hasMoreByThread.set(key, hasMore);
  }
  threadHydrated.set(key, true);
  emitThread(key);
  if (persist) {
    notifyPersistThread(key);
  }
  return next;
}

export function prependThreadMessages(
  threadId: string,
  olderMessages: ChatMessage[],
  hasMore: boolean
): void {
  const key = String(threadId);
  const prev = messagesByThread.get(key) || [];
  const combined = [...olderMessages, ...prev];
  const deduped = Array.from(new Map(combined.map((m) => [m.id, m])).values());
  deduped.sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
    return ta - tb;
  });

  touchThreadLru(key, deduped);
  hasMoreByThread.set(key, hasMore);
  threadHydrated.set(key, true);
  emitThread(key);
  notifyPersistThread(key);
}

export function setThreadSignedUrls(
  threadId: string,
  urls: Record<string, string>
): void {
  if (!threadId || !urls || Object.keys(urls).length === 0) return;
  const key = String(threadId);
  const prev = signedUrlsByThread.get(key) || {};
  let hasNew = false;
  for (const [path, url] of Object.entries(urls)) {
    if (prev[path] !== url) {
      hasNew = true;
      break;
    }
  }
  if (!hasNew) return;
  signedUrlsByThread.set(key, { ...prev, ...urls });
  emitThread(key);
}

export function updateThreadPreviewInStore(
  threadId: string,
  lastMessage: string,
  lastMessageAt?: string
): void {
  if (!threadId) return;
  const key = String(threadId);
  const trimmed = (lastMessage || '').trim();
  if (!trimmed) return;
  const ts = lastMessageAt || new Date().toISOString();

  const existingOverride = previewOverrides.get(key);
  const nextMs = new Date(ts).getTime();
  const prevMs = existingOverride?.last_message_at
    ? new Date(existingOverride.last_message_at).getTime()
    : 0;

  if (!existingOverride || Number.isNaN(prevMs) || nextMs >= prevMs) {
    previewOverrides.set(key, { last_message: trimmed, last_message_at: ts });
  }

  const cachedThread = threadsById.get(key);
  if (cachedThread) {
    const updatedThread = mergeConversationPreview({
      ...cachedThread,
      last_message: trimmed,
      last_message_at: ts,
    });
    threadsById.set(key, updatedThread);
    emitThread(key);
  }

  const owners = activeUserIdsByConv.get(key);
  if (owners) {
    owners.forEach((uid) => {
      const list = conversationsByUser.get(uid) || [];
      let changed = false;
      const updatedList = list.map((c) => {
        if (c.id !== key) return c;
        changed = true;
        return mergeConversationPreview({
          ...c,
          last_message: trimmed,
          last_message_at: ts,
        });
      });
      if (changed) {
        conversationsByUser.set(uid, sortConversationsDesc(updatedList));
        emitInbox(uid);
        notifyPersistInbox(uid);
      }
    });
  }
}

export function markThreadReadInStore(userId: string, threadId: string): void {
  if (!userId || !threadId) return;
  const counts = unreadCountsByUser.get(userId);
  if (counts && (counts[threadId] || 0) > 0) {
    unreadCountsByUser.set(userId, { ...counts, [threadId]: 0 });
    emitInbox(userId);
    notifyPersistInbox(userId);
  }
}

export function markAllThreadsReadInStore(userId: string, threadIds: string[]): void {
  if (!userId || threadIds.length === 0) return;
  const counts = { ...(unreadCountsByUser.get(userId) || {}) };
  let changed = false;
  for (const id of threadIds) {
    if ((counts[id] || 0) > 0) {
      counts[id] = 0;
      changed = true;
    }
  }
  if (changed) {
    unreadCountsByUser.set(userId, counts);
    emitInbox(userId);
    notifyPersistInbox(userId);
  }
}

export function reconcileIncomingMessageInStore(
  userId: string,
  newMsg: ChatMessage
): void {
  const convId = newMsg.conversation_id;
  if (!convId) return;

  const existing = messagesByThread.get(convId) || [];
  let nextMessages: ChatMessage[];

  if (existing.some((m) => m.id === newMsg.id)) {
    return;
  }

  const optIdx = existing.findIndex(
    (m) =>
      Boolean(
        m.client_temp_id &&
          newMsg.client_temp_id &&
          m.client_temp_id === newMsg.client_temp_id
      ) ||
      ((m.id.startsWith('temp_') || m.id.startsWith('temp-')) &&
        m.sender_id === newMsg.sender_id &&
        m.text === newMsg.text &&
        getMessageAttachments(m).length === getMessageAttachments(newMsg).length)
  );

  const normalized: ChatMessage = {
    ...newMsg,
    status: newMsg.delivered_at ? 'delivered' : 'sent',
  };

  if (optIdx !== -1) {
    nextMessages = [...existing];
    nextMessages[optIdx] = {
      ...normalized,
      client_temp_id: normalized.client_temp_id ?? existing[optIdx].client_temp_id,
    };
  } else {
    nextMessages = [...existing, normalized];
  }

  touchThreadLru(convId, nextMessages);
  threadHydrated.set(convId, true);
  emitThread(convId);
  notifyPersistThread(convId);

  const preview = formatMessagePreview(
    newMsg.text || '',
    getMessageAttachments(newMsg)
  );
  if (preview) {
    updateThreadPreviewInStore(convId, preview, newMsg.created_at);
  }

  if (newMsg.sender_id !== userId && activeOpenThreadId !== convId) {
    const counts = unreadCountsByUser.get(userId) || {};
    unreadCountsByUser.set(userId, {
      ...counts,
      [convId]: (counts[convId] || 0) + 1,
    });
    emitInbox(userId);
    notifyPersistInbox(userId);
  }
}

export function applyMessageUpdateInStore(updatedMsg: ChatMessage): void {
  const convId = updatedMsg.conversation_id;
  if (!convId) return;
  const existing = messagesByThread.get(convId);
  if (!existing || existing.length === 0) return;

  let changed = false;
  const next = existing.map((m) => {
    if (m.id !== updatedMsg.id) return m;
    changed = true;
    return {
      ...m,
      ...updatedMsg,
      status: updatedMsg.delivered_at
        ? ('delivered' as const)
        : updatedMsg.status || m.status || ('sent' as const),
    };
  });

  if (changed) {
    touchThreadLru(convId, next);
    emitThread(convId);
    notifyPersistThread(convId);
  }
}

/**
 * Acquires a ref-counted, single user-scoped Realtime channel syncing `messages`
 * and `conversations` directly into `chatStore` across all open surfaces.
 */
export function acquireUserChatRealtime(userId: string): () => void {
  if (!userId) return () => {};

  const existing = realtimeByUser.get(userId);
  if (existing) {
    existing.refCount += 1;
    return () => releaseUserChatRealtime(userId);
  }

  const channelName = `chat-store-sync-${userId}-${Date.now()}`;
  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
      },
      (payload) => {
        const row = payload.new as ChatMessage | undefined;
        if (!row?.id || !row.conversation_id) return;

        if (!threadsById.has(row.conversation_id)) {
          getConversationById(row.conversation_id)
            .then((conv) => {
              if (!conv) return;
              if (conv.buyer_id !== userId && conv.owner_id !== userId) return;
              trackConvUser(conv.id, userId);
              threadsById.set(conv.id, conv);
              const prevList = conversationsByUser.get(userId) || [];
              if (!prevList.some((c) => c.id === conv.id)) {
                conversationsByUser.set(userId, sortConversationsDesc([conv, ...prevList]));
              }
              reconcileIncomingMessageInStore(userId, row);
              emitInbox(userId);
              notifyPersistInbox(userId);
            })
            .catch(() => undefined);
          return;
        }

        reconcileIncomingMessageInStore(userId, row);
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
      },
      (payload) => {
        const row = payload.new as ChatMessage | undefined;
        if (!row?.id || !row.conversation_id) return;
        applyMessageUpdateInStore(row);
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'conversations',
      },
      (payload) => {
        const row = (payload.new || payload.old) as Partial<Conversation> | undefined;
        if (!row?.id) return;
        if (row.buyer_id && row.buyer_id !== userId && row.owner_id && row.owner_id !== userId) {
          return;
        }

        const known = threadsById.get(row.id);
        if (!known && payload.eventType === 'INSERT') {
          getConversationById(row.id)
            .then((conv) => {
              if (!conv) return;
              if (conv.buyer_id !== userId && conv.owner_id !== userId) return;
              trackConvUser(conv.id, userId);
              threadsById.set(conv.id, mergeConversationPreview(conv));
              const prevList = conversationsByUser.get(userId) || [];
              if (!prevList.some((c) => c.id === conv.id)) {
                conversationsByUser.set(userId, sortConversationsDesc([conv, ...prevList]));
                emitThread(conv.id);
                emitInbox(userId);
                notifyPersistInbox(userId);
              }
            })
            .catch(() => undefined);
          return;
        }

        if (known && payload.eventType === 'UPDATE' && row.last_message) {
          updateThreadPreviewInStore(row.id, row.last_message, row.last_message_at);
        }
      }
    )
    .subscribe();

  realtimeByUser.set(userId, {
    refCount: 1,
    unsubscribe: () => {
      supabase.removeChannel(channel);
    },
  });

  return () => releaseUserChatRealtime(userId);
}

function releaseUserChatRealtime(userId: string): void {
  const reg = realtimeByUser.get(userId);
  if (!reg) return;
  reg.refCount -= 1;
  if (reg.refCount <= 0) {
    realtimeByUser.delete(userId);
    try {
      reg.unsubscribe();
    } catch {
      // ignore teardown errors
    }
  }
}

export function clearChatStoreForUser(userId: string): void {
  if (!userId) return;
  conversationsByUser.delete(userId);
  unreadCountsByUser.delete(userId);
  inboxBootstrappedByUser.delete(userId);
  inboxSnapshots.delete(userId);
  emitInbox(userId);
}
