import { File, Paths } from 'expo-file-system';
import {
  getThreadSnapshot,
  hydrateInboxFromCache,
  hydrateThreadFromCache,
  primeChatThread,
  registerChatPersistenceBridge,
  type ChatMessage,
  type Conversation,
} from '@repo/api';

const CACHE_DIR = 'owner-chat-cache';
const LRU_FILE = `${CACHE_DIR}/lru-order.json`;
const MAX_PERSISTED_INBOX = 40;
const MAX_PERSISTED_THREADS = 30;
const MAX_PERSISTED_MESSAGES = 30;

const inboxMemCache = new Map<
  string,
  { conversations: Conversation[]; unreadCounts: Record<string, number> }
>();
const threadMemCache = new Map<string, { messages: ChatMessage[]; hasMore: boolean }>();
const flushTimers = new Map<string, ReturnType<typeof setTimeout>>();
let bridgeRegistered = false;

function safeKey(raw: string): string {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getDocFile(relativePath: string): File {
  const parts = relativePath.split('/').filter(Boolean);
  return new File(Paths.document, ...parts);
}

function scheduleAsyncJsonWrite(fileName: string, payload: unknown, delayMs = 280): void {
  const existing = flushTimers.get(fileName);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    flushTimers.delete(fileName);
    void (async () => {
      try {
        const file = getDocFile(fileName);
        if (!file.exists) {
          file.create({ intermediates: true, overwrite: true });
        }
        await file.write(JSON.stringify(payload));
      } catch {
        // non-fatal disk write error
      }
    })();
  }, delayMs);
  flushTimers.set(fileName, timer);
}

function inboxFileName(userId: string): string {
  return `${CACHE_DIR}/inbox-${safeKey(userId)}.json`;
}

function threadFileName(threadId: string): string {
  return `${CACHE_DIR}/thread-${safeKey(threadId)}.json`;
}

function readLruOrder(): string[] {
  try {
    const file = getDocFile(LRU_FILE);
    if (!file.exists) return [];
    const parsed = JSON.parse(file.textSync()) as { order?: string[] };
    return Array.isArray(parsed?.order) ? parsed.order : [];
  } catch {
    return [];
  }
}

export function ensureOwnerChatPersistenceBridge(): void {
  if (bridgeRegistered) return;
  bridgeRegistered = true;
  registerChatPersistenceBridge({
    onInboxChanged: (userId, conversations, unreadCounts) => {
      const payload = {
        conversations: conversations.slice(0, MAX_PERSISTED_INBOX),
        unreadCounts,
      };
      inboxMemCache.set(userId, payload);
      scheduleAsyncJsonWrite(inboxFileName(userId), payload, 300);
    },
    onThreadChanged: (threadId, messages, hasMore) => {
      const key = String(threadId);
      const tail = messages
        .filter((m) => !m.id.startsWith('temp_') && !m.id.startsWith('temp-'))
        .slice(-MAX_PERSISTED_MESSAGES);
      const payload = { messages: tail, hasMore };
      threadMemCache.set(key, payload);
      scheduleAsyncJsonWrite(threadFileName(key), payload, 320);

      const order = readLruOrder().filter((id) => id !== key);
      order.push(key);
      while (order.length > MAX_PERSISTED_THREADS) {
        const evicted = order.shift();
        if (evicted) {
          threadMemCache.delete(evicted);
          try {
            const oldFile = getDocFile(threadFileName(evicted));
            if (oldFile.exists) oldFile.delete();
          } catch {
            // ignore delete failure
          }
        }
      }
      scheduleAsyncJsonWrite(LRU_FILE, { order }, 500);
    },
  });
}

async function readThreadAsync(
  threadId: string
): Promise<{ messages: ChatMessage[]; hasMore: boolean } | null> {
  const cached = threadMemCache.get(threadId);
  if (cached) return cached;
  try {
    const file = getDocFile(threadFileName(threadId));
    if (!file.exists) return null;
    const raw = await file.text();
    if (!raw || !raw.trim()) return null;
    const parsed = JSON.parse(raw) as { messages?: ChatMessage[]; hasMore?: boolean };
    if (!Array.isArray(parsed?.messages)) return null;
    const result = { messages: parsed.messages, hasMore: Boolean(parsed.hasMore) };
    threadMemCache.set(threadId, result);
    return result;
  } catch {
    return null;
  }
}

export function hydrateOwnerChatFromDisk(userId?: string | null): boolean {
  if (!userId) return false;
  ensureOwnerChatPersistenceBridge();

  let inbox = inboxMemCache.get(userId) || null;
  if (!inbox) {
    try {
      const file = getDocFile(inboxFileName(userId));
      if (file.exists) {
        const parsed = JSON.parse(file.textSync()) as {
          conversations?: Conversation[];
          unreadCounts?: Record<string, number>;
        };
        if (Array.isArray(parsed?.conversations) && parsed.conversations.length > 0) {
          inbox = {
            conversations: parsed.conversations,
            unreadCounts: parsed.unreadCounts || {},
          };
          inboxMemCache.set(userId, inbox);
        }
      }
    } catch {
      inbox = null;
    }
  }

  if (!inbox || inbox.conversations.length === 0) return false;
  hydrateInboxFromCache(userId, inbox.conversations, inbox.unreadCounts);

  const topIds = inbox.conversations.slice(0, 15).map((c) => c.id);
  void Promise.all(
    topIds.map(async (tid) => {
      const snap = getThreadSnapshot(tid);
      if (snap.hydrated && snap.messages.length > 0) return;
      const disk = await readThreadAsync(tid);
      if (disk) {
        hydrateThreadFromCache(tid, disk.messages, disk.hasMore);
      }
    })
  );

  return true;
}

export function prebindOwnerThreadSync(thread?: Conversation | null): void {
  if (!thread?.id) return;
  ensureOwnerChatPersistenceBridge();
  primeChatThread(thread);
  const key = String(thread.id);
  const snap = getThreadSnapshot(key);
  if (snap.hydrated) return;

  const mem = threadMemCache.get(key);
  if (mem) {
    hydrateThreadFromCache(key, mem.messages, mem.hasMore);
    return;
  }

  try {
    const file = getDocFile(threadFileName(key));
    if (!file.exists) return;
    const parsed = JSON.parse(file.textSync()) as {
      messages?: ChatMessage[];
      hasMore?: boolean;
    };
    if (Array.isArray(parsed?.messages)) {
      const res = { messages: parsed.messages, hasMore: Boolean(parsed.hasMore) };
      threadMemCache.set(key, res);
      hydrateThreadFromCache(key, res.messages, res.hasMore);
    }
  } catch {
    // ignore disk read failure
  }
}
