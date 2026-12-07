"use client";

import { useCallback, useSyncExternalStore } from 'react';
import {
  getInboxSnapshot,
  getThreadSnapshot,
  subscribeInbox,
  subscribeThread,
  type InboxSnapshot,
  type ThreadSnapshot,
} from './chatStore';

export function useInboxStore(userId?: string | null): InboxSnapshot {
  const sub = useCallback(
    (listener: () => void) => (userId ? subscribeInbox(userId, listener) : () => {}),
    [userId]
  );
  const getSnap = useCallback(() => getInboxSnapshot(userId), [userId]);
  return useSyncExternalStore(sub, getSnap, getSnap);
}

export function useChatThreadStore(threadId?: string | null): ThreadSnapshot {
  const key = threadId ? String(threadId) : null;
  const sub = useCallback(
    (listener: () => void) => (key ? subscribeThread(key, listener) : () => {}),
    [key]
  );
  const getSnap = useCallback(() => getThreadSnapshot(key), [key]);
  return useSyncExternalStore(sub, getSnap, getSnap);
}
