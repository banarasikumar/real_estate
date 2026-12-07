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
  Extrapolation,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import ChatThreadCanvas from './ChatThreadCanvas';
import {
  finishCloseWarmChat,
  markWarmChatClosing,
  useChatOverlayState,
} from '../../services/chatOverlayController';
import { notifyChatPrefsChange } from '../../services/chatThreadCache';
import { SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { perfMark } from '../../utils/perfTrace';

const INITIAL_SCREEN_WIDTH = Dimensions.get('window').width;

export interface PersistentChatOverlayProps {
  isParentFocusedRef: React.MutableRefObject<boolean>;
  chatSlideX: SharedValue<number>;
}

/**
 * Hosts the single pre-warmed `ChatThreadCanvas` inside `TabsLayout`.
 * - Remains dormant (`null`) until user first enters Messages or opens a thread.
 * - On `onPressIn`, target thread data is pre-bound off-screen before finger lift.
 * - Drives Sheet + Scrim + TabsLayout Inbox Parallax from one shared `chatSlideX`
 *   value at native 60/120Hz with zero React re-renders during motion.
 */
export const PersistentChatOverlay: React.FC<PersistentChatOverlayProps> = React.memo(
  function PersistentChatOverlay({ isParentFocusedRef, chatSlideX }) {
    const { isWarm, isOpen, threadId, openSeq } = useChatOverlayState();
    const { width: screenWidth } = useWindowDimensions();
    const effectiveWidth = Math.max(screenWidth, INITIAL_SCREEN_WIDTH);
    const screenWidthRef = useRef(effectiveWidth);
    screenWidthRef.current = effectiveWidth;

    const screenWidthSV = useSharedValue(effectiveWidth);
    useEffect(() => {
      screenWidthSV.value = Math.max(screenWidth, INITIAL_SCREEN_WIDTH);
    }, [screenWidth, screenWidthSV]);

    const isOpenRef = useRef(isOpen);
    isOpenRef.current = isOpen;
    const isClosingRef = useRef(false);
    const prevOpenSeqRef = useRef(0);
    const prevThreadIdRef = useRef<string | null>(null);
    const closeSeqRef = useRef(0);
    const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const backInterceptRef = useRef<(() => boolean) | null>(null);

    const [settledSeq, setSettledSeq] = useState(0);
    const slideSettled = isOpen && settledSeq === openSeq;

    const isClosingSV = useSharedValue(0);
    const isExitingSV = useSharedValue(0);
    const swipeDisabledSV = useSharedValue(0);
    const closeSeqSV = useSharedValue(0);

    const markOpenSettled = useCallback((seq: number) => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (prevOpenSeqRef.current !== seq) return;
      setSettledSeq(seq);
      perfMark('slide-in done');
    }, []);

    const dismissKeyboardOnDrag = useCallback(() => {
      Keyboard.dismiss();
    }, []);

    const completeClose = useCallback(
      (seq?: number) => {
        if (!isClosingRef.current) return;
        if (seq !== undefined && closeSeqRef.current !== seq) return;
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
        isClosingRef.current = false;
        isClosingSV.value = 0;
        isExitingSV.value = 0;
        cancelAnimation(chatSlideX);
        chatSlideX.value = screenWidthRef.current + 16;
        Keyboard.dismiss();
        finishCloseWarmChat();
        requestAnimationFrame(() => {
          notifyChatPrefsChange();
        });
      },
      [chatSlideX, isClosingSV, isExitingSV]
    );

    const armCloseSafetyTimer = useCallback(
      (seq: number) => {
        if (seq < closeSeqRef.current) return;
        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
        }
        closeSeqRef.current = seq;
        isClosingRef.current = true;
        markWarmChatClosing(true);
        closeTimerRef.current = setTimeout(() => {
          completeClose(seq);
        }, 380);
      },
      [completeClose]
    );

    useAnimatedReaction(
      () =>
        isClosingSV.value === 1 && chatSlideX.value >= screenWidthSV.value - 1
          ? closeSeqSV.value
          : 0,
      (seq, prev) => {
        if (seq > 0 && seq !== prev) {
          runOnJS(completeClose)(seq);
        }
      },
      [isClosingSV, chatSlideX, screenWidthSV, closeSeqSV, completeClose]
    );

    // Park off-screen cleanly when closed
    useEffect(() => {
      if (!isOpen) {
        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
        isClosingRef.current = false;
        isClosingSV.value = 0;
        isExitingSV.value = 0;
        markWarmChatClosing(false);
        cancelAnimation(chatSlideX);
        chatSlideX.value = screenWidthRef.current + 16;
      }
    }, [isOpen, screenWidth, chatSlideX, isClosingSV, isExitingSV]);

    // Trigger 60/120Hz critically damped spring open whenever openSeq increments
    useEffect(() => {
      if (!isOpen) return;
      if (prevOpenSeqRef.current === openSeq) return;
      const wasClosingSameThread =
        isClosingRef.current &&
        prevThreadIdRef.current === threadId &&
        chatSlideX.value < screenWidthRef.current - 4;

      prevOpenSeqRef.current = openSeq;
      prevThreadIdRef.current = threadId;
      closeSeqRef.current += 1;
      closeSeqSV.value = closeSeqRef.current;

      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      isClosingRef.current = false;
      isClosingSV.value = 0;
      isExitingSV.value = 0;
      markWarmChatClosing(false);

      const activeSeq = openSeq;
      settleTimerRef.current = setTimeout(() => {
        markOpenSettled(activeSeq);
      }, 480);

      cancelAnimation(chatSlideX);
      if (!wasClosingSameThread) {
        chatSlideX.value = screenWidthRef.current;
      }

      // Yield 1 animation frame so the pre-bound thread commits at offset 0 before sliding
      const rafId = requestAnimationFrame(() => {
        if (prevOpenSeqRef.current !== activeSeq || isClosingRef.current) return;
        chatSlideX.value = withSpring(0, SPRINGS.iosPush, (finished) => {
          'worklet';
          if (finished) {
            runOnJS(markOpenSettled)(activeSeq);
          }
        });
      });

      return () => {
        cancelAnimationFrame(rafId);
      };
    }, [isOpen, openSeq, threadId, chatSlideX, isClosingSV, isExitingSV, closeSeqSV, markOpenSettled]);

    useEffect(() => {
      return () => {
        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
        }
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
        }
        markWarmChatClosing(false);
        cancelAnimation(chatSlideX);
      };
    }, [chatSlideX]);

    const handleClose = useCallback(() => {
      if (!isOpenRef.current || isClosingRef.current) return;
      const nextSeq = closeSeqRef.current + 1;
      closeSeqRef.current = nextSeq;
      closeSeqSV.value = nextSeq;
      isExitingSV.value = 1;
      isClosingSV.value = 1;
      Keyboard.dismiss();
      armCloseSafetyTimer(nextSeq);

      const targetX = screenWidthRef.current + 16;
      cancelAnimation(chatSlideX);
      chatSlideX.value = withSpring(targetX, SPRINGS.iosPush, (finished) => {
        'worklet';
        if (finished) {
          runOnJS(completeClose)(nextSeq);
        }
      });
    }, [armCloseSafetyTimer, chatSlideX, isClosingSV, isExitingSV, closeSeqSV, completeClose]);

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

    const swipeBackGesture = useMemo(
      () =>
        Gesture.Pan()
          .enabled(isOpen)
          .activeOffsetX(20)
          .failOffsetX(-10)
          .failOffsetY([-12, 12])
          .onStart(() => {
            'worklet';
            if (isClosingSV.value === 1 || swipeDisabledSV.value === 1) return;
            isExitingSV.value = 1;
            runOnJS(dismissKeyboardOnDrag)();
          })
          .onUpdate((e) => {
            'worklet';
            if (isClosingSV.value === 1 || swipeDisabledSV.value === 1) return;
            chatSlideX.value = Math.max(0, e.translationX);
          })
          .onEnd((e) => {
            'worklet';
            if (isClosingSV.value === 1 || swipeDisabledSV.value === 1) return;
            const w = Math.max(screenWidthSV.value, INITIAL_SCREEN_WIDTH);
            const threshold = Math.max(88, w * 0.28);
            if (e.translationX > threshold || (e.velocityX > 550 && e.translationX > 18)) {
              const nextSeq = closeSeqSV.value + 1;
              closeSeqSV.value = nextSeq;
              isClosingSV.value = 1;
              isExitingSV.value = 1;
              const targetX = w + 16;
              runOnJS(triggerSelectionHaptic)();
              runOnJS(armCloseSafetyTimer)(nextSeq);
              chatSlideX.value = withSpring(
                targetX,
                { ...SPRINGS.iosPush, velocity: Math.max(0, e.velocityX) },
                (finished) => {
                  'worklet';
                  if (finished) {
                    runOnJS(completeClose)(nextSeq);
                  }
                }
              );
            } else {
              isExitingSV.value = 0;
              chatSlideX.value = withSpring(0, {
                ...SPRINGS.iosPush,
                velocity: e.velocityX,
              });
            }
          })
          .onFinalize(() => {
            'worklet';
            if (isClosingSV.value === 0 && chatSlideX.value > 0) {
              isExitingSV.value = 0;
              chatSlideX.value = withSpring(0, SPRINGS.iosPush);
            }
          }),
      [
        isOpen,
        screenWidthSV,
        chatSlideX,
        isClosingSV,
        isExitingSV,
        swipeDisabledSV,
        closeSeqSV,
        dismissKeyboardOnDrag,
        armCloseSafetyTimer,
        completeClose,
      ]
    );

    const sheetSlideStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: chatSlideX.value }],
    }));

    const backdropScrimStyle = useAnimatedStyle(() => ({
      opacity: interpolate(
        chatSlideX.value,
        [0, Math.max(screenWidthSV.value, 1)],
        [0.16, 0],
        Extrapolation.CLAMP
      ),
    }));

    if (!isWarm) {
      return null;
    }

    return (
      <View
        pointerEvents={isOpen ? 'box-none' : 'none'}
        accessibilityElementsHidden={!isOpen}
        importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
        style={[StyleSheet.absoluteFill, styles.overlayHost]}
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.slideScrim, backdropScrimStyle]}
        />

        <GestureDetector gesture={swipeBackGesture}>
          <Animated.View
            style={[
              styles.slidingSheet,
              styles.slidingSheetShadow,
              sheetSlideStyle,
            ]}
          >
            <ChatThreadCanvas
              threadId={threadId}
              isOpen={isOpen}
              openSeq={openSeq}
              slideSettled={slideSettled}
              isExitingSV={isExitingSV}
              swipeDisabledSV={swipeDisabledSV}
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
