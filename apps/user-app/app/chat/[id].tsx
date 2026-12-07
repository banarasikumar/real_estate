import React, { useCallback, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useAuth, acquireUserChatRealtime, setActiveOpenThreadId } from '@repo/api';
import ChatThreadCanvas from '../../components/chat/ChatThreadCanvas';
import { popRouteSync } from '../../utils/navigation';

/**
 * Fallback route screen for direct deep links to `/chat/[id]`.
 * Normal inbox taps open directly in `PersistentChatOverlay` with 0ms route mount.
 */
export default function ChatThreadRouteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const threadId = Array.isArray(id) ? id[0] : id;

  const router = useRouter();
  const navigation = useNavigation();
  const { user } = useAuth();
  const backInterceptRef = useRef<(() => boolean) | null>(null);

  useEffect(() => {
    if (threadId) {
      setActiveOpenThreadId(threadId);
    }
    const unsubRealtime = user?.id ? acquireUserChatRealtime(user.id) : () => {};
    return () => {
      setActiveOpenThreadId(null);
      unsubRealtime();
    };
  }, [threadId, user?.id]);

  const handleClose = useCallback(() => {
    popRouteSync(navigation, router);
  }, [navigation, router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!navigation.isFocused()) {
        return false;
      }
      if (backInterceptRef.current?.()) {
        return true;
      }
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [navigation, handleClose]);

  return (
    <ChatThreadCanvas
      threadId={threadId ?? null}
      isOpen={true}
      onRequestClose={handleClose}
      backInterceptRef={backInterceptRef}
    />
  );
}
