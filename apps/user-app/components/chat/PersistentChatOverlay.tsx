import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { Conversation } from '@repo/api';
import { registerChatOverlayHandlers } from '../../services/chatOverlayController';
import { notifyChatPrefsChange } from '../../services/chatThreadCache';
import { perfMark } from '../../utils/perfTrace';
import ChatThreadView from './ChatThreadView';

const INITIAL_SCREEN_WIDTH = Dimensions.get('window').width;

/**
 * Persistent warm in-place chat overlay hosted inside `(tabs)/_layout.tsx`.
 * Pre-warms a single `ChatThreadView` off-screen after tabs settle so tapping any
 * conversation in the Inbox starts a 120Hz UI-thread slide in <16ms with zero
 * Android Fragment creation or worklet re-registration.
 */
export const PersistentChatOverlay: React.FC = React.memo(function PersistentChatOverlay() {
  const { width: screenWidth } = useWindowDimensions();
  const screenWidthRef = useRef(Math.max(screenWidth, INITIAL_SCREEN_WIDTH));
  screenWidthRef.current = Math.max(screenWidth, INITIAL_SCREEN_WIDTH);

  const [isWarm, setIsWarm] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  const chatSlideX = useSharedValue(INITIAL_SCREEN_WIDTH);
  const openSeqRef = useRef(0);
  const isParentFocusedRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      isParentFocusedRef.current = true;
      return () => {
        isParentFocusedRef.current = false;
      };
    }, [])
  );

  // Warm the single dormant ChatThreadView shell quietly after tabs finish initial paint
  useEffect(() => {
    if (isWarm) return;
    const timer = setTimeout(() => {
      setIsWarm(true);
    }, 900);
    return () => clearTimeout(timer);
  }, [isWarm]);

  // Keep parked off-screen position aligned with viewport width when closed
  useEffect(() => {
    if (!isOpen) {
      chatSlideX.value = Math.max(screenWidth, INITIAL_SCREEN_WIDTH);
    }
  }, [isOpen, screenWidth, chatSlideX]);

  useEffect(() => {
    return () => {
      cancelAnimation(chatSlideX);
    };
  }, [chatSlideX]);

  const finishClose = useCallback((seq: number) => {
    if (openSeqRef.current !== seq) return;
    setIsOpen(false);
    notifyChatPrefsChange();
  }, []);

  const handleClose = useCallback(() => {
    const seq = openSeqRef.current;
    const targetX = screenWidthRef.current;
    cancelAnimation(chatSlideX);
    chatSlideX.value = withTiming(
      targetX,
      { duration: 195, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        'worklet';
        if (finished) {
          runOnJS(finishClose)(seq);
        }
      }
    );
  }, [chatSlideX, finishClose]);

  const handleOpen = useCallback(
    (thread: Conversation) => {
      if (!thread?.id) return;
      openSeqRef.current += 1;
      cancelAnimation(chatSlideX);
      // Kick off the UI-thread slide immediately before React commits updated props
      chatSlideX.value = withTiming(
        0,
        { duration: 220, easing: Easing.out(Easing.cubic) },
        (finished) => {
          'worklet';
          if (finished) {
            runOnJS(perfMark)('slide-in done');
          }
        }
      );
      setIsWarm(true);
      setActiveThreadId(String(thread.id));
      setIsOpen(true);
    },
    [chatSlideX]
  );

  useEffect(() => {
    return registerChatOverlayHandlers({
      open: handleOpen,
      close: handleClose,
    });
  }, [handleOpen, handleClose]);

  if (!isWarm) {
    return null;
  }

  return (
    <View
      pointerEvents={isOpen ? 'auto' : 'none'}
      accessibilityElementsHidden={!isOpen}
      importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, styles.overlayHost]}
    >
      <ChatThreadView
        mode="overlay"
        threadId={activeThreadId}
        isOpen={isOpen}
        externalSlideX={chatSlideX}
        onRequestClose={handleClose}
        isParentFocusedRef={isParentFocusedRef}
      />
    </View>
  );
});

export default PersistentChatOverlay;

const styles = StyleSheet.create({
  overlayHost: {
    zIndex: 50,
  },
});
