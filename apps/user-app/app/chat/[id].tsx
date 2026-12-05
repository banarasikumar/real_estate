import React, { useCallback, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import ChatThreadView from '../../components/chat/ChatThreadView';
import { popRouteSync } from '../../utils/navigation';

/**
 * Fallback route screen for direct deep links or opens outside the `(tabs)` layout.
 * Normal inbox taps open cleanly inside `PersistentChatOverlay` over the live Messages list.
 */
export default function ChatThreadRouteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const threadId = Array.isArray(id) ? id[0] : id;

  const router = useRouter();
  const navigation = useNavigation();
  const backInterceptRef = useRef<(() => boolean) | null>(null);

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
    <ChatThreadView
      mode="route"
      threadId={threadId ?? null}
      isOpen={true}
      onRequestClose={handleClose}
      backInterceptRef={backInterceptRef}
    />
  );
}
