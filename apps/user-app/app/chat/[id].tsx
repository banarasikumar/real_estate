import React, {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
  Dimensions,
  Keyboard,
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
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import {
  useAuth,
  getConversationById,
  getConversationMessagesPage,
  type ChatMessage,
  type Conversation,
} from '@repo/api';
import ChatFluidShell from '../../components/chat/ChatFluidShell';
import type { ChatThreadBodyProps } from '../../components/chat/ChatThreadBody';
import { CHAT_THEMES, type ChatThemeId } from '../../components/chat/chatThemes';
import {
  getChatMessages,
  getChatThread,
  getChatThreadHasMore,
  primeChatMessages,
  primeChatThread,
} from '../../services/chatThreadCache';
import { getChatThemePreference } from '../../utils/localPersistence';
import { SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { perfMark } from '../../utils/perfTrace';
import { popRouteSync } from '../../utils/navigation';

const INITIAL_SCREEN_WIDTH = Dimensions.get('window').width;
const INITIAL_FETCH_LIMIT = 25;
const BODY_MOUNT_DELAY_MS = 190;

let cachedBodyComponent: React.ComponentType<ChatThreadBodyProps> | null = null;
function loadChatThreadBody(): React.ComponentType<ChatThreadBodyProps> {
  if (!cachedBodyComponent) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedBodyComponent = require('../../components/chat/ChatThreadBody').default;
  }
  return cachedBodyComponent!;
}

export default function ChatThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const threadId = Array.isArray(id) ? id[0] : id;

  const router = useRouter();
  const navigation = useNavigation();
  const { width: screenWidth } = useWindowDimensions();
  const { user } = useAuth();

  const [themeId, setThemeId] = useState<ChatThemeId>(() => getChatThemePreference());
  const [thread, setThread] = useState<Conversation | null>(
    () => getChatThread(threadId) || null
  );
  const [previewMessages, setPreviewMessages] = useState<ChatMessage[]>(
    () => getChatMessages(threadId) || []
  );
  const [initialHasMore, setInitialHasMore] = useState<boolean>(
    () => getChatThreadHasMore(threadId) ?? false
  );
  const [loadingColdMessages, setLoadingColdMessages] = useState<boolean>(
    () => getChatMessages(threadId) === undefined
  );

  const [shouldMountBody, setShouldMountBody] = useState(false);
  const [showShell, setShowShell] = useState(true);
  const [isFadingShell, setIsFadingShell] = useState(false);

  const isMountedRef = useRef(true);
  const isClosingRef = useRef(false);
  const hasFadedShellRef = useRef(false);
  const firstCommitMarkedRef = useRef(false);
  const backInterceptRef = useRef<(() => boolean) | null>(null);

  const initialGlideOffset = Math.min(44, Math.max(24, INITIAL_SCREEN_WIDTH * 0.12));
  const enterX = useSharedValue(initialGlideOffset);
  const enterOpacity = useSharedValue(0.9);
  const dragX = useSharedValue(0);
  const sheetOpacity = useSharedValue(1);
  const shellOpacity = useSharedValue(1);
  const isClosingSV = useSharedValue(0);

  const theme = CHAT_THEMES[themeId] || CHAT_THEMES.atelier;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cancelAnimation(enterX);
      cancelAnimation(enterOpacity);
      cancelAnimation(dragX);
      cancelAnimation(sheetOpacity);
      cancelAnimation(shellOpacity);
    };
  }, [enterX, enterOpacity, dragX, sheetOpacity, shellOpacity]);

  // Reset per-thread state & start Frame-1 UI-thread glide + deferred body mount
  useLayoutEffect(() => {
    const cachedThread = getChatThread(threadId) || null;
    const cachedMsgs = getChatMessages(threadId);
    const cachedMore = getChatThreadHasMore(threadId) ?? false;

    setThread(cachedThread);
    setPreviewMessages(cachedMsgs || []);
    setInitialHasMore(cachedMore);
    setLoadingColdMessages(cachedMsgs === undefined);
    setShouldMountBody(false);
    setShowShell(true);
    setIsFadingShell(false);
    hasFadedShellRef.current = false;
    isClosingRef.current = false;
    isClosingSV.value = 0;

    cancelAnimation(enterX);
    cancelAnimation(enterOpacity);
    cancelAnimation(dragX);
    cancelAnimation(sheetOpacity);
    cancelAnimation(shellOpacity);

    const startOffset = Math.min(44, Math.max(24, screenWidth * 0.12));
    enterX.value = startOffset;
    enterOpacity.value = 0.9;
    dragX.value = 0;
    sheetOpacity.value = 1;
    shellOpacity.value = 1;

    if (!firstCommitMarkedRef.current) {
      firstCommitMarkedRef.current = true;
      perfMark('chat first commit');
    }

    let cancelled = false;
    let bodyTimer: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      if (cancelled || !isMountedRef.current) return;

      enterX.value = withTiming(
        0,
        { duration: 185, easing: Easing.out(Easing.cubic) },
        (finished) => {
          'worklet';
          if (finished) {
            runOnJS(perfMark)('entrance done');
          }
        }
      );
      enterOpacity.value = withTiming(1, {
        duration: 145,
        easing: Easing.out(Easing.cubic),
      });

      bodyTimer = setTimeout(() => {
        if (cancelled || !isMountedRef.current) return;
        startTransition(() => {
          setShouldMountBody(true);
        });
      }, BODY_MOUNT_DELAY_MS);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (bodyTimer !== null) {
        clearTimeout(bodyTimer);
      }
    };
  }, [threadId, screenWidth, enterX, enterOpacity, dragX, sheetOpacity, shellOpacity, isClosingSV]);

  // Parallel cold hydration on Frame 1 when thread or messages aren't cached yet
  useEffect(() => {
    if (!threadId || !user?.id) {
      setLoadingColdMessages(false);
      return;
    }

    let active = true;
    const needThread = !getChatThread(threadId);
    const needMsgs = getChatMessages(threadId) === undefined;

    if (!needThread && !needMsgs) {
      setLoadingColdMessages(false);
      return;
    }

    if (needThread) {
      getConversationById(threadId)
        .then((found) => {
          if (!active || !found) return;
          primeChatThread(found);
          setThread((prev) => prev || found);
        })
        .catch(() => undefined);
    }

    if (needMsgs) {
      getConversationMessagesPage(threadId, { limit: INITIAL_FETCH_LIMIT })
        .then((page) => {
          if (!active) return;
          const unique = Array.from(new Map((page.messages || []).map((m) => [m.id, m])).values());
          const mapped: ChatMessage[] = unique.map((m) => ({
            ...m,
            status: m.status || (m.delivered_at ? ('delivered' as const) : ('sent' as const)),
          }));
          primeChatMessages(threadId, mapped, page.hasMore);
          setInitialHasMore(page.hasMore);
          setPreviewMessages(mapped);
          setLoadingColdMessages(false);
        })
        .catch(() => {
          if (active) setLoadingColdMessages(false);
        });
    }

    return () => {
      active = false;
    };
  }, [threadId, user?.id]);

  const handleShellDismissed = useCallback(() => {
    if (isMountedRef.current) {
      setShowShell(false);
    }
  }, []);

  const handleBodyReady = useCallback(() => {
    if (hasFadedShellRef.current || !isMountedRef.current) return;
    hasFadedShellRef.current = true;
    setIsFadingShell(true);

    requestAnimationFrame(() => {
      if (!isMountedRef.current) return;
      shellOpacity.value = withTiming(
        0,
        { duration: 140, easing: Easing.out(Easing.cubic) },
        (finished) => {
          'worklet';
          if (finished) {
            runOnJS(handleShellDismissed)();
          }
        }
      );
    });
  }, [shellOpacity, handleShellDismissed]);

  const finishPop = useCallback(() => {
    popRouteSync(navigation, router);
  }, [navigation, router]);

  const dismissKeyboardOnBack = useCallback(() => {
    Keyboard.dismiss();
  }, []);

  const handleGoBack = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    isClosingSV.value = 1;
    triggerSelectionHaptic();
    Keyboard.dismiss();

    const exitDistance = Math.max(84, screenWidth * 0.24);
    dragX.value = withTiming(exitDistance, {
      duration: 135,
      easing: Easing.out(Easing.cubic),
    });
    sheetOpacity.value = withTiming(
      0,
      { duration: 125, easing: Easing.out(Easing.cubic) },
      (finished) => {
        'worklet';
        if (finished) {
          runOnJS(finishPop)();
        }
      }
    );
  }, [isClosingSV, screenWidth, dragX, sheetOpacity, finishPop]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!navigation.isFocused()) {
        return false;
      }
      if (backInterceptRef.current?.()) {
        return true;
      }
      handleGoBack();
      return true;
    });
    return () => sub.remove();
  }, [navigation, handleGoBack]);

  // Left-edge iOS swipe-back gesture (26px left bezel hit zone so scrolling & drawer never conflict)
  const edgeSwipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .hitSlop({ left: 0, width: 26 })
        .activeOffsetX([12, 999])
        .failOffsetX(-10)
        .failOffsetY([-14, 14])
        .onUpdate((e) => {
          'worklet';
          if (isClosingSV.value === 1) return;
          dragX.value = Math.max(0, e.translationX);
        })
        .onEnd((e) => {
          'worklet';
          if (isClosingSV.value === 1) return;
          const threshold = Math.max(84, screenWidth * 0.26);
          if (e.translationX > threshold || e.velocityX > 650) {
            isClosingSV.value = 1;
            runOnJS(triggerSelectionHaptic)();
            runOnJS(dismissKeyboardOnBack)();
            dragX.value = withTiming(Math.max(screenWidth * 0.48, 160), {
              duration: 130,
              easing: Easing.out(Easing.cubic),
            });
            sheetOpacity.value = withTiming(
              0,
              { duration: 120, easing: Easing.out(Easing.cubic) },
              (finished) => {
                'worklet';
                if (finished) {
                  runOnJS(finishPop)();
                }
              }
            );
          } else {
            dragX.value = withSpring(0, SPRINGS.snappy);
          }
        }),
    [screenWidth, dragX, sheetOpacity, isClosingSV, finishPop, dismissKeyboardOnBack]
  );

  const sheetAnimStyle = useAnimatedStyle(() => {
    const dragFade = interpolate(
      dragX.value,
      [0, Math.max(screenWidth * 0.9, 1)],
      [1, 0.35],
      Extrapolation.CLAMP
    );
    return {
      opacity: enterOpacity.value * sheetOpacity.value * dragFade,
      transform: [{ translateX: enterX.value + dragX.value }],
    };
  }, [screenWidth]);

  const swipeDepthStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      dragX.value,
      [0, Math.max(screenWidth * 0.45, 1)],
      [0, 0.14],
      Extrapolation.CLAMP
    ),
  }), [screenWidth]);

  const shellOverlayStyle = useAnimatedStyle(() => ({
    opacity: shellOpacity.value,
  }));

  const ChatBodyComponent = shouldMountBody ? loadChatThreadBody() : null;

  return (
    <GestureDetector gesture={edgeSwipeGesture}>
      <View style={[styles.root, { backgroundColor: theme.canvasBg }]}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.swipeDepthVeil, swipeDepthStyle]}
        />

        <Animated.View style={[styles.sheetLayer, sheetAnimStyle]}>
          {ChatBodyComponent && threadId && (
            <View style={styles.bodyLayer}>
              <ChatBodyComponent
                key={threadId}
                threadId={threadId}
                initialThread={thread}
                initialMessages={previewMessages}
                initialHasFetched={!loadingColdMessages}
                initialHasMore={initialHasMore}
                themeId={themeId}
                onThemeChange={setThemeId}
                onRequestClose={handleGoBack}
                onBodyReady={handleBodyReady}
                backInterceptRef={backInterceptRef}
              />
            </View>
          )}

          {showShell && (
            <Animated.View
              pointerEvents={isFadingShell ? 'none' : 'auto'}
              style={[StyleSheet.absoluteFill, styles.shellOverlay, shellOverlayStyle]}
            >
              <ChatFluidShell
                thread={thread}
                currentUserId={user?.id}
                messages={previewMessages}
                isLoadingMessages={loadingColdMessages}
                themeId={themeId}
                onBack={handleGoBack}
              />
            </Animated.View>
          )}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  swipeDepthVeil: {
    backgroundColor: '#0f172a',
  },
  sheetLayer: {
    flex: 1,
  },
  bodyLayer: {
    flex: 1,
  },
  shellOverlay: {
    zIndex: 50,
  },
});
