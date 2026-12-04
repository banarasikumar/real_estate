import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ComponentRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  RefreshControl,
  ActivityIndicator,
  Alert,
  StatusBar,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Extrapolation,
  cancelAnimation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useAuth,
  getUserConversations,
  getConversationMessages,
  sendChatMessage,
  subscribeToConversationMessages,
  subscribeToUserConversations,
  markConversationMessagesAsRead,
  markMessagesAsDelivered,
  getConversationUnreadCounts,
  uploadChatAttachment,
  getSignedChatAttachmentUrls,
  deleteChatAttachment,
  getMessageAttachments,
  deriveMessageType,
  formatMessagePreview,
  collectChatAttachmentPaths,
  CHAT_ATTACHMENT_LIMITS,
  type Conversation,
  type ChatMessage,
  type ChatAttachment,
} from '@repo/api';
import { MessageStatusTicks } from '../../components/MessageStatusTicks';
import { useNotification } from '../../context/NotificationContext';
import {
  type StagedChatAttachment,
  pickChatImages,
  pickChatDocuments,
} from '../../components/chat/chatMediaUtils';
import ChatAttachmentSheet from '../../components/chat/ChatAttachmentSheet';
import ChatWallpaper from '../../components/chat/ChatWallpaper';
import StagedAttachmentsTray from '../../components/chat/StagedAttachmentsTray';
import VoiceNoteRecorderBar from '../../components/chat/VoiceNoteRecorderBar';
import ChatMediaBubble, { type LightboxImage } from '../../components/chat/ChatMediaBubble';
import ChatImageLightboxModal from '../../components/chat/ChatImageLightboxModal';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';
import { MessagesSkeleton } from '../../components/navigation/TabSkeletons';
import {
  FloatingCollapsibleHeader,
  HEADER_EXPANDED_HEIGHT,
} from '../../components/ui/FloatingCollapsibleHeader';
import { TactilePressable } from '../../components/ui/TactilePressable';
import { AuthSheetModal } from '../../components/auth/AuthSheetModal';
import { COLORS, RADII, SHADOWS, SPRINGS } from '../../theme/tokens';
import { formatINRCompact } from '../../utils/currency';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
import { jumpToTabSync, openPropertyInstant } from '../../utils/navigation';

type FilterType = 'ALL' | 'UNREAD';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=180&q=80';
const DEFAULT_PROP_THUMB =
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=240&q=80';

const QUICK_REPLIES = [
  'Schedule a private tour',
  'Share floor plan',
  'Is the price negotiable?',
  'Parking & maintenance?',
] as const;

const GROUP_WINDOW_MS = 5 * 60 * 1000;

