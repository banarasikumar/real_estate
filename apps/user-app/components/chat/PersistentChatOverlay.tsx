import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Dimensions,
  Keyboard,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { Conversation } from '@repo/api';
import ChatThreadView from './ChatThreadView';
import { notifyChatPrefsChange } from '../../services/chatThreadCache';
import { registerChatOverlayHandlers } from '../../services/chatOverlayController';
import { SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { perfMark } from '../../utils/perfTrace';

const INITIAL_SCREEN_WIDTH = Dimensions.get('window').width;

export interface PersistentChatOverlayProps {
  activeRouteName: string;
  isParentFocusedRef: React.MutableRefObject<boolean>;
}

/**
 * Hosts a single pre-warmed ChatThreadView canvas permanently inside TabsLayout
 * (with 0 messages when dormant) so tapping any conversation in Messages slides
 * the already-rasterized canvas smoothly over the live inbox on Frame 1.
 */
export const PersistentChatOverlay: React.FC<PersistentChatOverlayProps> = React.memo(
  function PersistentChatOverlay({ activeRouteName, isParentFocusedRef }) {
    const { width: screenWidth } = useWindowDimensions();
    const screenWidthRef = useRef(screenWidth);
    screenWidthRef.current = Math.max(screenWidth, INITIAL_SCREEN_WIDTH);

    const [isWarm, setIsWarm] = useState(() => activeRouteName === 'messages');
    const [isOpen, setIsOpen] = useState(false);
    const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
    const [openSeq, setOpenSeq] = useState(0);

    const openSeqRef = useRef(0);
    const isOpenRef = useRef(false);
    isOpenRef.current = isOpen;
    const isClosingRef = useRef(false);
    const backInterceptRef = useRef<(() => boolean) | null>(null);

    const chatSlideX = useSharedValue(INITIAL_SCREEN_WIDTH + 4);
    const isClosingSV = useSharedValue(0);

    // Warm immediately when entering Messages, or quietly 450ms after tabs settle
    useEffect(() => {
      if (isWarm) return;
      if (activeRouteName === 'messages') {
        setIsWarm(true);
        return;
      }
      const timer = setTimeout(() => {
        setIsWarm(true);
      }, 450);
      return () => clearTimeout(timer);
    }, [isWarm, activeRouteName]);

    // Keep parked off-screen alignment matched to viewport width while closed
    useEffect(() => {
      if (!isOpen) {
        chatSlideX.value = Math.max(screenWidth, INITIAL_SCREEN_WIDTH) + 4;
      }
    }, [isOpen, screenWidth, chatSlideX]);

    useEffect(() => {
      return () => {
        cancelAnimation(chatSlideX);
      };
    }, [chatSlideX]);

    const finishClose = useCallback((seq: number) => {
      if (openSeqRef.current !== seq) return;
      isClosingRef.current = false;
      isClosingSV.value = 0;
      setIsOpen(false);
      notifyChatPrefsChange();
    }, [isClosingSV]);

    const dismissKeyboard = useCallback(() => {
      Keyboard.dismiss();
    }, []);

    const handleClose = useCallback(() => {
      if (!isOpenRef.current || isClosingRef.current) return;
      isClosingRef.current = true;
      isClosingSV.value = 1;
      Keyboard.dismiss();

      const seq = openSeqRef.current;
      const targetX = screenWidthRef.current + 4;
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
    }, [chatSlideX, finishClose, isClosingSV]);

    const handleOpen = useCallback(
      (thread: Conversation) => {
        if (!thread?.id) return;
        const nextSeq = openSeqRef.current + 1;
        openSeqRef.current = nextSeq;
        isClosingRef.current = false;
        isClosingSV.value = 0;

        cancelAnimation(chatSlideX);
        if (!isOpenRef.current) {
          chatSlideX.value = screenWidthRef.current;
        }
        // Start UI-thread slide immediately alongside the batched React update
        chatSlideX.value = withTiming(
          0,
          { duration: 235, easing: Easing.out(Easing.cubic) },
          (finished) => {
            'worklet';
            if (finished) {
              runOnJS(perfMark)('slide-in done');
            }
          }
        );

        setIsWarm(true);
        setActiveThreadId(String(thread.id));
        setOpenSeq(nextSeq);
        setIsOpen(true);
      },
      [chatSlideX, isClosingSV]
    );

    useEffect(() => {
      return registerChatOverlayHandlers({
        open: handleOpen,
        close: handleClose,
      });
    }, [handleOpen, handleClose]);

    useEffect(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!isOpenRef.current || !(isParentFocusedRef.current ?? true)) {
          return false;
        }
        if (backInterceptRef.current?.()) {
          return true;
        }
        triggerSelectionHaptic();
        handleClose();
        return true;
      });
      return () => sub.remove();
    }, [handleClose, isParentFocusedRef]);

    // Left-edge swipe-back gesture revealing the live Messages list underneath
    const edgeSwipeGesture = useMemo(
      () =>
        Gesture.Pan()
          .enabled(isOpen)
          .hitSlop({ left: 0, width: 26 })
          .activeOffsetX([12, 999])
          .failOffsetX(-10)
          .failOffsetY([-14, 14])
          .onUpdate((e) => {
            'worklet';
            if (isClosingSV.value === 1) return;
            chatSlideX.value = Math.max(0, e.translationX);
          })
          .onEnd((e) => {
            'worklet';
            if (isClosingSV.value === 1) return;
            const threshold = Math.max(84, screenWidth * 0.28);
            if (e.translationX > threshold || e.velocityX > 650) {
              isClosingSV.value = 1;
              const seq = openSeqRef.current;
              const targetX = Math.max(screenWidth, INITIAL_SCREEN_WIDTH) + 4;
              runOnJS(triggerSelectionHaptic)();
              runOnJS(dismissKeyboard)();
              chatSlideX.value = withTiming(
                targetX,
                { duration: 180, easing: Easing.out(Easing.cubic) },
                (finished) => {
                  'worklet';
                  if (finished) {
                    runOnJS(finishClose)(seq);
                  }
                }
              );
            } else {
              chatSlideX.value = withSpring(0, SPRINGS.snappy);
            }
          }),
      [isOpen, screenWidth, chatSlideX, isClosingSV, finishClose, dismissKeyboard]
    );

    const sheetSlideStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: chatSlideX.value }],
    }));

    const backdropScrimStyle = useAnimatedStyle(
      () => ({
        opacity: interpolate(
          chatSlideX.value,
          [0, Math.max(screenWidth, 1)],
          [0.18, 0],
          Extrapolation.CLAMP
        ),
      }),
      [screenWidth]
    );

    if (!isWarm) {
      return null;
    }

    return (
      <View
        pointerEvents={isOpen ? 'auto' : 'none'}
        accessibilityElementsHidden={!isOpen}
        importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
        style={[
          StyleSheet.absoluteFill,
          styles.overlayHost,
          isOpen && styles.overlayHostActive,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.slideScrim, backdropScrimStyle]}
        />

        <GestureDetector gesture={edgeSwipeGesture}>
          <Animated.View
            style={[
              styles.slidingSheet,
              isOpen && styles.slidingSheetShadow,
              sheetSlideStyle,
            ]}
          >
            <ChatThreadView
              mode="overlay"
              threadId={activeThreadId}
              isOpen={isOpen}
              openSeq={openSeq}
              onRequestClose={handleClose}
              backInterceptRef={backInterceptRef}
            />
          </Animated.View>
        </GestureDetector>
      </View>
    );
  }
);

export default PersistentChatOverlay;

const styles = StyleSheet.create({
  overlayHost: {
    zIndex: 50,
  },
  overlayHostActive: Platform.select({
    android: {
      elevation: 24,
    },
    default: {},
  }),
  slideScrim: {
    backgroundColor: '#0f172a',
  },
  slidingSheet: {
    flex: 1,
  },
  slidingSheetShadow: Platform.select({
    ios: {
      shadowColor: '#0f172a',
      shadowOffset: { width: -5, height: 0 },
      shadowOpacity: 0.16,
      shadowRadius: 16,
    },
    default: {
      elevation: 16,
    },
  }),
});
