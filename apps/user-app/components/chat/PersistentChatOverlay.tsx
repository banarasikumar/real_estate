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
import ChatThreadCanvas from './ChatThreadCanvas';
import {
  finishCloseWarmChat,
  useChatOverlayState,
} from '../../services/chatOverlayController';
import { notifyChatPrefsChange } from '../../services/chatThreadCache';
import { SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { perfMark } from '../../utils/perfTrace';

const INITIAL_SCREEN_WIDTH = Dimensions.get('window').width;

export interface PersistentChatOverlayProps {
  isParentFocusedRef: React.MutableRefObject<boolean>;
}

/**
 * Hosts the single pre-warmed `ChatThreadCanvas` inside `TabsLayout`.
 * - Remains dormant (`null`) until user first enters Messages or opens a thread.
 * - On `onPressIn`, target thread data is pre-bound off-screen before finger lift.
 * - On `onPress`, slides in at 60/120Hz via GPU `translateX` (`175ms`) with zero navigation mount.
 */
export const PersistentChatOverlay: React.FC<PersistentChatOverlayProps> = React.memo(
  function PersistentChatOverlay({ isParentFocusedRef }) {
    const { isWarm, isOpen, threadId, openSeq } = useChatOverlayState();
    const { width: screenWidth } = useWindowDimensions();
    const screenWidthRef = useRef(Math.max(screenWidth, INITIAL_SCREEN_WIDTH));
    screenWidthRef.current = Math.max(screenWidth, INITIAL_SCREEN_WIDTH);

    const isOpenRef = useRef(isOpen);
    isOpenRef.current = isOpen;
    const isClosingRef = useRef(false);
    const prevOpenSeqRef = useRef(0);
    const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const backInterceptRef = useRef<(() => boolean) | null>(null);

    const [settledSeq, setSettledSeq] = useState(0);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const [isExiting, setIsExiting] = useState(false);
    const slideSettled = isOpen && settledSeq === openSeq;

    const chatSlideX = useSharedValue(INITIAL_SCREEN_WIDTH + 4);
    const isClosingSV = useSharedValue(0);

    const markOpenSettled = useCallback((seq: number) => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (prevOpenSeqRef.current !== seq) return;
      setSettledSeq(seq);
      setIsTransitioning(false);
      perfMark('slide-in done');
    }, []);

    // Park off-screen cleanly when closed
    useEffect(() => {
      if (!isOpen) {
        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        setIsExiting(false);
        setIsTransitioning(false);
        chatSlideX.value = screenWidthRef.current + 4;
      }
    }, [isOpen, screenWidth, chatSlideX]);

    // Trigger 60/120Hz GPU slide-in whenever openSeq increments
    useEffect(() => {
      if (!isOpen) return;
      if (prevOpenSeqRef.current === openSeq) return;
      prevOpenSeqRef.current = openSeq;

      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
      }
      isClosingRef.current = false;
      isClosingSV.value = 0;
      setIsExiting(false);
      setIsTransitioning(true);

      const activeSeq = openSeq;
      settleTimerRef.current = setTimeout(() => {
        markOpenSettled(activeSeq);
      }, 280);

      cancelAnimation(chatSlideX);
      chatSlideX.value = screenWidthRef.current;

      // Yield 1 animation frame so the lightweight off-screen 10-row layout & scrollTo
      // commit before starting the UI-thread slide (zero Frame-1 drop).
      const rafId = requestAnimationFrame(() => {
        if (prevOpenSeqRef.current !== activeSeq || isClosingRef.current) return;
        chatSlideX.value = withTiming(
          0,
          { duration: 220, easing: Easing.out(Easing.cubic) },
          (finished) => {
            'worklet';
            if (finished) {
              runOnJS(markOpenSettled)(activeSeq);
            }
          }
        );
      });

      return () => {
        cancelAnimationFrame(rafId);
      };
    }, [isOpen, openSeq, chatSlideX, isClosingSV, markOpenSettled]);

    useEffect(() => {
      return () => {
        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
        }
        cancelAnimation(chatSlideX);
      };
    }, [chatSlideX]);

    const completeClose = useCallback(() => {
      isClosingRef.current = false;
      isClosingSV.value = 0;
      setIsExiting(false);
      setIsTransitioning(false);
      Keyboard.dismiss();
      finishCloseWarmChat();
      requestAnimationFrame(() => {
        notifyChatPrefsChange();
      });
    }, [isClosingSV]);

    const beginExitSlideJS = useCallback(() => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      isClosingRef.current = true;
      setIsExiting(true);
      setIsTransitioning(true);
    }, []);

    const handleClose = useCallback(() => {
      if (!isOpenRef.current || isClosingRef.current) return;
      beginExitSlideJS();
      isClosingSV.value = 1;

      const targetX = screenWidthRef.current + 4;
      cancelAnimation(chatSlideX);
      chatSlideX.value = withTiming(
        targetX,
        { duration: 175, easing: Easing.out(Easing.cubic) },
        (finished) => {
          'worklet';
          if (finished) {
            runOnJS(completeClose)();
          }
        }
      );
    }, [beginExitSlideJS, chatSlideX, isClosingSV, completeClose]);

    // Android hardware Back handler while Tabs + Chat Overlay are active
    useEffect(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!isParentFocusedRef.current || !isOpenRef.current) {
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

    const edgeSwipeGesture = useMemo(
      () =>
        Gesture.Pan()
          .enabled(isOpen)
          .hitSlop({ left: 0, width: 15 })
          .activeOffsetX([16, 999])
          .failOffsetX(-10)
          .failOffsetY([-10, 10])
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
              const targetX = Math.max(screenWidth, INITIAL_SCREEN_WIDTH) + 4;
              runOnJS(triggerSelectionHaptic)();
              runOnJS(beginExitSlideJS)();
              chatSlideX.value = withTiming(
                targetX,
                { duration: 165, easing: Easing.out(Easing.cubic) },
                (finished) => {
                  'worklet';
                  if (finished) {
                    runOnJS(completeClose)();
                  }
                }
              );
            } else {
              chatSlideX.value = withSpring(0, SPRINGS.snappy);
            }
          }),
      [isOpen, screenWidth, chatSlideX, isClosingSV, completeClose, beginExitSlideJS]
    );

    const sheetSlideStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: chatSlideX.value }],
    }));

    const backdropScrimStyle = useAnimatedStyle(
      () => ({
        opacity: interpolate(
          chatSlideX.value,
          [0, Math.max(screenWidth, 1)],
          [0.1, 0],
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
        ]}
      >
        {isTransitioning && (
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.slideScrim, backdropScrimStyle]}
          />
        )}

        <GestureDetector gesture={edgeSwipeGesture}>
          <Animated.View
            style={[
              styles.slidingSheet,
              isOpen && styles.slidingSheetShadow,
              sheetSlideStyle,
            ]}
          >
            <ChatThreadCanvas
              threadId={threadId}
              isOpen={isOpen}
              openSeq={openSeq}
              slideSettled={slideSettled}
              isExiting={isExiting}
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
      shadowOpacity: 0.14,
      shadowRadius: 14,
    },
    default: {
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: 'rgba(15, 23, 42, 0.14)',
    },
  }),
});