function stripEmojiGlyphs(input: string): string {
  return input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatInboxTime(dateStr?: string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m`;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);

  if (date >= startOfToday) {
    const diffHours = Math.floor(diffMins / 60);
    return `${diffHours}h`;
  }
  if (date >= startOfYesterday) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function getDateDayKey(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatChatDateLabel(dateStr?: string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);

  if (date >= startOfToday) return 'Today';
  if (date >= startOfYesterday) return 'Yesterday';
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function getMediaPreviewMeta(lastMessage?: string | null): {
  icon: keyof typeof Ionicons.glyphMap | null;
  text: string;
} {
  const raw = (lastMessage || '').trim();
  if (!raw) {
    return { icon: null, text: 'Conversation started' };
  }

  const lower = raw.toLowerCase();
  const cleaned = stripEmojiGlyphs(raw);

  if (raw.includes('📷') || lower.startsWith('photo') || /\b\d+\s+photos?\b/.test(lower)) {
    return { icon: 'camera-outline', text: cleaned || 'Photo' };
  }
  if (raw.includes('🎤') || lower.includes('voice note') || lower.includes('audio')) {
    return { icon: 'mic-outline', text: cleaned || 'Voice note' };
  }
  if (
    raw.includes('📄') ||
    raw.includes('📎') ||
    lower.includes('document') ||
    lower.endsWith('.pdf')
  ) {
    return { icon: 'document-text-outline', text: cleaned || 'Document' };
  }

  return { icon: null, text: cleaned || raw };
}

interface AnimatedMessageRowProps {
  shouldAnimate: boolean;
  children: React.ReactNode;
}

const AnimatedMessageRow: React.FC<AnimatedMessageRowProps> = ({
  shouldAnimate,
  children,
}) => {
  const opacity = useSharedValue(shouldAnimate ? 0 : 1);
  const translateY = useSharedValue(shouldAnimate ? 12 : 0);
  const scale = useSharedValue(shouldAnimate ? 0.95 : 1);

  useEffect(() => {
    if (!shouldAnimate) return;
    opacity.value = withTiming(1, { duration: 160 });
    translateY.value = withSpring(0, SPRINGS.snappy);
    scale.value = withSpring(1, SPRINGS.snappy);
    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      cancelAnimation(scale);
    };
  }, [shouldAnimate, opacity, translateY, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  if (!shouldAnimate) {
    return <>{children}</>;
  }

  return <Animated.View style={animStyle}>{children}</Animated.View>;
};

const MessagesScreenContent = React.memo(function MessagesScreenContent() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { refreshCounts } = useNotification();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [threads, setThreads] = useState<Conversation[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [selectedThread, setSelectedThread] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingThreads, setLoadingThreads] = useState<boolean>(Boolean(user?.id));
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Auth modal for signed-out concierge showcase
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');

  // Rich media chat state
  const [stagedAttachments, setStagedAttachments] = useState<StagedChatAttachment[]>([]);
  const [attachmentSheetVisible, setAttachmentSheetVisible] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [processingMedia, setProcessingMedia] = useState(false);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    visible: boolean;
    images: LightboxImage[];
    initialIndex: number;
  }>({ visible: false, images: [], initialIndex: 0 });
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  const retryPayloadMapRef = useRef<
    Map<string, { staged?: StagedChatAttachment[]; uploaded?: ChatAttachment[] }>
  >(new Map());
  const liveAnimatedMsgIdsRef = useRef<Set<string>>(new Set());
  const chatScrollViewRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const inboxScrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollY = useSharedValue(0);
  const attachRotate = useSharedValue(0);
  const composerActionScale = useSharedValue(1);
  const propertyCardProgress = useSharedValue(1);
  const lastChatScrollY = useSharedValue(0);
  const isDraggingChat = useSharedValue(0);

  const hasComposerContent = Boolean(
    replyText.trim().length > 0 || stagedAttachments.length > 0
  );

  useEffect(() => {
    attachRotate.value = withSpring(attachmentSheetVisible ? 45 : 0, SPRINGS.snappy);
  }, [attachmentSheetVisible, attachRotate]);

  useEffect(() => {
    composerActionScale.value = 0.84;
    composerActionScale.value = withSpring(1, SPRINGS.snappy);
  }, [hasComposerContent, composerActionScale]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimation(scrollY);
      cancelAnimation(attachRotate);
      cancelAnimation(composerActionScale);
      cancelAnimation(propertyCardProgress);
      cancelAnimation(lastChatScrollY);
      cancelAnimation(isDraggingChat);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
    };
  }, [
    scrollY,
    attachRotate,
    composerActionScale,
    propertyCardProgress,
    lastChatScrollY,
    isDraggingChat,
  ]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const chatScrollHandler = useAnimatedScrollHandler({
    onBeginDrag: (event) => {
      isDraggingChat.value = 1;
      lastChatScrollY.value = event.contentOffset.y;
    },
    onScroll: (event) => {
      if (isDraggingChat.value !== 1) return;
      const y = event.contentOffset.y;
      const dy = y - lastChatScrollY.value;

      if (dy > 6 && y > 24) {
        propertyCardProgress.value = withTiming(0, { duration: 220 });
      } else if (dy < -6 || y <= 10) {
        propertyCardProgress.value = withTiming(1, { duration: 220 });
      }
      lastChatScrollY.value = y;
    },
    onEndDrag: () => {
      isDraggingChat.value = 0;
    },
  });

  const attachPlusStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${attachRotate.value}deg` }],
  }));

  const composerActionAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: composerActionScale.value }],
  }));

  const propertyCardAnimStyle = useAnimatedStyle(() => ({
    height: interpolate(propertyCardProgress.value, [0, 1], [0, 74], Extrapolation.CLAMP),
    opacity: interpolate(propertyCardProgress.value, [0, 0.35, 1], [0, 0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(propertyCardProgress.value, [0, 1], [-8, 0], Extrapolation.CLAMP) },
    ],
  }));

  const headerChevronAnimStyle = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: `${interpolate(propertyCardProgress.value, [0, 1], [0, 180], Extrapolation.CLAMP)}deg`,
      },
    ],
  }));

  const scheduleScrollToEnd = useCallback((delayMs = 80) => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      scrollTimerRef.current = null;
      (chatScrollViewRef.current as any)?.scrollToEnd?.({ animated: true });
    }, delayMs);
  }, []);

  const hydrateSignedUrls = useCallback(async (msgs: ChatMessage[]) => {
    const paths = collectChatAttachmentPaths(msgs);
    if (paths.length === 0) return;
    const map = await getSignedChatAttachmentUrls(paths);
    if (Object.keys(map).length > 0) {
      setSignedUrls((prev) => ({ ...prev, ...map }));
    }
  }, []);

  const loadConversations = useCallback(async () => {
    if (!user?.id) {
      setThreads([]);
      setUnreadCounts({});
      setLoadingThreads(false);
      setRefreshing(false);
      return;
    }

    try {
      const [convsData, unreadsData] = await Promise.all([
        getUserConversations(user.id),
        getConversationUnreadCounts(user.id),
      ]);
      setThreads(convsData || []);
      setUnreadCounts(unreadsData || {});
    } catch (err) {
      console.error('[Messages] Error loading conversations:', err);
    } finally {
      setLoadingThreads(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadConversations();

    if (user?.id) {
      const unsub = subscribeToUserConversations(user.id, () => {
        loadConversations();
      });
      return () => unsub();
    }
  }, [loadConversations, user?.id]);

  useEffect(() => {
    if (!selectedThread?.id || !user?.id) {
      setMessages([]);
      liveAnimatedMsgIdsRef.current.clear();
      return;
    }

    let isMounted = true;
    liveAnimatedMsgIdsRef.current.clear();
    setLoadingMessages(true);

    markMessagesAsDelivered(selectedThread.id, user.id).catch(console.error);
    markConversationMessagesAsRead(selectedThread.id, user.id)
      .then(() => {
        if (isMounted) {
          setUnreadCounts((prev) => ({ ...prev, [selectedThread.id]: 0 }));
          refreshCounts();
        }
      })
      .catch((err) => console.error('[Messages] Error marking read:', err));

    getConversationMessages(selectedThread.id)
      .then((data) => {
        if (isMounted) {
          const unique = Array.from(new Map((data || []).map((m) => [m.id, m])).values());
          const mapped = unique.map((m) => ({
            ...m,
            status: m.status || (m.delivered_at ? ('delivered' as const) : ('sent' as const)),
          }));
          setMessages(mapped);
          setLoadingMessages(false);
          hydrateSignedUrls(mapped).catch(console.error);
          scheduleScrollToEnd(110);
        }
      })
      .catch((err) => {
        console.error('[Messages] Error loading messages:', err);
        if (isMounted) setLoadingMessages(false);
      });

    const unsubscribe = subscribeToConversationMessages(
      selectedThread.id,
      (newMsg) => {
        if (isMounted) {
          if (getMessageAttachments(newMsg).length > 0) {
            hydrateSignedUrls([newMsg]).catch(console.error);
          }

          if (newMsg.sender_id !== user.id) {
            markMessagesAsDelivered(selectedThread.id, user.id).catch(console.error);
            markConversationMessagesAsRead(selectedThread.id, user.id)
              .then(() => {
                setUnreadCounts((prev) => ({ ...prev, [selectedThread.id]: 0 }));
                refreshCounts();
              })
              .catch((err) => console.error('[Messages] Error marking incoming read:', err));
          }

          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;

            const optIdx = prev.findIndex(
              (m) =>
                Boolean(
                  m.client_temp_id &&
                    newMsg.client_temp_id &&
                    m.client_temp_id === newMsg.client_temp_id
                ) ||
                ((m.id.startsWith('temp_') || m.id.startsWith('temp-')) &&
                  m.sender_id === newMsg.sender_id &&
                  m.text === newMsg.text &&
                  getMessageAttachments(m).length === getMessageAttachments(newMsg).length)
            );
            if (optIdx !== -1) {
              const updated = [...prev];
              updated[optIdx] = {
                ...newMsg,
                status: newMsg.delivered_at ? 'delivered' : 'sent',
              };
              return updated;
            }

            liveAnimatedMsgIdsRef.current.add(newMsg.id);
            return [
              ...prev,
              {
                ...newMsg,
                status:
                  newMsg.sender_id === user.id
                    ? newMsg.delivered_at
                      ? 'delivered'
                      : 'sent'
                    : undefined,
              },
            ];
          });

          scheduleScrollToEnd(60);
        }
      },
      (updatedMsg) => {
        if (isMounted) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === updatedMsg.id
                ? {
                    ...m,
                    ...updatedMsg,
                    status: updatedMsg.delivered_at
                      ? ('delivered' as const)
                      : updatedMsg.status || m.status || 'sent',
                  }
                : m
            )
          );
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [selectedThread?.id, user?.id, refreshCounts, hydrateSignedUrls, scheduleScrollToEnd]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadConversations();
  }, [loadConversations]);

  const handleScrollToTop = useCallback(() => {
    triggerSelectionHaptic();
    (inboxScrollRef.current as any)?.scrollTo?.({ y: 0, animated: true });
  }, []);

  const handleOpenThread = useCallback(
    async (thread: Conversation) => {
      propertyCardProgress.value = 1;
      setSelectedThread(thread);
      setStagedAttachments([]);
      setIsRecordingVoice(false);
      setActiveAudioId(null);
      setChatModalVisible(true);

      if (user?.id) {
        try {
          markMessagesAsDelivered(thread.id, user.id).catch(console.error);
          await markConversationMessagesAsRead(thread.id, user.id);
          setUnreadCounts((prev) => ({ ...prev, [thread.id]: 0 }));
          refreshCounts();
        } catch (err) {
          console.error('[Messages] Error marking thread read:', err);
        }
      }
    },
    [user?.id, refreshCounts, propertyCardProgress]
  );

  const handleCloseChatModal = useCallback(() => {
    Keyboard.dismiss();
    setIsKeyboardOpen(false);
    setAttachmentSheetVisible(false);
    setChatModalVisible(false);
  }, []);

  const handleTogglePropertyCard = useCallback(() => {
    triggerSelectionHaptic();
    propertyCardProgress.value = withTiming(propertyCardProgress.value > 0.5 ? 0 : 1, {
      duration: 220,
    });
  }, [propertyCardProgress]);

  const handleOpenListingFromChat = useCallback(() => {
    if (!selectedThread?.property_id || navLockRef.current) return;
    navLockRef.current = true;
    if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
    navLockTimerRef.current = setTimeout(() => {
      navLockRef.current = false;
      navLockTimerRef.current = null;
    }, 450);

    triggerSelectionHaptic();
    Keyboard.dismiss();
    setIsKeyboardOpen(false);
    setAttachmentSheetVisible(false);
    setChatModalVisible(false);
    openPropertyInstant(
      navigation,
      router,
      selectedThread.properties || { id: selectedThread.property_id }
    );
  }, [selectedThread, navigation, router]);

  const toOptimisticAttachments = (staged: StagedChatAttachment[]): ChatAttachment[] =>
    staged.map((s) => ({
      id: s.localId,
      type: s.type,
      storage_path: '',
      thumbnail_path: null,
      file_name: s.fileName,
      mime_type: s.mimeType,
      size_bytes: s.sizeBytes,
      width: s.width ?? null,
      height: s.height ?? null,
      duration_ms: s.durationMs ?? null,
      waveform: s.waveform ?? null,
      local_preview_uri: s.localUri,
    }));

  const uploadStagedBatch = async (
    convId: string,
    staged: StagedChatAttachment[]
  ): Promise<ChatAttachment[]> => {
    const uploaded: ChatAttachment[] = [];
    try {
      for (const item of staged) {
        const res = await uploadChatAttachment({
          conversationId: convId,
          type: item.type,
          fileName: item.fileName,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
          body: item.arrayBuffer,
          thumbnailBody: item.thumbnailArrayBuffer,
          thumbnailMimeType: item.thumbnailArrayBuffer ? 'image/jpeg' : undefined,
          width: item.width,
          height: item.height,
          durationMs: item.durationMs,
          waveform: item.waveform,
        });
        if (!res.success || !res.attachment) {
          throw new Error(
            typeof res.error === 'string'
              ? res.error
              : res.error?.message || `Failed to upload ${item.fileName}`
          );
        }
        uploaded.push({ ...res.attachment, local_preview_uri: item.localUri });
      }
      return uploaded;
    } catch (err) {
      for (const partial of uploaded) {
        deleteChatAttachment(partial.storage_path, partial.thumbnail_path).catch(() => undefined);
      }
      throw err;
    }
  };

  const handleSendMessage = async (
    overrideStaged?: StagedChatAttachment[],
    overrideText?: string
  ) => {
    const activeStaged = overrideStaged || stagedAttachments;
    const text =
      overrideText !== undefined
        ? overrideText.trim()
        : overrideStaged
          ? ''
          : replyText.trim();
    if ((!text && activeStaged.length === 0) || !selectedThread?.id || !user?.id || sending) {
      return;
    }

    triggerSelectionHaptic();
    setSending(true);
    if (!overrideStaged && overrideText === undefined) {
      setReplyText('');
      setStagedAttachments([]);
    }

    const clientTempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    liveAnimatedMsgIdsRef.current.add(clientTempId);

    const optimisticAttachments = toOptimisticAttachments(activeStaged);

    const optimisticMsg: ChatMessage = {
      id: clientTempId,
      conversation_id: selectedThread.id,
      sender_id: user.id,
      text,
      message_type: deriveMessageType(optimisticAttachments),
      attachments: optimisticAttachments,
      client_temp_id: clientTempId,
      status: 'sending',
      is_read: false,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    scheduleScrollToEnd(50);

    try {
      let uploadedAttachments: ChatAttachment[] = [];
      if (activeStaged.length > 0) {
        uploadedAttachments = await uploadStagedBatch(selectedThread.id, activeStaged);
        retryPayloadMapRef.current.set(clientTempId, { uploaded: uploadedAttachments });
      }

      const res = await sendChatMessage(selectedThread.id, user.id, text, {
        attachments: uploadedAttachments,
        clientTempId,
      });

      if (res.success && res.data) {
        retryPayloadMapRef.current.delete(clientTempId);
        const realMsg = res.data;
        if (getMessageAttachments(realMsg).length > 0) {
          hydrateSignedUrls([realMsg]).catch(console.error);
        }
        setMessages((prev) => {
          if (prev.some((m) => m.id === realMsg.id)) {
            return prev.filter((m) => m.id !== clientTempId);
          }
          return prev.map((m) =>
            m.id === clientTempId
              ? { ...realMsg, status: realMsg.delivered_at ? 'delivered' : 'sent' }
              : m
          );
        });
        const preview = formatMessagePreview(text, uploadedAttachments);
        setThreads((prev) =>
          prev.map((t) =>
            t.id === selectedThread.id
              ? { ...t, last_message: preview, last_message_at: new Date().toISOString() }
              : t
          )
        );
      } else {
        if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
          retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' } : m))
        );
      }
    } catch (err) {
      console.error('[Messages] Error sending message:', err);
      if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
        retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' } : m))
      );
    } finally {
      setSending(false);
    }
  };

  const resendMessage = async (failedMsg: ChatMessage) => {
    if (!selectedThread?.id || !user?.id) return;
    triggerSelectionHaptic();

    const tempKey = failedMsg.client_temp_id || failedMsg.id;
    const retryData = retryPayloadMapRef.current.get(tempKey);

    setMessages((prev) =>
      prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'sending' } : m))
    );

    try {
      let uploadedAttachments: ChatAttachment[] = retryData?.uploaded || [];
      if (uploadedAttachments.length === 0 && retryData?.staged && retryData.staged.length > 0) {
        uploadedAttachments = await uploadStagedBatch(selectedThread.id, retryData.staged);
        retryPayloadMapRef.current.set(tempKey, { uploaded: uploadedAttachments });
      }

      const res = await sendChatMessage(selectedThread.id, user.id, failedMsg.text, {
        attachments: uploadedAttachments,
        clientTempId: tempKey,
      });

      if (res.success && res.data) {
        triggerSuccessHaptic();
        retryPayloadMapRef.current.delete(tempKey);
        const realMsg = res.data;
        if (getMessageAttachments(realMsg).length > 0) {
          hydrateSignedUrls([realMsg]).catch(console.error);
        }
        setMessages((prev) => {
          if (prev.some((m) => m.id === realMsg.id)) {
            return prev.filter((m) => m.id !== failedMsg.id);
          }
          return prev.map((m) =>
            m.id === failedMsg.id
              ? { ...realMsg, status: realMsg.delivered_at ? 'delivered' : 'sent' }
              : m
          );
        });

        const preview = formatMessagePreview(failedMsg.text, uploadedAttachments);
        setThreads((prev) =>
          prev.map((t) =>
            t.id === selectedThread.id
              ? { ...t, last_message: preview, last_message_at: new Date().toISOString() }
              : t
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'failed' } : m))
        );
      }
    } catch (err) {
      console.error('[Messages] Error resending message:', err);
      setMessages((prev) =>
        prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'failed' } : m))
      );
    }
  };

  const appendStagedAttachments = (items: StagedChatAttachment[]) => {
    if (!items || items.length === 0) return;
    setStagedAttachments((prev) =>
      [...prev, ...items].slice(0, CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE)
    );
  };

  const handlePickCamera = async () => {
    setProcessingMedia(true);
    try {
      const remaining = CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - stagedAttachments.length;
      const items = await pickChatImages('camera', remaining);
      appendStagedAttachments(items);
    } catch (err: any) {
      Alert.alert('Photo Error', err?.message || 'Unable to process photo.');
    } finally {
      setProcessingMedia(false);
    }
  };

  const handlePickLibrary = async () => {
    setProcessingMedia(true);
    try {
      const remaining = CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - stagedAttachments.length;
      const items = await pickChatImages('library', remaining);
      appendStagedAttachments(items);
    } catch (err: any) {
      Alert.alert('Photo Error', err?.message || 'Unable to process selected photos.');
    } finally {
      setProcessingMedia(false);
    }
  };

  const handlePickDocument = async () => {
    setProcessingMedia(true);
    try {
      const remaining = CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - stagedAttachments.length;
      const items = await pickChatDocuments(remaining);
      appendStagedAttachments(items);
    } catch (err: any) {
      Alert.alert('Document Error', err?.message || 'Unable to attach document.');
    } finally {
      setProcessingMedia(false);
    }
  };

  const handleSendVoiceNote = (voiceStaged: StagedChatAttachment) => {
    setIsRecordingVoice(false);
    handleSendMessage([voiceStaged]);
  };

  const unreadThreadsTotal = useMemo(
    () => threads.filter((t) => (unreadCounts[t.id] || 0) > 0).length,
    [threads, unreadCounts]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((thread) => {
      const unreadCount = unreadCounts[thread.id] || 0;
      if (activeFilter === 'UNREAD' && unreadCount === 0) {
        return false;
      }

      if (!q) return true;

      const isBuyer = thread.buyer_id === user?.id;
      const otherName = isBuyer
        ? thread.owner?.full_name || 'Property Owner'
        : thread.buyer?.full_name || 'Buyer';
      const propTitle = thread.properties?.title || '';
      const lastMsg = thread.last_message || '';

      return (
        otherName.toLowerCase().includes(q) ||
        propTitle.toLowerCase().includes(q) ||
        lastMsg.toLowerCase().includes(q)
      );
    });
  }, [threads, unreadCounts, activeFilter, searchQuery, user?.id]);

  const handleOpenAuth = useCallback((mode: 'login' | 'signup') => {
    triggerSelectionHaptic();
    setAuthModalMode(mode);
    setAuthModalVisible(true);
  }, []);

  // ---------------------------------------------------------------------------
  // Concierge Guest Showcase (Signed-Out Experience)
  // ---------------------------------------------------------------------------
  if (!user) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="dark-content" />

        <FloatingCollapsibleHeader
          scrollY={scrollY}
          title="Messages"
          subtitle="Direct advisor concierge"
          onPressCollapsed={handleScrollToTop}
        />

        <Animated.ScrollView
          ref={inboxScrollRef}
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + HEADER_EXPANDED_HEIGHT + 8,
              paddingBottom: Math.max(insets.bottom, 16) + 84,
              paddingHorizontal: 16,
            },
          ]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={scrollHandler}
        >
          <View style={styles.contentColumn}>
            <View style={styles.guestShowcaseCard}>
              {/* Miniature Floating Concierge Preview */}
              <View style={styles.previewStage}>
                <View style={styles.previewAdvisorRow}>
                  <Image
                    source={{ uri: DEFAULT_AVATAR }}
                    fadeDuration={0}
                    style={styles.previewAvatar}
                  />
                  <View style={styles.previewIncomingBubble}>
                    <Text style={styles.previewIncomingText}>
                      Good afternoon! Private viewing at Worli Sea Face is open at 4 PM.
                    </Text>
                  </View>
                </View>

                <View style={styles.previewOutgoingRow}>
                  <LinearGradient
                    colors={['#f43f5e', '#e11d48', '#be123c']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.previewOutgoingBubble}
                  >
                    <Text style={styles.previewOutgoingText}>
                      Perfect — please share the floor plan PDF as well.
                    </Text>
                    <View style={styles.previewTickRow}>
                      <Text style={styles.previewTickTime}>4:12 PM</Text>
                      <Ionicons
                        name="checkmark-done"
                        size={14}
                        color="#38bdf8"
                        style={{ marginLeft: 4 }}
                      />
                    </View>
                  </LinearGradient>
                </View>
              </View>

              <Text style={styles.guestTitle}>Direct Concierge Chat</Text>
              <Text style={styles.guestSubtitle}>
                Connect in real time with verified property owners and luxury advisors.
              </Text>

              <View style={styles.guestFeaturesList}>
                <View style={styles.guestFeatureRow}>
                  <View style={styles.guestFeatureIcon}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={17}
                      color={COLORS.emerald}
                    />
                  </View>
                  <Text style={styles.guestFeatureText}>
                    Verified property owners & dedicated advisors
                  </Text>
                </View>

                <View style={styles.guestFeatureRow}>
                  <View style={[styles.guestFeatureIcon, styles.guestFeatureIconRose]}>
                    <Ionicons name="images-outline" size={17} color={COLORS.brandRose} />
                  </View>
                  <Text style={styles.guestFeatureText}>
                    Share photos, voice notes & floor-plan PDFs
                  </Text>
                </View>

                <View style={styles.guestFeatureRow}>
                  <View style={styles.guestFeatureIcon}>
                    <Ionicons
                      name="checkmark-done-outline"
                      size={17}
                      color={COLORS.inkPrimary}
                    />
                  </View>
                  <Text style={styles.guestFeatureText}>
                    Instant delivery & read-receipt indicators
                  </Text>
                </View>
              </View>

              <TactilePressable
                onPress={() => handleOpenAuth('login')}
                scaleTo={0.98}
                style={styles.guestPrimaryBtn}
              >
                <Ionicons
                  name="log-in-outline"
                  size={18}
                  color="#ffffff"
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.guestPrimaryBtnText}>Sign In to Message</Text>
              </TactilePressable>

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => handleOpenAuth('signup')}
                style={styles.guestSecondaryLink}
              >
                <Text style={styles.guestSecondaryText}>
                  New here? <Text style={styles.guestSecondaryHighlight}>Create Account</Text>
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.ScrollView>

        <AuthSheetModal
          visible={authModalVisible}
          initialMode={authModalMode}
          onClose={() => setAuthModalVisible(false)}
        />
      </View>
    );
  }

  if (loadingThreads) {
    return <MessagesSkeleton />;
  }

  const isSelectedBuyer = selectedThread?.buyer_id === user.id;
  const selectedOther = isSelectedBuyer ? selectedThread?.owner : selectedThread?.buyer;
  const selectedOtherName =
    selectedOther?.full_name ||
    (isSelectedBuyer ? 'Property Advisor' : 'Prospective Buyer');
  const selectedOtherAvatar = selectedOther?.avatar_url || DEFAULT_AVATAR;

  const selectedPropPrice = (selectedThread?.properties as any)?.price;
  const formattedSelectedPropPrice =
    typeof selectedPropPrice === 'number' && selectedPropPrice > 0
      ? formatINRCompact(selectedPropPrice)
      : null;

  const selectedPropTitle = selectedThread?.properties?.title || selectedOtherName;
  const selectedPropThumb =
    selectedThread?.properties?.property_media?.[0]?.url || DEFAULT_PROP_THUMB;
  const hasSelectedProperty = Boolean(selectedThread?.properties);

  const handleOpenWhatsApp = async () => {
    triggerSelectionHaptic();
    const rawPhone =
      selectedOther?.phone_number || (selectedThread?.properties as any)?.phone || '';
    let digits = String(rawPhone).replace(/[^\d]/g, '');

    if (!digits) {
      Alert.alert(
        'WhatsApp Unavailable',
        `${selectedOtherName} has not added a phone number yet.`
      );
      return;
    }

    if (digits.length === 10) {
      digits = `91${digits}`;
    }

    const prefill = `Hi ${selectedOtherName}, I'm reaching out regarding ${selectedPropTitle}${
      formattedSelectedPropPrice ? ` (${formattedSelectedPropPrice})` : ''
    }.`;
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(prefill)}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to Open WhatsApp', 'Could not launch WhatsApp on this device.');
    }
  };

  const inboxSubtitle =
    unreadThreadsTotal > 0
      ? `${unreadThreadsTotal} unread ${unreadThreadsTotal === 1 ? 'conversation' : 'conversations'}`
      : `${threads.length} active ${threads.length === 1 ? 'conversation' : 'conversations'}`;

  const showQuickReplies =
    messages.length <= 2 &&
    !replyText.trim() &&
    stagedAttachments.length === 0 &&
    !isRecordingVoice &&
    !loadingMessages;

  const composerBottomLift = isKeyboardOpen
    ? 8
    : insets.bottom > 0
      ? insets.bottom + 8
      : 12;
  const chatScrollTopPad = insets.top + (hasSelectedProperty ? 142 : 68);
  const chatScrollBottomPad =
    composerBottomLift +
    82 +
    (stagedAttachments.length > 0 ? 80 : 0) +
    (showQuickReplies ? 42 : 0);

  const renderThreadCard = (item: Conversation, index: number) => {
    const isBuyer = item.buyer_id === user.id;
    const other = isBuyer ? item.owner : item.buyer;
    const name = other?.full_name || (isBuyer ? 'Property Advisor' : 'Home Seeker');
    const advisorAvatar = other?.avatar_url || DEFAULT_AVATAR;
    const propTitle = item.properties?.title || name;
    const propThumb = item.properties?.property_media?.[0]?.url || DEFAULT_PROP_THUMB;
    const propPriceVal = (item.properties as any)?.price;
    const propPriceText =
      typeof propPriceVal === 'number' && propPriceVal > 0
        ? formatINRCompact(propPriceVal)
        : null;

    const unreadCount = unreadCounts[item.id] || 0;
    const isUnread = unreadCount > 0;
    const formattedTime = formatInboxTime(item.last_message_at);
    const mediaMeta = getMediaPreviewMeta(item.last_message);
    const showDivider = index < filteredThreads.length - 1;

    return (
      <View key={item.id} style={styles.threadRowWrap}>
        <TactilePressable
          swipeSafe
          scaleTo={0.99}
          opacityTo={0.96}
          onPress={() => handleOpenThread(item)}
          accessibilityLabel={`Conversation about ${propTitle} with ${name}`}
          style={styles.threadRow}
        >
          {/* Property-First 52px Rounded-Square Thumbnail + Advisor Mini-Badge */}
          <View style={styles.avatarWrap}>
            <Image
              source={{ uri: propThumb }}
              fadeDuration={0}
              style={styles.propSquareThumb}
            />
            <Image
              source={{ uri: advisorAvatar }}
              fadeDuration={0}
              style={styles.advisorCornerAvatar}
            />
          </View>

          <View style={styles.threadBody}>
            <View style={styles.threadTopRow}>
              <Text
                style={[styles.agentName, isUnread && styles.agentNameUnread]}
                numberOfLines={1}
              >
                {propTitle}
              </Text>
              <Text style={[styles.timeText, isUnread && styles.timeTextUnread]}>
                {formattedTime}
              </Text>
            </View>

            <View style={styles.propertyEyebrowRow}>
              <Ionicons
                name="person-outline"
                size={11.5}
                color={COLORS.inkSubtle}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.propertyEyebrowText} numberOfLines={1}>
                {propPriceText ? `${name} · ${propPriceText}` : name}
              </Text>
            </View>

            <View style={styles.previewRow}>
              <View style={styles.previewTextCluster}>
                {mediaMeta.icon ? (
                  <Ionicons
                    name={mediaMeta.icon}
                    size={13.5}
                    color={isUnread ? COLORS.inkPrimary : COLORS.inkMuted}
                    style={{ marginRight: 5 }}
                  />
                ) : null}
                <Text
                  style={[styles.previewText, isUnread && styles.previewTextUnread]}
                  numberOfLines={1}
                >
                  {mediaMeta.text}
                </Text>
              </View>

              {isUnread && (
                <View style={styles.unreadPill}>
                  <Text style={styles.unreadPillText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </TactilePressable>
        {showDivider && <View style={styles.rowDivider} />}
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <FloatingCollapsibleHeader
        scrollY={scrollY}
        title="Messages"
        subtitle={inboxSubtitle}
        onPressCollapsed={handleScrollToTop}
      />

      <Animated.ScrollView
        ref={inboxScrollRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + HEADER_EXPANDED_HEIGHT + 4,
            paddingBottom: Math.max(insets.bottom, 16) + 84,
          },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={scrollHandler}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.brandRose}
            colors={[COLORS.brandRose]}
            progressViewOffset={insets.top + HEADER_EXPANDED_HEIGHT + 4}
          />
        }
      >
        <View style={styles.contentColumn}>
          <View style={styles.inboxHeaderControls}>
            {/* Slim Pill Search */}
            <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
              <Ionicons
                name="search-outline"
                size={17}
                color={searchFocused ? COLORS.inkPrimary : COLORS.inkMuted}
                style={{ marginRight: 8 }}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Search advisors or homes..."
                placeholderTextColor={COLORS.inkSubtle}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSearchQuery('');
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={17} color={COLORS.inkSubtle} />
                </TouchableOpacity>
              )}
            </View>

            {/* Compact Filter Pills */}
            <View style={styles.filterPillsRow}>
              <TouchableOpacity
                activeOpacity={0.78}
                onPress={() => {
                  if (activeFilter !== 'ALL') {
                    triggerSelectionHaptic();
                    setActiveFilter('ALL');
                  }
                }}
                style={[styles.filterPill, activeFilter === 'ALL' && styles.filterPillActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: activeFilter === 'ALL' }}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    activeFilter === 'ALL' && styles.filterPillTextActive,
                  ]}
                >
                  All
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.78}
                onPress={() => {
                  if (activeFilter !== 'UNREAD') {
                    triggerSelectionHaptic();
                    setActiveFilter('UNREAD');
                  }
                }}
                style={[styles.filterPill, activeFilter === 'UNREAD' && styles.filterPillActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: activeFilter === 'UNREAD' }}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    activeFilter === 'UNREAD' && styles.filterPillTextActive,
                  ]}
                >
                  {unreadThreadsTotal > 0 ? `Unread · ${unreadThreadsTotal}` : 'Unread'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Threads List or Empty State */}
          {filteredThreads.length > 0 ? (
            <View style={styles.threadsList}>
              {filteredThreads.map((item, idx) => renderThreadCard(item, idx))}
            </View>
          ) : (
            <View style={styles.emptyCardWrap}>
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons
                    name={
                      activeFilter === 'UNREAD'
                        ? 'checkmark-done-outline'
                        : 'chatbubbles-outline'
                    }
                    size={30}
                    color={COLORS.brandRose}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {activeFilter === 'UNREAD'
                    ? 'All Caught Up'
                    : searchQuery.trim()
                      ? 'No Matches Found'
                      : 'No Conversations Yet'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {activeFilter === 'UNREAD'
                    ? 'Every advisor message has been read. New replies will appear right here.'
                    : searchQuery.trim()
                      ? `No conversations matched "${searchQuery.trim()}".`
                      : 'Tap Contact Agent or Schedule Tour on any listing to start a real-time chat.'}
                </Text>
                {activeFilter === 'ALL' && !searchQuery.trim() ? (
                  <TactilePressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      jumpToTabSync(navigation, router, 'index');
                    }}
                    style={styles.emptyCtaBtn}
                  >
                    <Ionicons
                      name="compass-outline"
                      size={16}
                      color="#ffffff"
                      style={{ marginRight: 6 }}
                    />
                    <Text style={styles.emptyCtaText}>Explore Residences</Text>
                  </TactilePressable>
                ) : null}
              </View>
            </View>
          )}
        </View>
      </Animated.ScrollView>

      {/* Open Concierge Chat Modal */}
      <Modal
        visible={chatModalVisible}
        animationType="slide"
        presentationStyle={Platform.OS === 'ios' ? 'fullScreen' : undefined}
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
        onRequestClose={handleCloseChatModal}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          {selectedThread && (
            <View style={styles.modalContainer}>
              <StatusBar barStyle="dark-content" />
              <KeyboardAvoidingView
                style={styles.chatBodyKAV}
                behavior="padding"
                keyboardVerticalOffset={0}
              >
                <View style={styles.chatStageInner}>
                  {/* Native Architectural Doodle Wallpaper */}
                  <ChatWallpaper />

                  {/* Messages Thread Area */}
                  {loadingMessages ? (
                    <View
                      style={[
                        styles.messagesLoadingWrap,
                        { paddingTop: insets.top + 148 },
                      ]}
                    >
                      <View style={[styles.msgSkeletonBubble, styles.msgSkeletonLeft, { width: '68%' }]} />
                      <View style={[styles.msgSkeletonBubble, styles.msgSkeletonRight, { width: '56%' }]} />
                      <View style={[styles.msgSkeletonBubble, styles.msgSkeletonLeft, { width: '74%' }]} />
                      <View style={[styles.msgSkeletonBubble, styles.msgSkeletonRight, { width: '48%' }]} />
                    </View>
                  ) : (
                    <Animated.ScrollView
                      ref={chatScrollViewRef}
                      style={styles.chatMessagesContainer}
                      contentContainerStyle={[
                        styles.chatMessagesContent,
                        { paddingTop: chatScrollTopPad, paddingBottom: chatScrollBottomPad },
                      ]}
                      showsVerticalScrollIndicator={false}
                      scrollEventThrottle={16}
                      onScroll={chatScrollHandler}
                      keyboardDismissMode="interactive"
                      keyboardShouldPersistTaps="handled"
                    >
                      <View style={styles.encryptionNotice}>
                        <Ionicons
                          name="lock-closed-outline"
                          size={11}
                          color={COLORS.inkSubtle}
                          style={{ marginRight: 5 }}
                        />
                        <Text style={styles.encryptionText}>Verified concierge thread</Text>
                      </View>

                      {messages.length === 0 ? (
                        <View style={styles.emptyChatState}>
                          <View style={styles.emptyChatIcon}>
                            <Ionicons
                              name="chatbubble-ellipses-outline"
                              size={26}
                              color={COLORS.brandRose}
                            />
                          </View>
                          <Text style={styles.emptyChatTitle}>Start the Conversation</Text>
                          <Text style={styles.emptyChatSub}>
                            Use a quick prompt below or send a photo, voice note, or message.
                          </Text>
                        </View>
                      ) : (
                        messages.map((msg, idx) => {
                          const isUser = msg.sender_id === user.id;
                          const prevMsg = idx > 0 ? messages[idx - 1] : null;
                          const nextMsg = idx < messages.length - 1 ? messages[idx + 1] : null;

                          const currentDayKey = getDateDayKey(msg.created_at);
                          const prevDayKey = getDateDayKey(prevMsg?.created_at);
                          const nextDayKey = getDateDayKey(nextMsg?.created_at);
                          const showDatePill = !prevMsg || currentDayKey !== prevDayKey;

                          const currMs = msg.created_at ? new Date(msg.created_at).getTime() : 0;
                          const prevMs = prevMsg?.created_at
                            ? new Date(prevMsg.created_at).getTime()
                            : 0;
                          const nextMs = nextMsg?.created_at
                            ? new Date(nextMsg.created_at).getTime()
                            : 0;

                          const isFirstInGroup =
                            !prevMsg ||
                            prevMsg.sender_id !== msg.sender_id ||
                            currentDayKey !== prevDayKey ||
                            Math.abs(currMs - prevMs) > GROUP_WINDOW_MS;

                          const isLastInGroup =
                            !nextMsg ||
                            nextMsg.sender_id !== msg.sender_id ||
                            currentDayKey !== nextDayKey ||
                            Math.abs(nextMs - currMs) > GROUP_WINDOW_MS;

                          const attachments = getMessageAttachments(msg);
                          const hasText = Boolean(msg.text && msg.text.trim().length > 0);
                          const formattedTime = msg.created_at
                            ? new Date(msg.created_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '';

                          const animKey = msg.client_temp_id || msg.id;
                          const shouldAnimate =
                            Boolean(animKey && liveAnimatedMsgIdsRef.current.has(animKey)) ||
                            Boolean(msg.id && liveAnimatedMsgIdsRef.current.has(msg.id));

                          const userCornerStyle = {
                            borderTopRightRadius: isFirstInGroup ? 20 : 10,
                            borderBottomRightRadius: isLastInGroup ? 6 : 10,
                          };
                          const agentCornerStyle = {
                            borderTopLeftRadius: isFirstInGroup ? 20 : 10,
                            borderBottomLeftRadius: isLastInGroup ? 6 : 10,
                          };

                          const bubbleInnerContent = (
                            <>
                              {attachments.length > 0 && (
                                <ChatMediaBubble
                                  attachments={attachments}
                                  signedUrls={signedUrls}
                                  isOutgoing={isUser}
                                  caption={hasText ? msg.text : undefined}
                                  accentColor={COLORS.brandRose}
                                  activeAudioId={activeAudioId}
                                  onActivateAudio={setActiveAudioId}
                                  onOpenLightbox={(images, initialIndex) =>
                                    setLightboxState({ visible: true, images, initialIndex })
                                  }
                                />
                              )}

                              {hasText && (
                                <Text
                                  style={[
                                    styles.messageText,
                                    isUser ? styles.userMessageText : styles.agentMessageText,
                                    attachments.length > 0 && { marginTop: 6 },
                                  ]}
                                >
                                  {msg.text}
                                </Text>
                              )}

                              <View style={styles.messageFooterRow}>
                                <Text
                                  style={[
                                    styles.messageTimestamp,
                                    isUser ? styles.userTimestamp : styles.agentTimestamp,
                                  ]}
                                >
                                  {formattedTime}
                                </Text>
                                {isUser && (
                                  <View style={styles.ticksWrapper}>
                                    <MessageStatusTicks
                                      status={msg.status}
                                      deliveredAt={msg.delivered_at}
                                      isRead={msg.is_read}
                                      onRetry={() => resendMessage(msg)}
                                    />
                                  </View>
                                )}
                              </View>
                            </>
                          );

                          return (
                            <React.Fragment key={`${msg.id || 'msg'}-${idx}`}>
                              {showDatePill && msg.created_at ? (
                                <View style={styles.datePillWrap}>
                                  <View style={styles.datePill}>
                                    <Text style={styles.datePillText}>
                                      {formatChatDateLabel(msg.created_at)}
                                    </Text>
                                  </View>
                                </View>
                              ) : null}

                              <AnimatedMessageRow shouldAnimate={shouldAnimate}>
                                <View
                                  style={[
                                    styles.messageBubbleWrapper,
                                    isUser ? styles.userBubbleWrapper : styles.agentBubbleWrapper,
                                    { marginTop: isFirstInGroup ? 10 : 3 },
                                  ]}
                                >
                                  {!isUser &&
                                    (isLastInGroup ? (
                                      <Image
                                        source={{ uri: selectedOtherAvatar }}
                                        fadeDuration={0}
                                        style={styles.smallAvatar}
                                      />
                                    ) : (
                                      <View style={styles.smallAvatarSpacer} />
                                    ))}

                                  {isUser ? (
                                    <View style={[styles.userBubbleShadow, userCornerStyle]}>
                                      <LinearGradient
                                        colors={['#f43f5e', '#e11d48', '#be123c']}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={[
                                          styles.messageBubble,
                                          styles.userBubble,
                                          userCornerStyle,
                                        ]}
                                      >
                                        {bubbleInnerContent}
                                      </LinearGradient>
                                    </View>
                                  ) : (
                                    <View
                                      style={[
                                        styles.messageBubble,
                                        styles.agentBubble,
                                        agentCornerStyle,
                                      ]}
                                    >
                                      {bubbleInnerContent}
                                    </View>
                                  )}
                                </View>
                              </AnimatedMessageRow>
                            </React.Fragment>
                          );
                        })
                      )}
                    </Animated.ScrollView>
                  )}

                  {/* Edge-to-Edge Frosted Header with Property-First Identity + Swipe-Down Property Card + WhatsApp Button */}
                  <View style={styles.floatingHeaderWrap} pointerEvents="box-none">
                    <View style={[styles.floatingHeaderGlass, { paddingTop: insets.top }]}>
                      {Platform.OS === 'ios' && (
                        <BlurView
                          intensity={84}
                          tint="systemChromeMaterialLight"
                          style={StyleSheet.absoluteFill}
                          pointerEvents="none"
                        />
                      )}
                      <View
                        pointerEvents="none"
                        style={[StyleSheet.absoluteFill, styles.floatingHeaderVeil]}
                      />

                      {/* Slim Always-Visible Bar */}
                      <View style={styles.modalHeaderRow}>
                        <TouchableOpacity
                          style={styles.modalBackBtn}
                          activeOpacity={0.75}
                          onPress={() => {
                            triggerSelectionHaptic();
                            handleCloseChatModal();
                          }}
                          accessibilityRole="button"
                          accessibilityLabel="Back to messages"
                        >
                          <Ionicons name="chevron-back" size={21} color={COLORS.inkPrimary} />
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.modalPropertyCenterBtn}
                          activeOpacity={hasSelectedProperty ? 0.78 : 1}
                          onPress={hasSelectedProperty ? handleTogglePropertyCard : undefined}
                          accessibilityRole={hasSelectedProperty ? 'button' : undefined}
                          accessibilityLabel={
                            hasSelectedProperty
                              ? `Toggle property details for ${selectedPropTitle}`
                              : undefined
                          }
                        >
                          <View style={styles.headerThumbWrap}>
                            <Image
                              source={{
                                uri: hasSelectedProperty ? selectedPropThumb : selectedOtherAvatar,
                              }}
                              fadeDuration={0}
                              style={styles.headerPropThumb}
                            />
                            <View style={styles.headerLiveDot} />
                          </View>

                          <View style={styles.modalAdvisorTextCol}>
                            <View style={styles.headerTitleRow}>
                              <Text style={styles.modalHeaderName} numberOfLines={1}>
                                {selectedPropTitle}
                              </Text>
                              {hasSelectedProperty && (
                                <Animated.View
                                  style={[styles.headerChevronWrap, headerChevronAnimStyle]}
                                >
                                  <Ionicons
                                    name="chevron-down"
                                    size={13}
                                    color={COLORS.inkMuted}
                                  />
                                </Animated.View>
                              )}
                            </View>
                            <Text style={styles.modalHeaderSub} numberOfLines={1}>
                              {formattedSelectedPropPrice
                                ? `${selectedOtherName} · ${formattedSelectedPropPrice}`
                                : selectedOtherName}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.whatsappButton}
                          activeOpacity={0.78}
                          onPress={handleOpenWhatsApp}
                          accessibilityRole="button"
                          accessibilityLabel="Message on WhatsApp"
                        >
                          <Ionicons name="logo-whatsapp" size={20} color="#16a34a" />
                        </TouchableOpacity>
                      </View>

                      {/* Collapsible Expanded Property Strip */}
                      {selectedThread.properties && (
                        <Animated.View style={[styles.propertyExpandWrap, propertyCardAnimStyle]}>
                          <View style={styles.propertyExpandDivider} />
                          <View style={styles.propertyExpandRow}>
                            <Image
                              source={{ uri: selectedPropThumb }}
                              fadeDuration={0}
                              style={styles.propertyExpandThumb}
                            />
                            <View style={styles.propertyExpandInfo}>
                              <Text style={styles.propertyExpandTitle} numberOfLines={1}>
                                {selectedThread.properties.title}
                              </Text>
                              <Text style={styles.propertyExpandAddress} numberOfLines={1}>
                                {selectedThread.properties.address || 'Verified luxury residence'}
                              </Text>
                              <Text style={styles.propertyExpandPrice} numberOfLines={1}>
                                {formattedSelectedPropPrice || 'Price on request'}
                              </Text>
                            </View>
                            <TouchableOpacity
                              style={styles.propertyExpandViewBtn}
                              activeOpacity={0.8}
                              onPress={handleOpenListingFromChat}
                              accessibilityRole="button"
                              accessibilityLabel="View listing details"
                            >
                              <Text style={styles.propertyExpandViewText}>View</Text>
                              <Ionicons name="chevron-forward" size={13} color={COLORS.brandRose} />
                            </TouchableOpacity>
                          </View>
                        </Animated.View>
                      )}
                    </View>

                    <LinearGradient
                      pointerEvents="none"
                      colors={['rgba(246, 242, 236, 0.90)', 'rgba(246, 242, 236, 0)']}
                      style={styles.headerMist}
                    />
                  </View>

                  {/* Lifted Floating Liquid-Glass Bottom Dock */}
                  <View style={styles.floatingDockWrap} pointerEvents="box-none">
                    <LinearGradient
                      pointerEvents="none"
                      colors={[
                        'rgba(246, 242, 236, 0)',
                        'rgba(246, 242, 236, 0.88)',
                        'rgba(246, 242, 236, 0.98)',
                      ]}
                      locations={[0, 0.42, 1]}
                      style={StyleSheet.absoluteFill}
                    />

                    <View
                      style={[
                        styles.floatingDockInner,
                        { paddingBottom: composerBottomLift },
                      ]}
                    >
                      {showQuickReplies && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          style={styles.quickReplyStrip}
                          contentContainerStyle={styles.quickReplyContent}
                          keyboardShouldPersistTaps="handled"
                        >
                          {QUICK_REPLIES.map((chip) => (
                            <TouchableOpacity
                              key={chip}
                              activeOpacity={0.8}
                              style={styles.quickReplyChip}
                              onPress={() => handleSendMessage(undefined, chip)}
                            >
                              <Ionicons
                                name="sparkles-outline"
                                size={12}
                                color={COLORS.brandRose}
                                style={{ marginRight: 5 }}
                              />
                              <Text style={styles.quickReplyText}>{chip}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      )}

                      <StagedAttachmentsTray
                        items={stagedAttachments}
                        onRemove={(localId) =>
                          setStagedAttachments((prev) =>
                            prev.filter((item) => item.localId !== localId)
                          )
                        }
                        accentColor={COLORS.brandRose}
                      />

                      {isRecordingVoice ? (
                        <VoiceNoteRecorderBar
                          onCancel={() => setIsRecordingVoice(false)}
                          onSendVoiceNote={handleSendVoiceNote}
                          accentColor={COLORS.brandRose}
                        />
                      ) : (
                        <View style={styles.composerCapsule}>
                          {Platform.OS === 'ios' && (
                            <BlurView
                              intensity={84}
                              tint="systemChromeMaterialLight"
                              style={StyleSheet.absoluteFill}
                              pointerEvents="none"
                            />
                          )}
                          <View
                            pointerEvents="none"
                            style={[StyleSheet.absoluteFill, styles.composerGlassVeil]}
                          />

                          <View style={styles.composerRow}>
                            <TouchableOpacity
                              style={[
                                styles.attachButton,
                                attachmentSheetVisible && styles.attachButtonActive,
                              ]}
                              onPress={() => {
                                triggerSelectionHaptic();
                                Keyboard.dismiss();
                                setAttachmentSheetVisible((v) => !v);
                              }}
                              disabled={processingMedia || sending}
                              activeOpacity={0.75}
                              accessibilityRole="button"
                              accessibilityLabel="Attach photo or document"
                            >
                              {processingMedia ? (
                                <ActivityIndicator size="small" color={COLORS.brandRose} />
                              ) : (
                                <Animated.View style={attachPlusStyle}>
                                  <Ionicons
                                    name="add"
                                    size={23}
                                    color={
                                      attachmentSheetVisible ? '#ffffff' : COLORS.inkPrimary
                                    }
                                  />
                                </Animated.View>
                              )}
                            </TouchableOpacity>

                            <TextInput
                              style={styles.chatInput}
                              placeholder="Message..."
                              placeholderTextColor={COLORS.inkSubtle}
                              value={replyText}
                              onChangeText={setReplyText}
                              multiline
                            />

                            <Animated.View style={composerActionAnimStyle}>
                              {!hasComposerContent ? (
                                <TouchableOpacity
                                  style={styles.micButton}
                                  onPress={() => {
                                    triggerSelectionHaptic();
                                    Keyboard.dismiss();
                                    setIsRecordingVoice(true);
                                  }}
                                  disabled={sending || processingMedia}
                                  activeOpacity={0.8}
                                  accessibilityRole="button"
                                  accessibilityLabel="Record voice note"
                                >
                                  <Ionicons name="mic" size={20} color={COLORS.brandRose} />
                                </TouchableOpacity>
                              ) : (
                                <TouchableOpacity
                                  style={[styles.sendButton, sending && styles.sendButtonDisabled]}
                                  onPress={() => handleSendMessage()}
                                  disabled={sending}
                                  activeOpacity={0.85}
                                  accessibilityRole="button"
                                  accessibilityLabel="Send message"
                                >
                                  {sending ? (
                                    <ActivityIndicator size="small" color="#ffffff" />
                                  ) : (
                                    <Ionicons name="arrow-up" size={20} color="#ffffff" />
                                  )}
                                </TouchableOpacity>
                              )}
                            </Animated.View>
                          </View>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              </KeyboardAvoidingView>

              <ChatAttachmentSheet
                visible={attachmentSheetVisible}
                onClose={() => setAttachmentSheetVisible(false)}
                onPickCamera={handlePickCamera}
                onPickLibrary={handlePickLibrary}
                onPickDocument={handlePickDocument}
                accentColor={COLORS.brandRose}
                bottomOffset={composerBottomLift + 62}
              />

              <ChatImageLightboxModal
                visible={lightboxState.visible}
                images={lightboxState.images}
                initialIndex={lightboxState.initialIndex}
                onClose={() => setLightboxState((prev) => ({ ...prev, visible: false }))}
              />
            </View>
          )}
        </GestureHandlerRootView>
      </Modal>
    </View>
  );
});

