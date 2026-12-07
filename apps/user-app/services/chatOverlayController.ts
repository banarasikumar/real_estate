import { useCallback, useSyncExternalStore } from 'react';
import {
  primeChatThread,
  setActiveOpenThreadId,
  type Conversation,
} from '@repo/api';
import {
  ensureThreadHydratedFromDiskAsync,
} from './chatThreadCache';
import { perfMark, perfStart } from '../utils/perfTrace';

export interface ChatOverlayState {
  isWarm: boolean;
  isOpen: boolean;
  threadId: string | null;
  openSeq: number;
}

let lastOpenDispatchAt = 0;
let isOverlayClosing = false;
const OPEN_DEBOUNCE_MS = 350;

let state: ChatOverlayState = Object.freeze({
  isWarm: false,
  isOpen: false,
  threadId: null,
  openSeq: 0,
});

const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

function getSnapshot(): ChatOverlayState {
  return state;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useChatOverlayState(): ChatOverlayState {
  const sub = useCallback(subscribe, []);
  return useSyncExternalStore(sub, getSnapshot, getSnapshot);
}

/**
 * Mounts the dormant pre-warmed chat canvas off-screen once the user enters Messages
 * (decoding WebP wallpaper and mounting the inverted FlatList frame ahead of any tap).
 */
export function warmChatCanvas(): void {
  if (state.isWarm) return;
  state = Object.freeze({
    ...state,
    isWarm: true,
  });
  emit();
}

export function markWarmChatClosing(closing: boolean): void {
  isOverlayClosing = closing;
  if (closing) {
    lastOpenDispatchAt = 0;
  }
}

/**
 * Fires on `onPressIn` (finger touch down) to bind the target conversation and hydrate
 * any disk-cached tail into RAM before finger release triggers the GPU slide.
 */
export function prebindWarmChat(thread?: Conversation | null): void {
  if (!thread?.id) return;
  const threadId = String(thread.id);
  primeChatThread(thread);
  ensureThreadHydratedFromDiskAsync(threadId);

  if (state.isOpen && !isOverlayClosing) return;
  if (state.isWarm && state.threadId === threadId && !isOverlayClosing) return;

  state = Object.freeze({
    ...state,
    isWarm: true,
    threadId,
  });
  emit();
}

/**
 * Opens the pre-warmed shared chat canvas immediately over the current UI with 0ms route mount.
 * Returns `true` when a new open transition was dispatched, or `false` if deduplicated.
 */
export function openWarmChat(
  thread: Conversation | null | undefined,
  currentUserId?: string | null
): boolean {
  if (!thread?.id) return false;
  const threadId = String(thread.id);
  const now = Date.now();
  if (state.isOpen && !isOverlayClosing) {
    if (state.threadId === threadId || now - lastOpenDispatchAt < OPEN_DEBOUNCE_MS) {
      return false;
    }
  }
  isOverlayClosing = false;
  lastOpenDispatchAt = now;

  perfStart('open chat');
  primeChatThread(thread);
  ensureThreadHydratedFromDiskAsync(threadId);
  setActiveOpenThreadId(threadId);

  state = Object.freeze({
    isWarm: true,
    isOpen: true,
    threadId,
    openSeq: state.openSeq + 1,
  });
  emit();
  perfMark('overlay open dispatched');
  return true;
}

/**
 * Opens the pre-warmed shared chat canvas by threadId (e.g. from notification / deep link).
 * Returns `true` when a new open transition was dispatched, or `false` if deduplicated.
 */
export function openWarmChatById(
  threadId: string,
  _currentUserId?: string | null
): boolean {
  if (!threadId) return false;
  const id = String(threadId);
  const now = Date.now();
  if (state.isOpen && !isOverlayClosing) {
    if (state.threadId === id || now - lastOpenDispatchAt < OPEN_DEBOUNCE_MS) {
      return false;
    }
  }
  isOverlayClosing = false;
  lastOpenDispatchAt = now;

  perfStart('open chat by id');
  ensureThreadHydratedFromDiskAsync(id);
  setActiveOpenThreadId(id);

  state = Object.freeze({
    isWarm: true,
    isOpen: true,
    threadId: id,
    openSeq: state.openSeq + 1,
  });
  emit();
  return true;
}

/**
 * Marks the overlay closed after the slide-out animation completes, preserving warm shell in RAM.
 */
export function finishCloseWarmChat(): void {
  isOverlayClosing = false;
  setActiveOpenThreadId(null);
  lastOpenDispatchAt = 0;
  if (!state.isOpen) return;
  state = Object.freeze({
    ...state,
    isOpen: false,
  });
  emit();
}
