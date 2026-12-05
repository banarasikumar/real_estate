import type { Conversation } from '@repo/api';
import { primeChatThread } from './chatThreadCache';

interface ChatOverlayHandlers {
  open: (thread: Conversation) => void;
  close: () => void;
}

let activeHandlers: ChatOverlayHandlers | null = null;

/**
 * Registers the persistent warm chat overlay hosted inside `(tabs)/_layout.tsx`.
 */
export function registerChatOverlayHandlers(handlers: ChatOverlayHandlers): () => void {
  activeHandlers = handlers;
  return () => {
    if (activeHandlers === handlers) {
      activeHandlers = null;
    }
  };
}

/**
 * Opens a conversation immediately in the pre-mounted warm chat overlay (0ms UI-thread slide).
 * Returns `true` if handled by the overlay, or `false` if callers should fall back to Stack push.
 */
export function openWarmChatOverlay(thread: Conversation | null | undefined): boolean {
  if (!thread?.id || !activeHandlers) {
    return false;
  }
  primeChatThread(thread);
  activeHandlers.open(thread);
  return true;
}

/**
 * Closes the warm chat overlay if currently mounted.
 */
export function closeWarmChatOverlay(): void {
  activeHandlers?.close();
}