const MessagesScreen = React.memo(
  function MessagesScreen() {
    return (
      <LazyTabScreen
        component={MessagesScreenContent}
        respectTopInset={true}
        fallback={<MessagesSkeleton />}
      />
    );
  },
  () => true
);

export default MessagesScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 0,
  },
  contentColumn: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  inboxHeaderControls: {
    paddingHorizontal: 16,
  },

  // Slim Search Pill & Compact Filter Pills
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 14,
    height: 40,
  },
  searchBoxFocused: {
    backgroundColor: '#ffffff',
    borderColor: '#cbd5e1',
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '400',
    color: COLORS.inkPrimary,
    paddingVertical: 0,
  },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 8,
  },
  filterPill: {
    height: 30,
    paddingHorizontal: 13,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: COLORS.inkPrimary,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },

  // Borderless Open Messenger Rows
  threadsList: {
    width: '100%',
    paddingTop: 2,
  },
  threadRowWrap: {
    width: '100%',
  },
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e2e8f0',
    marginLeft: 81,
  },
  avatarWrap: {
    position: 'relative',
    width: 52,
    height: 52,
  },
  propSquareThumb: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  advisorCornerAvatar: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  threadBody: {
    flex: 1,
    marginLeft: 13,
    justifyContent: 'center',
  },
  threadTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  agentName: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: COLORS.inkPrimary,
    letterSpacing: -0.15,
  },
  agentNameUnread: {
    fontWeight: '700',
  },
  timeText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.inkSubtle,
  },
  timeTextUnread: {
    color: COLORS.brandRose,
    fontWeight: '600',
  },
  propertyEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  propertyEyebrowText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.inkMuted,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
    gap: 8,
  },
  previewTextCluster: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '400',
    color: COLORS.inkMuted,
  },
  previewTextUnread: {
    fontWeight: '600',
    color: COLORS.inkPrimary,
  },
  unreadPill: {
    backgroundColor: COLORS.brandRose,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },

  // Guest Concierge Showcase
  guestShowcaseCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.hero,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 20,
    ...SHADOWS.card,
    shadowOpacity: 0.04,
    elevation: 2,
  },
  previewStage: {
    backgroundColor: COLORS.canvas,
    borderRadius: 18,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 10,
  },
  previewAdvisorRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  previewAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
  },
  previewIncomingBubble: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  previewIncomingText: {
    fontSize: 12.5,
    lineHeight: 17,
    color: COLORS.inkPrimary,
    fontWeight: '500',
  },
  previewOutgoingRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  previewOutgoingBubble: {
    maxWidth: '84%',
    borderRadius: 16,
    borderBottomRightRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  previewOutgoingText: {
    fontSize: 12.5,
    lineHeight: 17,
    color: '#ffffff',
    fontWeight: '500',
  },
  previewTickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  previewTickTime: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  guestTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.inkPrimary,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  guestSubtitle: {
    fontSize: 13.5,
    color: COLORS.inkMuted,
    lineHeight: 19,
    marginBottom: 18,
  },
  guestFeaturesList: {
    gap: 12,
    marginBottom: 22,
  },
  guestFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  guestFeatureIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestFeatureIconRose: {
    backgroundColor: COLORS.brandRoseSoft,
  },
  guestFeatureText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.inkSecondary,
  },
  guestPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.brandRose,
    borderRadius: RADII.pill,
    height: 50,
    ...SHADOWS.floating,
    shadowColor: COLORS.brandRose,
    shadowOpacity: 0.22,
  },
  guestPrimaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  guestSecondaryLink: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  guestSecondaryText: {
    fontSize: 13.5,
    color: COLORS.inkMuted,
    fontWeight: '500',
  },
  guestSecondaryHighlight: {
    color: COLORS.inkPrimary,
    fontWeight: '700',
  },

  // Empty Inbox Card
  emptyCardWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  emptyCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.feedCard,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 28,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.brandRoseSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.inkPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13.5,
    color: COLORS.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inkPrimary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADII.pill,
    marginTop: 18,
  },
  emptyCtaText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },

  // Open Chat Room
  modalContainer: {
    flex: 1,
    backgroundColor: '#f6f2ec',
  },
  chatBodyKAV: {
    flex: 1,
  },
  chatStageInner: {
    flex: 1,
    position: 'relative',
  },

  // Floating Frosted Liquid-Glass Top Header
  floatingHeaderWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  floatingHeaderGlass: {
    overflow: 'hidden',
  },
  floatingHeaderVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 253, 250, 0.78)' : 'rgba(255, 253, 250, 0.94)',
  },
  headerMist: {
    height: 10,
    width: '100%',
  },
  modalHeaderRow: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
  },
  modalBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.055)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPropertyCenterBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  headerThumbWrap: {
    position: 'relative',
  },
  headerPropThumb: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
  },
  headerLiveDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.emerald,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  modalAdvisorTextCol: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  modalHeaderName: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.inkPrimary,
    letterSpacing: -0.2,
  },
  headerChevronWrap: {
    marginTop: 1,
  },
  modalHeaderSub: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.inkMuted,
    marginTop: 1,
  },
  whatsappButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#e7f9ef',
    borderWidth: 1,
    borderColor: 'rgba(22, 163, 74, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  propertyExpandWrap: {
    overflow: 'hidden',
  },
  propertyExpandDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
    marginHorizontal: 12,
  },
  propertyExpandRow: {
    height: 74,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  propertyExpandThumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  propertyExpandInfo: {
    flex: 1,
    marginHorizontal: 10,
    justifyContent: 'center',
  },
  propertyExpandTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.inkPrimary,
  },
  propertyExpandAddress: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.inkMuted,
    marginTop: 1,
  },
  propertyExpandPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.brandRose,
    marginTop: 2,
  },
  propertyExpandViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  propertyExpandViewText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandRose,
  },

  // Messages Area
  messagesLoadingWrap: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 148,
    gap: 14,
  },
  msgSkeletonBubble: {
    height: 46,
    borderRadius: 18,
    backgroundColor: '#e7e0d6',
  },
  msgSkeletonLeft: {
    alignSelf: 'flex-start',
  },
  msgSkeletonRight: {
    alignSelf: 'flex-end',
    opacity: 0.72,
  },
  chatMessagesContainer: {
    flex: 1,
  },
  chatMessagesContent: {
    paddingHorizontal: 14,
    paddingTop: 72,
  },
  encryptionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    marginBottom: 4,
  },
  encryptionText: {
    fontSize: 11,
    color: COLORS.inkSubtle,
    fontWeight: '500',
  },
  emptyChatState: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
  },
  emptyChatIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.brandRoseSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyChatTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  emptyChatSub: {
    fontSize: 13,
    color: COLORS.inkMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  datePillWrap: {
    alignItems: 'center',
    marginVertical: 12,
  },
  datePill: {
    backgroundColor: 'rgba(255, 253, 250, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(120, 100, 80, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  datePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  messageBubbleWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  userBubbleWrapper: {
    justifyContent: 'flex-end',
  },
  agentBubbleWrapper: {
    justifyContent: 'flex-start',
  },
  smallAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    marginRight: 8,
    marginBottom: 2,
    backgroundColor: COLORS.surfaceSubtle,
  },
  smallAvatarSpacer: {
    width: 34,
  },
  userBubbleShadow: {
    maxWidth: '78%',
    borderRadius: 20,
    shadowColor: '#be123c',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  messageBubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  userBubble: {
    overflow: 'hidden',
  },
  agentBubble: {
    maxWidth: '78%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    shadowColor: '#4a3f35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  userMessageText: {
    color: '#ffffff',
  },
  agentMessageText: {
    color: COLORS.inkPrimary,
  },
  messageFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  messageTimestamp: {
    fontSize: 10,
  },
  userTimestamp: {
    color: 'rgba(255, 255, 255, 0.78)',
    textAlign: 'right',
  },
  agentTimestamp: {
    color: COLORS.inkSubtle,
  },
  ticksWrapper: {
    marginLeft: 4,
    alignSelf: 'center',
  },

  // Lifted Floating Liquid-Glass Bottom Dock
  floatingDockWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 25,
  },
  floatingDockInner: {
    paddingTop: 10,
  },
  quickReplyStrip: {
    maxHeight: 42,
    marginBottom: 8,
  },
  quickReplyContent: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  quickReplyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  quickReplyText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.inkPrimary,
  },
  composerCapsule: {
    marginHorizontal: 14,
    minHeight: 52,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 9,
  },
  composerGlassVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.97)',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 7,
    paddingVertical: 6,
    gap: 6,
  },
  attachButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachButtonActive: {
    backgroundColor: COLORS.inkPrimary,
  },
  chatInput: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingHorizontal: 8,
    paddingTop: Platform.OS === 'ios' ? 9 : 8,
    paddingBottom: Platform.OS === 'ios' ? 9 : 8,
    minHeight: 40,
    maxHeight: 108,
    fontSize: 15,
    lineHeight: 20,
    color: COLORS.inkPrimary,
  },
  micButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.brandRoseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.brandRose,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.brandRose,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.26,
    shadowRadius: 6,
    elevation: 3,
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
});
