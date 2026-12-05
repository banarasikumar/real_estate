import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import ChatThreadView from '../../components/chat/ChatThreadView';

/**
 * Standalone route wrapper for deep links (e.g. Notification Banner, Property Details).
 * Inbox taps use `PersistentChatOverlay` inside `(tabs)/_layout.tsx` for 0ms open/back.
 */
export default function ChatThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const threadId = Array.isArray(id) ? id[0] : id;

  return <ChatThreadView mode="route" threadId={threadId} isOpen={true} />;
}
