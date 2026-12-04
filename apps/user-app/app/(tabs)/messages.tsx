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
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ActivityIndicator,
  Alert,
  StatusBar,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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
import {
  AnimatedSegmentedControl,
  type SegmentedOption,
} from '../../components/ui/AnimatedSegmentedControl';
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

  const retryPayloadMapRef = useRef<
    Map<string, { staged?: StagedChatAttachment[]; uploaded?: ChatAttachment[] }>
  >(new Map());
  const liveAnimatedMsgIdsRef = useRef<Set<string>>(new Set());
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const inboxScrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollY = useSharedValue(0);
  const attachRotate = useSharedValue(0);
  const composerActionScale = useSharedValue(1);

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
    return () => {
      cancelAnimation(scrollY);
      cancelAnimation(attachRotate);
      cancelAnimation(composerActionScale);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
    };
  }, [scrollY, attachRotate, composerActionScale]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const attachPlusStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${attachRotate.value}deg` }],
  }));

  const composerActionAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: composerActionScale.value }],
  }));

  const scheduleScrollToEnd = useCallback((delayMs = 80) => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      scrollTimerRef.current = null;
      scrollViewRef.current?.scrollToEnd({ animated: true });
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
    [user?.id, refreshCounts]
  );

  const handleOpenListingFromChat = useCallback(() => {
    if (!selectedThread?.property_id || navLockRef.current) return;
    navLockRef.current = true;
    if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
    navLockTimerRef.current = setTimeout(() => {
      navLockRef.current = false;
      navLockTimerRef.current = null;
    }, 450);

    triggerSelectionHaptic();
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

  const filterSegmentedOptions: readonly SegmentedOption[] = useMemo(
    () => [
      {
        key: 'ALL',
        label: 'All',
        icon: 'chatbubbles-outline',
        count: threads.length,
      },
      {
        key: 'UNREAD',
        label: 'Unread',
        icon: 'mail-unread-outline',
        count: unreadThreadsTotal,
      },
    ],
    [threads.length, unreadThreadsTotal]
  );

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
                  <View style={styles.previewOutgoingBubble}>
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
                  </View>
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

  const inboxSubtitle =
    unreadThreadsTotal > 0
      ? `${unreadThreadsTotal} unread ${unreadThreadsTotal === 1 ? 'conversation' : 'conversations'}`
      : `${threads.length} active ${threads.length === 1 ? 'conversation' : 'conversations'}`;

  const renderThreadCard = (item: Conversation) => {
    const isBuyer = item.buyer_id === user.id;
    const other = isBuyer ? item.owner : item.buyer;
    const name = other?.full_name || (isBuyer ? 'Property Advisor' : 'Home Seeker');
    const advisorAvatar = other?.avatar_url || DEFAULT_AVATAR;
    const propThumb = item.properties?.property_media?.[0]?.url || DEFAULT_PROP_THUMB;

    const unreadCount = unreadCounts[item.id] || 0;
    const isUnread = unreadCount > 0;
    const formattedTime = formatInboxTime(item.last_message_at);
    const mediaMeta = getMediaPreviewMeta(item.last_message);

    return (
      <TactilePressable
        key={item.id}
        swipeSafe
        scaleTo={0.985}
        opacityTo={0.94}
        onPress={() => handleOpenThread(item)}
        accessibilityLabel={`Conversation with ${name} about ${item.properties?.title || 'property'}`}
        style={[styles.threadCard, isUnread && styles.threadCardUnread]}
      >
        {/* Dual Avatar Pairing: Rounded Property Thumb + Overlapping Circular Advisor Avatar */}
        <View style={styles.dualAvatarWrap}>
          <Image
            source={{ uri: propThumb }}
            fadeDuration={0}
            style={styles.propSquareThumb}
          />
          <View style={styles.advisorAvatarRing}>
            <Image
              source={{ uri: advisorAvatar }}
              fadeDuration={0}
              style={styles.advisorMiniAvatar}
            />
          </View>
          <View style={[styles.statusDot, isUnread ? styles.statusDotUnread : styles.statusDotLive]} />
        </View>

        <View style={styles.threadBody}>
          <View style={styles.threadTopRow}>
            <Text
              style={[styles.agentName, isUnread && styles.agentNameUnread]}
              numberOfLines={1}
            >
              {name}
            </Text>
            <Text style={[styles.timeText, isUnread && styles.timeTextUnread]}>
              {formattedTime}
            </Text>
          </View>

          <View style={styles.propertyEyebrowRow}>
            <Ionicons
              name="home-outline"
              size={11.5}
              color={COLORS.brandRose}
              style={{ marginRight: 4 }}
            />
            <Text style={styles.propertyEyebrowText} numberOfLines={1}>
              {item.properties?.title || 'Property Inquiry'}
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
          {/* Animated Search Pill */}
          <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
            <Ionicons
              name="search-outline"
              size={18}
              color={searchFocused ? COLORS.inkPrimary : COLORS.inkMuted}
              style={{ marginRight: 8 }}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search advisors, residences, or notes..."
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
                <Ionicons name="close-circle" size={18} color={COLORS.inkSubtle} />
              </TouchableOpacity>
            )}
          </View>

          {/* Persistent Full-Width Segmented Filter */}
          <View style={styles.segmentedWrap}>
            <AnimatedSegmentedControl
              options={filterSegmentedOptions}
              selectedKey={activeFilter}
              onSelect={(key) => setActiveFilter(key as FilterType)}
            />
          </View>

          {/* Threads List or Empty State */}
          {filteredThreads.length > 0 ? (
            <View style={styles.threadsStack}>
              {filteredThreads.map(renderThreadCard)}
            </View>
          ) : (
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
          )}
        </View>
      </Animated.ScrollView>

      {/* Open Concierge Chat Modal */}
      <Modal
        visible={chatModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setChatModalVisible(false)}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          {selectedThread && (
            <SafeAreaView style={styles.modalContainer} edges={['top', 'left', 'right']}>
              {/* Concierge Header */}
              <View style={styles.modalHeader}>
                <TouchableOpacity
                  style={styles.modalBackBtn}
                  activeOpacity={0.75}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setChatModalVisible(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Close conversation"
                >
                  <Ionicons name="chevron-down" size={20} color={COLORS.inkPrimary} />
                </TouchableOpacity>

                <View style={styles.modalAdvisorCenter}>
                  <View style={styles.modalAdvisorAvatarWrap}>
                    <Image
                      source={{ uri: selectedOtherAvatar }}
                      fadeDuration={0}
                      style={styles.modalAdvisorAvatar}
                    />
                    <View style={styles.modalAdvisorDot} />
                  </View>
                  <View style={styles.modalAdvisorTextCol}>
                    <Text style={styles.modalHeaderName} numberOfLines={1}>
                      {selectedOtherName}
                    </Text>
                    <Text style={styles.modalHeaderRole} numberOfLines={1}>
                      {isSelectedBuyer ? 'Verified Advisor' : 'Home Seeker'}
                    </Text>
                  </View>
                </View>

                {selectedThread.property_id ? (
                  <TouchableOpacity
                    style={styles.modalListingPill}
                    activeOpacity={0.8}
                    onPress={handleOpenListingFromChat}
                    accessibilityRole="button"
                    accessibilityLabel="Open property details"
                  >
                    <Ionicons
                      name="home-outline"
                      size={14}
                      color={COLORS.brandRose}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={styles.modalListingPillText}>Listing</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={{ width: 64 }} />
                )}
              </View>

              {/* Floating Property Context Banner */}
              {selectedThread.properties && (
                <TouchableOpacity
                  style={styles.chatPropertyCard}
                  activeOpacity={0.85}
                  onPress={handleOpenListingFromChat}
                >
                  <Image
                    source={{
                      uri:
                        selectedThread.properties.property_media?.[0]?.url ||
                        DEFAULT_PROP_THUMB,
                    }}
                    fadeDuration={0}
                    style={styles.chatPropThumb}
                  />
                  <View style={styles.chatPropInfo}>
                    <Text style={styles.chatPropTitle} numberOfLines={1}>
                      {selectedThread.properties.title}
                    </Text>
                    <Text style={styles.chatPropSub} numberOfLines={1}>
                      {formattedSelectedPropPrice
                        ? `${formattedSelectedPropPrice} · View full details`
                        : 'Tap to view residence specifications'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.inkSubtle} />
                </TouchableOpacity>
              )}

              {/* Chat Thread ScrollView */}
              {loadingMessages ? (
                <View style={styles.messagesLoadingWrap}>
                  <View style={[styles.msgSkeletonBubble, styles.msgSkeletonLeft, { width: '68%' }]} />
                  <View style={[styles.msgSkeletonBubble, styles.msgSkeletonRight, { width: '56%' }]} />
                  <View style={[styles.msgSkeletonBubble, styles.msgSkeletonLeft, { width: '74%' }]} />
                  <View style={[styles.msgSkeletonBubble, styles.msgSkeletonRight, { width: '48%' }]} />
                </View>
              ) : (
                <ScrollView
                  ref={scrollViewRef}
                  style={styles.chatMessagesContainer}
                  contentContainerStyle={styles.chatMessagesContent}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.encryptionNotice}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={12}
                      color={COLORS.emerald}
                      style={{ marginRight: 5 }}
                    />
                    <Text style={styles.encryptionText}>
                      Verified concierge thread · Real-time delivery
                    </Text>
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

                              <View
                                style={[
                                  styles.messageBubble,
                                  isUser ? styles.userBubble : styles.agentBubble,
                                  isUser
                                    ? {
                                        borderTopRightRadius: isFirstInGroup ? 20 : 12,
                                        borderBottomRightRadius: isLastInGroup ? 4 : 18,
                                      }
                                    : {
                                        borderTopLeftRadius: isFirstInGroup ? 20 : 12,
                                        borderBottomLeftRadius: isLastInGroup ? 4 : 18,
                                      },
                                ]}
                              >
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
                              </View>
                            </View>
                          </AnimatedMessageRow>
                        </React.Fragment>
                      );
                    })
                  )}
                </ScrollView>
              )}

              {/* Quick-Reply Concierge Chips + Animated Composer Dock */}
              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
              >
                {messages.length <= 2 &&
                  !replyText.trim() &&
                  stagedAttachments.length === 0 &&
                  !isRecordingVoice &&
                  !loadingMessages && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.quickReplyStrip}
                      contentContainerStyle={styles.quickReplyContent}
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
                  <View
                    style={[
                      styles.inputBar,
                      { paddingBottom: Math.max(insets.bottom, 10) },
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.attachButton}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setAttachmentSheetVisible(true);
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
                          <Ionicons name="add" size={23} color={COLORS.inkPrimary} />
                        </Animated.View>
                      )}
                    </TouchableOpacity>

                    <TextInput
                      style={styles.chatInput}
                      placeholder="Write a message..."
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
                            setIsRecordingVoice(true);
                          }}
                          disabled={sending || processingMedia}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                          accessibilityLabel="Record voice note"
                        >
                          <Ionicons name="mic-outline" size={20} color={COLORS.brandRose} />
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
                )}
              </KeyboardAvoidingView>

              <ChatAttachmentSheet
                visible={attachmentSheetVisible}
                onClose={() => setAttachmentSheetVisible(false)}
                onPickCamera={handlePickCamera}
                onPickLibrary={handlePickLibrary}
                onPickDocument={handlePickDocument}
                accentColor={COLORS.brandRose}
              />

              <ChatImageLightboxModal
                visible={lightboxState.visible}
                images={lightboxState.images}
                initialIndex={lightboxState.initialIndex}
                onClose={() => setLightboxState((prev) => ({ ...prev, visible: false }))}
              />
            </SafeAreaView>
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
    backgroundColor: COLORS.canvas,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  contentColumn: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },

  // Search Pill & Segmented Control
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1.25,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 12,
    ...SHADOWS.card,
    shadowOpacity: 0.03,
    elevation: 1,
  },
  searchBoxFocused: {
    borderColor: COLORS.inkPrimary,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.inkPrimary,
  },
  segmentedWrap: {
    width: '100%',
    marginBottom: 16,
  },

  // Elevated Thread Cards
  threadsStack: {
    width: '100%',
    gap: 12,
  },
  threadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
    ...SHADOWS.card,
  },
  threadCardUnread: {
    borderColor: COLORS.brandRoseBorder,
    backgroundColor: '#fffdfd',
  },
  dualAvatarWrap: {
    position: 'relative',
    width: 58,
    height: 58,
    marginRight: 14,
  },
  propSquareThumb: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceSubtle,
  },
  advisorAvatarRing: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.floating,
    shadowOpacity: 0.12,
    elevation: 3,
  },
  advisorMiniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceSubtle,
  },
  statusDot: {
    position: 'absolute',
    top: -2,
    right: 0,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  statusDotUnread: {
    backgroundColor: COLORS.brandRose,
  },
  statusDotLive: {
    backgroundColor: COLORS.emerald,
  },
  threadBody: {
    flex: 1,
    justifyContent: 'center',
  },
  threadTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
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
    fontWeight: '800',
  },
  timeText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.inkSubtle,
  },
  timeTextUnread: {
    color: COLORS.brandRose,
    fontWeight: '700',
  },
  propertyEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  propertyEyebrowText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.brandRose,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewTextCluster: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '400',
    color: COLORS.inkMuted,
  },
  previewTextUnread: {
    fontWeight: '600',
    color: COLORS.inkPrimary,
  },
  unreadPill: {
    backgroundColor: COLORS.brandRose,
    minWidth: 21,
    height: 21,
    borderRadius: 10.5,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadPillText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '800',
  },

  // Guest Concierge Showcase
  guestShowcaseCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.hero,
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
    padding: 20,
    ...SHADOWS.card,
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
    backgroundColor: COLORS.inkPrimary,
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
  emptyCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.feedCard,
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
    padding: 28,
    alignItems: 'center',
    ...SHADOWS.card,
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

  // Open Chat Modal
  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  modalBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalAdvisorCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 10,
  },
  modalAdvisorAvatarWrap: {
    position: 'relative',
    marginRight: 9,
  },
  modalAdvisorAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceSubtle,
  },
  modalAdvisorDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.emerald,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  modalAdvisorTextCol: {
    maxWidth: 165,
  },
  modalHeaderName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.inkPrimary,
  },
  modalHeaderRole: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.inkMuted,
  },
  modalListingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.brandRoseSoft,
    borderWidth: 1,
    borderColor: COLORS.brandRoseBorder,
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderRadius: RADII.pill,
  },
  modalListingPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandRose,
  },

  // Floating Property Context Banner
  chatPropertyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    marginHorizontal: 14,
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
    ...SHADOWS.card,
    shadowOpacity: 0.04,
    elevation: 2,
  },
  chatPropThumb: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSubtle,
  },
  chatPropInfo: {
    flex: 1,
    marginLeft: 10,
    marginRight: 8,
  },
  chatPropTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.inkPrimary,
  },
  chatPropSub: {
    fontSize: 11.5,
    color: COLORS.brandRose,
    fontWeight: '600',
    marginTop: 1,
  },

  // Messages Area
  messagesLoadingWrap: {
    flex: 1,
    padding: 16,
    gap: 14,
  },
  msgSkeletonBubble: {
    height: 46,
    borderRadius: 18,
    backgroundColor: '#e2e8f0',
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
    paddingTop: 8,
    paddingBottom: 18,
  },
  encryptionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    marginBottom: 6,
  },
  encryptionText: {
    fontSize: 11.5,
    color: COLORS.inkMuted,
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
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  datePillText: {
    fontSize: 11,
    fontWeight: '700',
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
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
    marginBottom: 2,
    backgroundColor: COLORS.surfaceSubtle,
  },
  smallAvatarSpacer: {
    width: 36,
  },
  messageBubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  userBubble: {
    backgroundColor: COLORS.inkPrimary,
  },
  agentBubble: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
    ...SHADOWS.card,
    shadowOpacity: 0.04,
    elevation: 1,
  },
  messageText: {
    fontSize: 14.5,
    lineHeight: 20.5,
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
    color: 'rgba(255, 255, 255, 0.68)',
    textAlign: 'right',
  },
  agentTimestamp: {
    color: COLORS.inkSubtle,
  },
  ticksWrapper: {
    marginLeft: 4,
    alignSelf: 'center',
  },

  // Quick Replies & Composer Dock
  quickReplyStrip: {
    maxHeight: 44,
    marginBottom: 6,
  },
  quickReplyContent: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  quickReplyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.brandRoseBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  quickReplyText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.inkPrimary,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    gap: 8,
  },
  attachButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatInput: {
    flex: 1,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    minHeight: 40,
    maxHeight: 108,
    fontSize: 14.5,
    color: COLORS.inkPrimary,
  },
  micButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.brandRoseSoft,
    borderWidth: 1,
    borderColor: COLORS.brandRoseBorder,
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
    ...SHADOWS.floating,
    shadowColor: COLORS.brandRose,
    shadowOpacity: 0.25,
    elevation: 3,
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
});
