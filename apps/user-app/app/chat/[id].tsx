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
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  Keyboard,
  Linking,
  Platform,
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
  runOnJS,
  useAnimatedKeyboard,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useAuth,
  getUserConversations,
  getConversationMessages,
  sendChatMessage,
  subscribeToConversationMessages,
  markConversationMessagesAsRead,
  markMessagesAsDelivered,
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
import ChatTemplatesSheet from '../../components/chat/ChatTemplatesSheet';
import ChatOptionsModal from '../../components/chat/ChatOptionsModal';
import ChatWallpaper, {
  CHAT_THEMES,
  type ChatThemeConfig,
  type ChatThemeId,
} from '../../components/chat/ChatWallpaper';
import StagedAttachmentsTray from '../../components/chat/StagedAttachmentsTray';
import VoiceNoteRecorderBar from '../../components/chat/VoiceNoteRecorderBar';
import ChatMediaBubble, { type LightboxImage } from '../../components/chat/ChatMediaBubble';
import ChatImageLightboxModal from '../../components/chat/ChatImageLightboxModal';
import {
  buildChatTemplates,
  matchChatTemplates,
  type ChatTemplateItem,
} from '../../components/chat/chatTemplates';
import {
  getChatThread,
  notifyChatPrefsChange,
  primeChatThread,
} from '../../services/chatThreadCache';
import {
  blockUserId,
  getChatThemePreference,
  hideThreadId,
  recordChatReport,
  setChatThemePreference,
} from '../../utils/localPersistence';
import { COLORS, RADII, SPRINGS } from '../../theme/tokens';
import { formatINRCompact } from '../../utils/currency';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
import { openPropertyInstant } from '../../utils/navigation';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=180&q=80';
const DEFAULT_PROP_THUMB =
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=240&q=80';

const GROUP_WINDOW_MS = 5 * 60 * 1000;

const SAFETY_TIPS = [
  {
    icon: 'shield-checkmark-outline' as const,
    title: 'Verify Before Paying',
    desc: 'Never send token advances or booking deposits without inspecting the home and verifying title / RERA documents.',
  },
  {
    icon: 'lock-closed-outline' as const,
    title: 'Protect Personal Details',
    desc: 'Avoid sharing Aadhaar, PAN copies, bank details, or OTPs over chat until formal agreement execution.',
  },
  {
    icon: 'document-text-outline' as const,
    title: 'Keep Terms Documented',
    desc: 'Keep price commitments, maintenance terms, and schedules documented right here in thread.',
  },
  {
    icon: 'sunny-outline' as const,
    title: 'Tour Safely',
    desc: 'Prefer daytime site visits and bring a companion along when visiting an unfamiliar property.',
  },
] as const;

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

function formatChat12HourTime(dateStr?: string | null): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getStatusText(msg: ChatMessage): string {
  if (msg.status === 'failed') return 'Failed · Tap to retry';
  if (msg.status === 'sending') return 'Sending';
  if (msg.is_read) return 'Read';
  if (msg.delivered_at || msg.status === 'delivered') return 'Delivered';
  return 'Sent';
}

interface AnimatedMessageRowProps {
  shouldAnimate: boolean;
  isOutgoing: boolean;
  children: React.ReactNode;
}

const AnimatedMessageRow: React.FC<AnimatedMessageRowProps> = ({
  shouldAnimate,
  isOutgoing,
  children,
}) => {
  const opacity = useSharedValue(shouldAnimate ? 0 : 1);
  const translateX = useSharedValue(shouldAnimate ? (isOutgoing ? 12 : -12) : 0);
  const translateY = useSharedValue(shouldAnimate ? 10 : 0);
  const scale = useSharedValue(shouldAnimate ? 0.94 : 1);

  useEffect(() => {
    if (!shouldAnimate) return;
    opacity.value = withTiming(1, { duration: 150 });
    translateX.value = withSpring(0, SPRINGS.snappy);
    translateY.value = withSpring(0, SPRINGS.snappy);
    scale.value = withSpring(1, SPRINGS.snappy);
    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateX);
      cancelAnimation(translateY);
      cancelAnimation(scale);
    };
  }, [shouldAnimate, opacity, translateX, translateY, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  if (!shouldAnimate) {
    return <>{children}</>;
  }

  return <Animated.View style={animStyle}>{children}</Animated.View>;
};

interface MessageBubbleRowProps {
  msg: ChatMessage;
  isUser: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  isLastMessage: boolean;
  isSelected: boolean;
  showDatePill: boolean;
  shouldAnimate: boolean;
  dateLabel: string;
  signedUrls: Record<string, string>;
  activeAudioId: string | null;
  theme: ChatThemeConfig;
  onActivateAudio: (id: string | null) => void;
  onToggleSelect: (msgId: string) => void;
  onOpenLightbox: (images: LightboxImage[], initialIndex: number) => void;
  onRetry: (msg: ChatMessage) => void;
}

const MessageBubbleRow = React.memo<MessageBubbleRowProps>(function MessageBubbleRow({
  msg,
  isUser,
  isFirstInGroup,
  isLastInGroup,
  isLastMessage,
  isSelected,
  showDatePill,
  shouldAnimate,
  dateLabel,
  signedUrls,
  activeAudioId,
  theme,
  onActivateAudio,
  onToggleSelect,
  onOpenLightbox,
  onRetry,
}) {
  const attachments = getMessageAttachments(msg);
  const hasText = Boolean(msg.text && msg.text.trim().length > 0);
  const showMetaLine = isLastMessage || isSelected || msg.status === 'failed';
  const time12h = formatChat12HourTime(msg.created_at);

  const cornerStyle = isUser
    ? {
        borderTopRightRadius: isFirstInGroup ? 20 : 10,
        borderBottomRightRadius: isLastInGroup ? 6 : 10,
      }
    : {
        borderTopLeftRadius: isFirstInGroup ? 20 : 10,
        borderBottomLeftRadius: isLastInGroup ? 6 : 10,
      };

  return (
    <View>
      {showDatePill && dateLabel ? (
        <View style={styles.datePillWrap}>
          <View
            style={[
              styles.datePill,
              { backgroundColor: theme.pillBg, borderColor: theme.pillBorder },
            ]}
          >
            <Text style={[styles.datePillText, { color: theme.pillText }]}>{dateLabel}</Text>
          </View>
        </View>
      ) : null}

      <AnimatedMessageRow shouldAnimate={shouldAnimate} isOutgoing={isUser}>
        <View
          style={[
            styles.messageBubbleWrapper,
            isUser ? styles.userBubbleWrapper : styles.agentBubbleWrapper,
            { marginTop: isFirstInGroup ? 10 : 3 },
          ]}
        >
          <Pressable
            onPress={() => {
              if (msg.status === 'failed' && isUser) {
                onRetry(msg);
              } else {
                onToggleSelect(msg.id);
              }
            }}
            style={({ pressed }) => [
              styles.messageBubble,
              isUser
                ? {
                    backgroundColor: theme.outgoingBubbleBg,
                    borderWidth: 1,
                    borderColor: theme.outgoingBorder,
                  }
                : {
                    backgroundColor: theme.incomingBubbleBg,
                    borderWidth: 1,
                    borderColor: theme.incomingBorder,
                  },
              cornerStyle,
              pressed && { opacity: 0.92 },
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
                onActivateAudio={onActivateAudio}
                onOpenLightbox={onOpenLightbox}
              />
            )}

            {hasText && (
              <Text
                style={[
                  styles.messageText,
                  { color: isUser ? '#ffffff' : theme.incomingText },
                  attachments.length > 0 && { marginTop: 6 },
                ]}
              >
                {msg.text}
              </Text>
            )}
          </Pressable>
        </View>

        {showMetaLine && (
          <View
            style={[
              styles.externalStatusRow,
              isUser ? styles.externalStatusRight : styles.externalStatusLeft,
            ]}
          >
            {isUser ? (
              <View style={styles.statusCluster}>
                <Text
                  style={[
                    styles.externalStatusText,
                    { color: msg.status === 'failed' ? '#e11d48' : theme.metaText },
                  ]}
                >
                  {time12h ? `${time12h} · ${getStatusText(msg)}` : getStatusText(msg)}
                </Text>
                <MessageStatusTicks
                  status={msg.status}
                  deliveredAt={msg.delivered_at}
                  isRead={msg.is_read}
                  color={theme.metaText}
                  onRetry={() => onRetry(msg)}
                />
              </View>
            ) : (
              <Text style={[styles.externalStatusText, { color: theme.metaText }]}>
                {time12h}
              </Text>
            )}
          </View>
        )}
      </AnimatedMessageRow>
    </View>
  );
});

export default function ChatThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const threadId = Array.isArray(id) ? id[0] : id;

  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { refreshCounts } = useNotification();

  const [thread, setThread] = useState<Conversation | null>(
    () => getChatThread(threadId) || null
  );
  const [loadingThread, setLoadingThread] = useState<boolean>(
    () => !getChatThread(threadId)
  );
  const [themeId, setThemeId] = useState<ChatThemeId>(() => getChatThemePreference());

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  // Rich media & modal sheets
  const [stagedAttachments, setStagedAttachments] = useState<StagedChatAttachment[]>([]);
  const [attachmentSheetVisible, setAttachmentSheetVisible] = useState(false);
  const [templatesSheetVisible, setTemplatesSheetVisible] = useState(false);
  const [optionsModalVisible, setOptionsModalVisible] = useState(false);
  const [safetyModalVisible, setSafetyModalVisible] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [processingMedia, setProcessingMedia] = useState(false);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    visible: boolean;
    images: LightboxImage[];
    initialIndex: number;
  }>({ visible: false, images: [], initialIndex: 0 });
  const [cardExpandedState, setCardExpandedState] = useState(true);

  const retryPayloadMapRef = useRef<
    Map<string, { staged?: StagedChatAttachment[]; uploaded?: ChatAttachment[] }>
  >(new Map());
  const liveAnimatedMsgIdsRef = useRef<Set<string>>(new Set());
  const chatScrollViewRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const chatInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const attachRotate = useSharedValue(0);
  const composerActionScale = useSharedValue(1);
  const propertyCardProgress = useSharedValue(1);
  const isCardExpanded = useSharedValue(1);
  const lastChatScrollY = useSharedValue(0);

  const keyboard = useAnimatedKeyboard({
    isStatusBarTranslucentAndroid: true,
    isNavigationBarTranslucentAndroid: true,
  });

  const theme = CHAT_THEMES[themeId] || CHAT_THEMES.atelier;
  const hasComposerContent = Boolean(
    replyText.trim().length > 0 || stagedAttachments.length > 0
  );
  const restingBottom = insets.bottom > 0 ? insets.bottom + 8 : 12;

  useEffect(() => {
    attachRotate.value = withSpring(attachmentSheetVisible ? 45 : 0, SPRINGS.snappy);
  }, [attachmentSheetVisible, attachRotate]);

  useEffect(() => {
    composerActionScale.value = 0.86;
    composerActionScale.value = withSpring(1, SPRINGS.snappy);
  }, [hasComposerContent, composerActionScale]);

  const scheduleScrollToEnd = useCallback((delayMs = 80) => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      scrollTimerRef.current = null;
      (chatScrollViewRef.current as any)?.scrollToEnd?.({ animated: true });
    }, delayMs);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const sub = Keyboard.addListener(showEvent, () => {
      scheduleScrollToEnd(40);
    });
    return () => sub.remove();
  }, [scheduleScrollToEnd]);

  useEffect(() => {
    return () => {
      cancelAnimation(attachRotate);
      cancelAnimation(composerActionScale);
      cancelAnimation(propertyCardProgress);
      cancelAnimation(isCardExpanded);
      cancelAnimation(lastChatScrollY);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
    };
  }, [
    attachRotate,
    composerActionScale,
    propertyCardProgress,
    isCardExpanded,
    lastChatScrollY,
  ]);

  // Hydrate thread if navigated cold without cache
  useEffect(() => {
    if (thread || !threadId || !user?.id) {
      setLoadingThread(false);
      return;
    }
    let mounted = true;
    setLoadingThread(true);
    getUserConversations(user.id)
      .then((list) => {
        if (!mounted) return;
        const found = (list || []).find((c) => c.id === threadId) || null;
        if (found) {
          primeChatThread(found);
          setThread(found);
        }
        setLoadingThread(false);
      })
      .catch(() => {
        if (mounted) setLoadingThread(false);
      });
    return () => {
      mounted = false;
    };
  }, [thread, threadId, user?.id]);

  const hydrateSignedUrls = useCallback(async (msgs: ChatMessage[]) => {
    const paths = collectChatAttachmentPaths(msgs);
    if (paths.length === 0) return;
    const map = await getSignedChatAttachmentUrls(paths);
    if (Object.keys(map).length > 0) {
      setSignedUrls((prev) => ({ ...prev, ...map }));
    }
  }, []);

  // Load messages + subscribe to Realtime delivery & read receipts
  useEffect(() => {
    if (!thread?.id || !user?.id) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }

    let isMounted = true;
    liveAnimatedMsgIdsRef.current.clear();
    setLoadingMessages(true);

    markMessagesAsDelivered(thread.id, user.id).catch(console.error);
    markConversationMessagesAsRead(thread.id, user.id)
      .then(() => {
        if (isMounted) {
          refreshCounts();
          notifyChatPrefsChange();
        }
      })
      .catch((err) => console.error('[Chat] Error marking read:', err));

    getConversationMessages(thread.id)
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
          scheduleScrollToEnd(90);
        }
      })
      .catch((err) => {
        console.error('[Chat] Error loading messages:', err);
        if (isMounted) setLoadingMessages(false);
      });

    const unsubscribe = subscribeToConversationMessages(
      thread.id,
      (newMsg) => {
        if (!isMounted) return;
        if (getMessageAttachments(newMsg).length > 0) {
          hydrateSignedUrls([newMsg]).catch(console.error);
        }

        if (newMsg.sender_id !== user.id) {
          markMessagesAsDelivered(thread.id, user.id).catch(console.error);
          markConversationMessagesAsRead(thread.id, user.id)
            .then(() => {
              refreshCounts();
              notifyChatPrefsChange();
            })
            .catch((err) => console.error('[Chat] Error marking incoming read:', err));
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

        scheduleScrollToEnd(50);
      },
      (updatedMsg) => {
        if (!isMounted) return;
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
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [thread?.id, user?.id, refreshCounts, hydrateSignedUrls, scheduleScrollToEnd]);

  // Animated UI-Thread Styles
  const dockKeyboardStyle = useAnimatedStyle(() => {
    const kbH = keyboard.height.value;
    if (kbH <= 0) return { transform: [{ translateY: 0 }] };
    const lift = Math.max(0, kbH - restingBottom + 8);
    return { transform: [{ translateY: -lift }] };
  }, [restingBottom]);

  const scrollKeyboardSpacerStyle = useAnimatedStyle(() => {
    const kbH = keyboard.height.value;
    if (kbH <= 0) return { height: 0 };
    return { height: Math.max(0, kbH - restingBottom + 8) };
  }, [restingBottom]);

  const attachPlusStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${attachRotate.value}deg` }],
  }));

  const composerActionAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: composerActionScale.value }],
  }));

  const propertyCardSlideStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      propertyCardProgress.value,
      [0, 0.25, 1],
      [0, 0, 1],
      Extrapolation.CLAMP
    ),
    transform: [
      {
        translateY: interpolate(
          propertyCardProgress.value,
          [0, 1],
          [-96, 0],
          Extrapolation.CLAMP
        ),
      },
    ],
  }));

  const headerExpandedTitleStyle = useAnimatedStyle(() => ({
    opacity: propertyCardProgress.value,
  }));

  const headerCollapsedTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(propertyCardProgress.value, [0, 1], [1, 0], Extrapolation.CLAMP),
  }));

  const headerChevronAnimStyle = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: `${interpolate(propertyCardProgress.value, [0, 1], [0, 180], Extrapolation.CLAMP)}deg`,
      },
    ],
  }));

  // Simultaneous Scroll + Pan Gestures so swipe-up works even on short/non-scrollable chats
  const chatScrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      lastChatScrollY.value = event.contentOffset.y;
    },
  });

  const nativeScrollGesture = useMemo(() => Gesture.Native(), []);

  const swipeCardGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-14, 14])
        .failOffsetX([-20, 20])
        .simultaneousWithExternalGesture(nativeScrollGesture)
        .onUpdate((e) => {
          'worklet';
          if (e.translationY < -26 && isCardExpanded.value === 1) {
            isCardExpanded.value = 0;
            propertyCardProgress.value = withSpring(0, SPRINGS.gentle);
            runOnJS(setCardExpandedState)(false);
          } else if (
            isCardExpanded.value === 0 &&
            ((e.translationY > 36 && lastChatScrollY.value <= 24) || e.translationY > 72)
          ) {
            isCardExpanded.value = 1;
            propertyCardProgress.value = withSpring(1, SPRINGS.gentle);
            runOnJS(setCardExpandedState)(true);
          }
        }),
    [nativeScrollGesture, isCardExpanded, propertyCardProgress, lastChatScrollY]
  );

  const handleTogglePropertyCard = useCallback(() => {
    triggerSelectionHaptic();
    const expand = isCardExpanded.value === 0;
    isCardExpanded.value = expand ? 1 : 0;
    setCardExpandedState(expand);
    propertyCardProgress.value = withSpring(expand ? 1 : 0, SPRINGS.gentle);
  }, [isCardExpanded, propertyCardProgress]);

  const handleToggleSelectMsg = useCallback((msgId: string) => {
    triggerSelectionHaptic();
    setSelectedMsgId((prev) => (prev === msgId ? null : msgId));
  }, []);

  const handleOpenLightbox = useCallback((images: LightboxImage[], initialIndex: number) => {
    setLightboxState({ visible: true, images, initialIndex });
  }, []);

  const isSelectedBuyer = thread?.buyer_id === user?.id;
  const selectedOther = isSelectedBuyer ? thread?.owner : thread?.buyer;
  const selectedOtherName =
    selectedOther?.full_name ||
    (isSelectedBuyer ? 'Property Advisor' : 'Prospective Buyer');
  const selectedOtherAvatar = selectedOther?.avatar_url || DEFAULT_AVATAR;

  const selectedPropPrice = (thread?.properties as any)?.price;
  const formattedSelectedPropPrice =
    typeof selectedPropPrice === 'number' && selectedPropPrice > 0
      ? formatINRCompact(selectedPropPrice)
      : null;

  const selectedPropTitle = thread?.properties?.title || selectedOtherName;
  const selectedPropThumb =
    thread?.properties?.property_media?.[0]?.url || DEFAULT_PROP_THUMB;
  const hasSelectedProperty = Boolean(thread?.properties);

  const rawPhone =
    selectedOther?.phone_number || (thread?.properties as any)?.phone || '';
  const phoneDigits = String(rawPhone).replace(/[^\d]/g, '');
  const hasWhatsAppPhone = phoneDigits.length > 0;

  const roleTemplates = useMemo(
    () =>
      buildChatTemplates({
        isBuyer: Boolean(isSelectedBuyer),
        propertyTitle: thread?.properties?.title,
      }),
    [isSelectedBuyer, thread?.properties?.title]
  );

  const matchedTemplates = useMemo(
    () => matchChatTemplates(replyText, roleTemplates),
    [replyText, roleTemplates]
  );

  const showPredictiveStrip =
    !isRecordingVoice &&
    !attachmentSheetVisible &&
    !templatesSheetVisible &&
    matchedTemplates.length > 0;

  const handleAutofillTemplate = useCallback((template: ChatTemplateItem) => {
    triggerSelectionHaptic();
    setTemplatesSheetVisible(false);
    setAttachmentSheetVisible(false);
    setReplyText(template.message);
    requestAnimationFrame(() => {
      chatInputRef.current?.focus();
    });
  }, []);

  const handleOpenListingFromChat = useCallback(() => {
    if (!thread?.property_id || navLockRef.current) return;
    navLockRef.current = true;
    if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
    navLockTimerRef.current = setTimeout(() => {
      navLockRef.current = false;
      navLockTimerRef.current = null;
    }, 450);

    triggerSelectionHaptic();
    Keyboard.dismiss();
    openPropertyInstant(
      navigation,
      router,
      thread.properties || { id: thread.property_id }
    );
  }, [thread, navigation, router]);

  const handleOpenWhatsApp = async () => {
    triggerSelectionHaptic();
    if (!hasWhatsAppPhone) {
      Alert.alert(
        'WhatsApp Unavailable',
        `${selectedOtherName} has not added a phone number yet.`
      );
      return;
    }

    let digits = phoneDigits;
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
    if ((!text && activeStaged.length === 0) || !thread?.id || !user?.id || sending) {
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
      conversation_id: thread.id,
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
    scheduleScrollToEnd(40);

    try {
      let uploadedAttachments: ChatAttachment[] = [];
      if (activeStaged.length > 0) {
        uploadedAttachments = await uploadStagedBatch(thread.id, activeStaged);
        retryPayloadMapRef.current.set(clientTempId, { uploaded: uploadedAttachments });
      }

      const res = await sendChatMessage(thread.id, user.id, text, {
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
        const updatedPreview = formatMessagePreview(text, uploadedAttachments);
        const updatedThread = {
          ...thread,
          last_message: updatedPreview,
          last_message_at: new Date().toISOString(),
        };
        primeChatThread(updatedThread);
        setThread(updatedThread);
        notifyChatPrefsChange();
      } else {
        if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
          retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' } : m))
        );
      }
    } catch (err) {
      console.error('[Chat] Error sending message:', err);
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

  const resendMessage = useCallback(
    async (failedMsg: ChatMessage) => {
      if (!thread?.id || !user?.id) return;
      triggerSelectionHaptic();

      const tempKey = failedMsg.client_temp_id || failedMsg.id;
      const retryData = retryPayloadMapRef.current.get(tempKey);

      setMessages((prev) =>
        prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'sending' } : m))
      );

      try {
        let uploadedAttachments: ChatAttachment[] = retryData?.uploaded || [];
        if (uploadedAttachments.length === 0 && retryData?.staged && retryData.staged.length > 0) {
          uploadedAttachments = await uploadStagedBatch(thread.id, retryData.staged);
          retryPayloadMapRef.current.set(tempKey, { uploaded: uploadedAttachments });
        }

        const res = await sendChatMessage(thread.id, user.id, failedMsg.text, {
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
          notifyChatPrefsChange();
        } else {
          setMessages((prev) =>
            prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'failed' } : m))
          );
        }
      } catch (err) {
        console.error('[Chat] Error resending message:', err);
        setMessages((prev) =>
          prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'failed' } : m))
        );
      }
    },
    [thread?.id, user?.id, hydrateSignedUrls]
  );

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

  const handleSelectTheme = (nextThemeId: ChatThemeId) => {
    setChatThemePreference(nextThemeId);
    setThemeId(nextThemeId);
    notifyChatPrefsChange();
  };

  const handleSubmitReport = (reason: string, note: string) => {
    if (!thread) return;
    recordChatReport({
      conversationId: thread.id,
      reportedUserId: selectedOther?.id,
      reason,
      note: note || undefined,
      createdAt: new Date().toISOString(),
    });
    triggerSuccessHaptic();
    Alert.alert(
      'Report Submitted',
      'Thank you. Our Trust & Concierge team will review this conversation shortly.'
    );
  };

  const handleBlockUser = () => {
    if (!thread) return;
    Alert.alert(
      `Block ${selectedOtherName}?`,
      'You will no longer see conversations with this person in your Messages inbox.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            if (selectedOther?.id) {
              blockUserId(selectedOther.id);
            }
            hideThreadId(thread.id);
            notifyChatPrefsChange();
            router.back();
          },
        },
      ]
    );
  };

  const handleDeleteChat = () => {
    if (!thread) return;
    Alert.alert(
      'Delete Chat?',
      'This removes the conversation from your inbox. You can restore hidden chats anytime from Messages options.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            hideThreadId(thread.id);
            notifyChatPrefsChange();
            router.back();
          },
        },
      ]
    );
  };

  if (loadingThread) {
    return (
      <View style={[styles.fallbackRoot, { backgroundColor: theme.canvasBg }]}>
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
        <ActivityIndicator size="large" color={COLORS.brandRose} />
      </View>
    );
  }

  if (!thread || !user) {
    return (
      <View style={[styles.fallbackRoot, { backgroundColor: theme.canvasBg }]}>
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
        <Text style={[styles.fallbackTitle, { color: theme.incomingText }]}>
          Conversation Unavailable
        </Text>
        <TouchableOpacity
          style={styles.fallbackBackBtn}
          activeOpacity={0.8}
          onPress={() => router.back()}
        >
          <Text style={styles.fallbackBackText}>Back to Messages</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const chatScrollTopPad = insets.top + (hasSelectedProperty ? 160 : 68);
  const chatScrollBottomPad =
    restingBottom +
    96 +
    (stagedAttachments.length > 0 ? 80 : 0) +
    (showPredictiveStrip ? 56 : 0);

  return (
    <View style={[styles.root, { backgroundColor: theme.canvasBg }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* 1. Hardware-Cached 120fps Vector Doodle Backdrop */}
      <ChatWallpaper themeId={themeId} />

      {/* 2. Messages Stream Wrapped with Simultaneous Native-Scroll + Pan Gestures */}
      {loadingMessages ? (
        <View style={[styles.messagesLoadingWrap, { paddingTop: insets.top + 164 }]}>
          <View
            style={[
              styles.msgSkeletonBubble,
              styles.msgSkeletonLeft,
              {
                width: '66%',
                backgroundColor: theme.isDark ? 'rgba(255,255,255,0.08)' : '#e7e0d6',
              },
            ]}
          />
          <View
            style={[
              styles.msgSkeletonBubble,
              styles.msgSkeletonRight,
              {
                width: '52%',
                backgroundColor: theme.isDark ? 'rgba(225,29,72,0.28)' : '#f3d5dc',
              },
            ]}
          />
          <View
            style={[
              styles.msgSkeletonBubble,
              styles.msgSkeletonLeft,
              {
                width: '72%',
                backgroundColor: theme.isDark ? 'rgba(255,255,255,0.08)' : '#e7e0d6',
              },
            ]}
          />
        </View>
      ) : (
        <GestureDetector gesture={swipeCardGesture}>
          <GestureDetector gesture={nativeScrollGesture}>
            <Animated.ScrollView
              ref={chatScrollViewRef}
              style={styles.scrollView}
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
              {/* Centered Compact Safety Pill */}
              <TouchableOpacity
                activeOpacity={0.82}
                style={[
                  styles.safetyNoticePill,
                  theme.isDark && styles.safetyNoticePillDark,
                ]}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSafetyModalVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="View chat safety tips"
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={14}
                  color={theme.isDark ? '#fbbf24' : '#b45309'}
                  style={styles.safetyNoticeIcon}
                />
                <Text
                  style={[
                    styles.safetyNoticeText,
                    theme.isDark && styles.safetyNoticeTextDark,
                  ]}
                >
                  Stay safe: Avoid sharing personal details or making advance payments without verification.{' '}
                  <Text
                    style={[
                      styles.safetyLearnMore,
                      theme.isDark && styles.safetyLearnMoreDark,
                    ]}
                  >
                    Learn more
                  </Text>
                </Text>
              </TouchableOpacity>

              {/* First-Time Contact Starter Card or Memoized Messages */}
              {messages.length === 0 ? (
                <View
                  style={[
                    styles.firstContactCard,
                    theme.isDark && styles.firstContactCardDark,
                  ]}
                >
                  {Platform.OS === 'ios' && (
                    <BlurView
                      intensity={80}
                      tint={theme.isDark ? 'dark' : 'systemChromeMaterialLight'}
                      style={StyleSheet.absoluteFill}
                      pointerEvents="none"
                    />
                  )}
                  <View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        backgroundColor: theme.isDark
                          ? 'rgba(30, 41, 59, 0.86)'
                          : 'rgba(255, 255, 255, 0.90)',
                      },
                    ]}
                  />
                  <View style={styles.firstContactInner}>
                    <View style={styles.firstContactIcon}>
                      <Ionicons name="sparkles" size={22} color={COLORS.brandRose} />
                    </View>
                    <Text
                      style={[
                        styles.firstContactTitle,
                        { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                      ]}
                    >
                      Start Your Inquiry
                    </Text>
                    <Text style={[styles.firstContactSub, { color: theme.metaText }]}>
                      Tap a suggestion to autofill and customize
                    </Text>

                    <View
                      style={[
                        styles.firstContactList,
                        theme.isDark && styles.firstContactListDark,
                      ]}
                    >
                      {roleTemplates.slice(0, 4).map((tpl, tplIdx) => (
                        <React.Fragment key={tpl.id}>
                          <TouchableOpacity
                            activeOpacity={0.76}
                            style={styles.firstContactRow}
                            onPress={() => handleAutofillTemplate(tpl)}
                          >
                            <View
                              style={[
                                styles.firstContactRowBadge,
                                { backgroundColor: tpl.accentBg },
                              ]}
                            >
                              <Ionicons
                                name={tpl.icon}
                                size={15}
                                color={tpl.accentColor}
                              />
                            </View>
                            <View style={styles.firstContactRowText}>
                              <Text
                                style={[
                                  styles.firstContactRowLabel,
                                  { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                                ]}
                                numberOfLines={1}
                              >
                                {tpl.label}
                              </Text>
                              <Text
                                style={[
                                  styles.firstContactRowPreview,
                                  { color: theme.metaText },
                                ]}
                                numberOfLines={1}
                              >
                                {tpl.message}
                              </Text>
                            </View>
                            <Ionicons
                              name="return-down-back-outline"
                              size={14}
                              color={theme.metaText}
                            />
                          </TouchableOpacity>
                          {tplIdx < 3 && (
                            <View
                              style={[
                                styles.firstContactDivider,
                                theme.isDark && { backgroundColor: 'rgba(255,255,255,0.08)' },
                              ]}
                            />
                          )}
                        </React.Fragment>
                      ))}
                    </View>
                  </View>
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

                  const animKey = msg.client_temp_id || msg.id;
                  const shouldAnimate =
                    Boolean(animKey && liveAnimatedMsgIdsRef.current.has(animKey)) ||
                    Boolean(msg.id && liveAnimatedMsgIdsRef.current.has(msg.id));

                  return (
                    <MessageBubbleRow
                      key={`${msg.id || 'msg'}-${idx}`}
                      msg={msg}
                      isUser={isUser}
                      isFirstInGroup={isFirstInGroup}
                      isLastInGroup={isLastInGroup}
                      isLastMessage={idx === messages.length - 1}
                      isSelected={selectedMsgId === msg.id}
                      showDatePill={showDatePill}
                      shouldAnimate={shouldAnimate}
                      dateLabel={showDatePill ? formatChatDateLabel(msg.created_at) : ''}
                      signedUrls={signedUrls}
                      activeAudioId={activeAudioId}
                      theme={theme}
                      onActivateAudio={setActiveAudioId}
                      onToggleSelect={handleToggleSelectMsg}
                      onOpenLightbox={handleOpenLightbox}
                      onRetry={resendMessage}
                    />
                  );
                })
              )}

              {/* Smooth UI-Thread Keyboard Bottom Spacer */}
              <Animated.View style={scrollKeyboardSpacerStyle} />
            </Animated.ScrollView>
          </GestureDetector>
        </GestureDetector>
      )}

      {/* 3. GPU-Only Sliding Editorial Property Card Behind Slim Top Bar */}
      {thread.properties && (
        <Animated.View
          pointerEvents={cardExpandedState ? 'auto' : 'none'}
          style={[
            styles.propertyCardLayer,
            { top: insets.top + 58 },
            propertyCardSlideStyle,
          ]}
        >
          <View style={styles.propertyCardGlass}>
            {Platform.OS === 'ios' && (
              <BlurView
                intensity={84}
                tint={theme.isDark ? 'dark' : 'systemChromeMaterialLight'}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
            )}
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: theme.headerVeil }]}
            />
            <View
              style={[
                styles.propertyExpandDivider,
                theme.isDark && { backgroundColor: 'rgba(255,255,255,0.08)' },
              ]}
            />
            <View style={styles.propertyExpandRow}>
              <Image
                source={{ uri: selectedPropThumb }}
                fadeDuration={0}
                style={styles.propertyExpandThumb}
              />
              <View style={styles.propertyExpandInfo}>
                <Text
                  style={[
                    styles.propertyExpandTitle,
                    { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                  ]}
                  numberOfLines={2}
                >
                  {thread.properties.title}
                </Text>
                <View style={styles.propertyExpandAddressRow}>
                  <Ionicons
                    name="location-outline"
                    size={11}
                    color={theme.metaText}
                    style={{ marginRight: 3 }}
                  />
                  <Text
                    style={[styles.propertyExpandAddress, { color: theme.metaText }]}
                    numberOfLines={1}
                  >
                    {thread.properties.address || 'Verified luxury residence'}
                  </Text>
                </View>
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
          </View>

          <LinearGradient
            pointerEvents="none"
            colors={[theme.mistSolid, theme.mistClear]}
            style={styles.headerMist}
          />
        </Animated.View>
      )}

      {/* 4. Dynamic Cross-Fading Slim Top Header Bar */}
      <View style={[styles.slimHeaderWrap, { paddingTop: insets.top }]} pointerEvents="box-none">
        {Platform.OS === 'ios' && (
          <BlurView
            intensity={86}
            tint={theme.isDark ? 'dark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.headerVeil }]}
        />

        <View style={styles.modalHeaderRow}>
          <TouchableOpacity
            style={[
              styles.modalBackBtn,
              theme.isDark && { backgroundColor: 'rgba(255,255,255,0.10)' },
            ]}
            activeOpacity={0.75}
            onPress={() => {
              triggerSelectionHaptic();
              Keyboard.dismiss();
              router.back();
            }}
            accessibilityRole="button"
            accessibilityLabel="Back to messages"
          >
            <Ionicons
              name="chevron-back"
              size={21}
              color={theme.isDark ? '#f8fafc' : COLORS.inkPrimary}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.modalPropertyCenterBtn}
            activeOpacity={hasSelectedProperty ? 0.78 : 1}
            onPress={hasSelectedProperty ? handleTogglePropertyCard : undefined}
            accessibilityRole={hasSelectedProperty ? 'button' : undefined}
            accessibilityLabel={
              hasSelectedProperty ? 'Toggle property details card' : undefined
            }
          >
            <View style={styles.headerThumbWrap}>
              <Image
                source={{ uri: selectedOtherAvatar }}
                fadeDuration={0}
                style={styles.headerPersonAvatar}
              />
              <View style={styles.headerLiveDot} />
            </View>

            {/* Cross-fading title slot: Expanded = Person Name; Collapsed = Property Name */}
            <View style={styles.headerTitleSlot} pointerEvents="none">
              <Animated.View style={[styles.headerTextLayer, headerExpandedTitleStyle]}>
                <View style={styles.headerTitleRow}>
                  <Text
                    style={[
                      styles.modalHeaderName,
                      { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {selectedOtherName}
                  </Text>
                  {hasSelectedProperty && (
                    <Animated.View style={[styles.headerChevronWrap, headerChevronAnimStyle]}>
                      <Ionicons name="chevron-down" size={13} color={theme.metaText} />
                    </Animated.View>
                  )}
                </View>
                <Text
                  style={[styles.modalHeaderSub, { color: theme.metaText }]}
                  numberOfLines={1}
                >
                  {isSelectedBuyer ? 'Verified Owner' : 'Prospective Buyer'}
                </Text>
              </Animated.View>

              <Animated.View style={[styles.headerTextLayer, headerCollapsedTitleStyle]}>
                <View style={styles.headerTitleRow}>
                  <Text
                    style={[
                      styles.modalHeaderName,
                      { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {selectedPropTitle}
                  </Text>
                  {hasSelectedProperty && (
                    <Animated.View style={[styles.headerChevronWrap, headerChevronAnimStyle]}>
                      <Ionicons name="chevron-down" size={13} color={theme.metaText} />
                    </Animated.View>
                  )}
                </View>
                <Text
                  style={[styles.modalHeaderSub, { color: theme.metaText }]}
                  numberOfLines={1}
                >
                  {formattedSelectedPropPrice
                    ? `${selectedOtherName} · ${formattedSelectedPropPrice}`
                    : selectedOtherName}
                </Text>
              </Animated.View>
            </View>
          </TouchableOpacity>

          <View style={styles.headerActionsCluster}>
            <TouchableOpacity
              style={[
                styles.whatsappButton,
                !hasWhatsAppPhone &&
                  (theme.isDark ? styles.whatsappButtonDisabledDark : styles.whatsappButtonDisabled),
              ]}
              activeOpacity={0.78}
              onPress={handleOpenWhatsApp}
              accessibilityRole="button"
              accessibilityState={{ disabled: !hasWhatsAppPhone }}
              accessibilityLabel={
                hasWhatsAppPhone ? 'Message on WhatsApp' : 'WhatsApp unavailable'
              }
            >
              <Ionicons
                name="logo-whatsapp"
                size={19}
                color={hasWhatsAppPhone ? '#16a34a' : '#94a3b8'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.overflowMenuBtn,
                theme.isDark && { backgroundColor: 'rgba(255,255,255,0.10)' },
              ]}
              activeOpacity={0.78}
              onPress={() => {
                triggerSelectionHaptic();
                Keyboard.dismiss();
                setOptionsModalVisible(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Conversation options"
            >
              <Ionicons
                name="ellipsis-vertical"
                size={18}
                color={theme.isDark ? '#f8fafc' : COLORS.inkPrimary}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 5. 0ms UI-Thread Keyboard-Synced Floating Liquid-Glass Bottom Dock */}
      <Animated.View
        style={[styles.floatingDockWrap, dockKeyboardStyle]}
        pointerEvents="box-none"
      >
        <LinearGradient
          pointerEvents="none"
          colors={[theme.mistClear, theme.mistSolid, theme.mistSolid]}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />

        <View style={[styles.floatingDockInner, { paddingBottom: restingBottom }]}>
          {showPredictiveStrip && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.predictiveStrip}
              contentContainerStyle={styles.predictiveContent}
              keyboardShouldPersistTaps="handled"
            >
              {matchedTemplates.map((tpl) => (
                <TouchableOpacity
                  key={tpl.id}
                  activeOpacity={0.78}
                  style={[
                    styles.predictiveChip,
                    theme.isDark && styles.predictiveChipDark,
                  ]}
                  onPress={() => handleAutofillTemplate(tpl)}
                  accessibilityRole="button"
                  accessibilityLabel={`Autofill ${tpl.label}`}
                >
                  <View
                    style={[
                      styles.predictiveChipIcon,
                      { backgroundColor: tpl.accentBg },
                    ]}
                  >
                    <Ionicons name={tpl.icon} size={13} color={tpl.accentColor} />
                  </View>
                  <View style={styles.predictiveChipTextCol}>
                    <Text
                      style={[
                        styles.predictiveChipLabel,
                        { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                      ]}
                      numberOfLines={1}
                    >
                      {tpl.label}
                    </Text>
                    <Text
                      style={[styles.predictiveChipPreview, { color: theme.metaText }]}
                      numberOfLines={1}
                    >
                      {tpl.message}
                    </Text>
                  </View>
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
                styles.composerCapsule,
                theme.isDark && styles.composerCapsuleDark,
              ]}
            >
              {Platform.OS === 'ios' && (
                <BlurView
                  intensity={84}
                  tint={theme.isDark ? 'dark' : 'systemChromeMaterialLight'}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
              )}
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: theme.isDark
                      ? Platform.OS === 'ios'
                        ? 'rgba(30, 41, 59, 0.82)'
                        : 'rgba(30, 41, 59, 0.96)'
                      : Platform.OS === 'ios'
                        ? 'rgba(255, 255, 255, 0.80)'
                        : 'rgba(255, 255, 255, 0.97)',
                  },
                ]}
              />

              <View style={styles.composerRow}>
                <TouchableOpacity
                  style={[
                    styles.attachButton,
                    theme.isDark && { backgroundColor: 'rgba(255,255,255,0.10)' },
                    attachmentSheetVisible && styles.attachButtonActive,
                  ]}
                  onPress={() => {
                    triggerSelectionHaptic();
                    Keyboard.dismiss();
                    setTemplatesSheetVisible(false);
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
                        size={22}
                        color={
                          attachmentSheetVisible
                            ? '#ffffff'
                            : theme.isDark
                              ? '#f8fafc'
                              : COLORS.inkPrimary
                        }
                      />
                    </Animated.View>
                  )}
                </TouchableOpacity>

                {/* Show Templates sparkle button ONLY when input is empty */}
                {replyText.length === 0 && (
                  <TouchableOpacity
                    style={[
                      styles.templatesButton,
                      templatesSheetVisible && styles.templatesButtonActive,
                    ]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      Keyboard.dismiss();
                      setAttachmentSheetVisible(false);
                      setTemplatesSheetVisible((v) => !v);
                    }}
                    disabled={sending}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Message templates"
                  >
                    <Ionicons
                      name={templatesSheetVisible ? 'sparkles' : 'sparkles-outline'}
                      size={17}
                      color={templatesSheetVisible ? '#ffffff' : COLORS.brandRose}
                    />
                  </TouchableOpacity>
                )}

                <TextInput
                  ref={chatInputRef}
                  style={[
                    styles.chatInput,
                    { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                  ]}
                  placeholder="Message..."
                  placeholderTextColor={theme.isDark ? '#94a3b8' : COLORS.inkSubtle}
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
                        setAttachmentSheetVisible(false);
                        setTemplatesSheetVisible(false);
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
      </Animated.View>

      {/* Modals & Popovers */}
      <ChatAttachmentSheet
        visible={attachmentSheetVisible}
        onClose={() => setAttachmentSheetVisible(false)}
        onPickCamera={handlePickCamera}
        onPickLibrary={handlePickLibrary}
        onPickDocument={handlePickDocument}
        accentColor={COLORS.brandRose}
        bottomOffset={restingBottom + 62}
      />

      <ChatTemplatesSheet
        visible={templatesSheetVisible}
        templates={roleTemplates}
        onClose={() => setTemplatesSheetVisible(false)}
        onSelectTemplate={handleAutofillTemplate}
        bottomOffset={restingBottom + 62}
      />

      <ChatOptionsModal
        visible={optionsModalVisible}
        onClose={() => setOptionsModalVisible(false)}
        otherName={selectedOtherName}
        hasProperty={hasSelectedProperty}
        activeThemeId={themeId}
        onSelectTheme={handleSelectTheme}
        onViewProperty={handleOpenListingFromChat}
        onSubmitReport={handleSubmitReport}
        onBlockUser={handleBlockUser}
        onDeleteChat={handleDeleteChat}
      />

      {/* Safety Guide Read-More Modal */}
      <Modal
        visible={safetyModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
        onRequestClose={() => setSafetyModalVisible(false)}
      >
        <Pressable
          style={styles.safetyBackdrop}
          onPress={() => setSafetyModalVisible(false)}
        >
          <Pressable
            style={styles.safetyModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            {Platform.OS === 'ios' && (
              <BlurView
                intensity={88}
                tint="systemChromeMaterialLight"
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
            )}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.safetyModalVeil]} />

            <View style={styles.safetyModalInner}>
              <View style={styles.safetyShieldCircle}>
                <Ionicons name="shield-checkmark" size={24} color="#b45309" />
              </View>
              <Text style={styles.safetyModalTitle}>Concierge Safety Tips</Text>

              <View style={styles.safetyTipsList}>
                {SAFETY_TIPS.map((tip) => (
                  <View key={tip.title} style={styles.safetyTipRow}>
                    <View style={styles.safetyTipIcon}>
                      <Ionicons name={tip.icon} size={16} color="#b45309" />
                    </View>
                    <View style={styles.safetyTipTextCol}>
                      <Text style={styles.safetyTipTitle}>{tip.title}</Text>
                      <Text style={styles.safetyTipDesc}>{tip.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                style={styles.safetyGotItBtn}
                activeOpacity={0.82}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSafetyModalVisible(false);
                }}
              >
                <Text style={styles.safetyGotItText}>Got it</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <ChatImageLightboxModal
        visible={lightboxState.visible}
        images={lightboxState.images}
        initialIndex={lightboxState.initialIndex}
        onClose={() => setLightboxState((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  fallbackRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 16,
  },
  fallbackTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  fallbackBackBtn: {
    backgroundColor: COLORS.brandRose,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADII.pill,
  },
  fallbackBackText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },

  // Slim Top Header Bar
  slimHeaderWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 22,
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(15, 23, 42, 0.06)',
  },
  modalHeaderRow: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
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
  headerPersonAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
  },
  headerLiveDot: {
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
  headerTitleSlot: {
    flex: 1,
    height: 38,
    position: 'relative',
    justifyContent: 'center',
  },
  headerTextLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    justifyContent: 'center',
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
    letterSpacing: -0.2,
  },
  headerChevronWrap: {
    marginTop: 1,
  },
  modalHeaderSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  headerActionsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  whatsappButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e7f9ef',
    borderWidth: 1,
    borderColor: 'rgba(22, 163, 74, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  whatsappButtonDisabled: {
    backgroundColor: '#f1f5f9',
    borderColor: 'rgba(15, 23, 42, 0.08)',
    opacity: 0.65,
  },
  whatsappButtonDisabledDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    opacity: 0.65,
  },
  overflowMenuBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.055)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Sliding Editorial Property Showcase Card
  propertyCardLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 18,
  },
  propertyCardGlass: {
    overflow: 'hidden',
  },
  propertyExpandDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
    marginHorizontal: 12,
  },
  propertyExpandRow: {
    height: 92,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  propertyExpandThumb: {
    width: 88,
    height: 68,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  propertyExpandInfo: {
    flex: 1,
    marginHorizontal: 11,
    justifyContent: 'center',
  },
  propertyExpandTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  propertyExpandAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  propertyExpandAddress: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '500',
  },
  propertyExpandPrice: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.brandRose,
    marginTop: 3,
  },
  propertyExpandViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  propertyExpandViewText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandRose,
  },
  headerMist: {
    height: 10,
    width: '100%',
  },

  // Messages & Status
  messagesLoadingWrap: {
    flex: 1,
    paddingHorizontal: 16,
    gap: 14,
  },
  msgSkeletonBubble: {
    height: 46,
    borderRadius: 18,
  },
  msgSkeletonLeft: {
    alignSelf: 'flex-start',
  },
  msgSkeletonRight: {
    alignSelf: 'flex-end',
  },
  chatMessagesContent: {
    paddingHorizontal: 14,
  },
  safetyNoticePill: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 251, 240, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.24)',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 8,
    alignSelf: 'center',
    maxWidth: '94%',
    marginBottom: 10,
  },
  safetyNoticePillDark: {
    backgroundColor: 'rgba(30, 41, 59, 0.90)',
    borderColor: 'rgba(251, 191, 36, 0.28)',
  },
  safetyNoticeIcon: {
    marginRight: 7,
    marginTop: 1,
  },
  safetyNoticeText: {
    flexShrink: 1,
    fontSize: 11.5,
    lineHeight: 16,
    color: '#78350f',
    fontWeight: '500',
  },
  safetyNoticeTextDark: {
    color: '#fde68a',
  },
  safetyLearnMore: {
    color: '#b45309',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  safetyLearnMoreDark: {
    color: '#fbbf24',
  },

  // First-Time Contact Card
  firstContactCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    marginTop: 6,
  },
  firstContactCardDark: {
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  firstContactInner: {
    padding: 18,
    alignItems: 'center',
  },
  firstContactIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.brandRoseSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  firstContactTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    marginBottom: 3,
  },
  firstContactSub: {
    fontSize: 12.5,
    textAlign: 'center',
    marginBottom: 14,
  },
  firstContactList: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  firstContactListDark: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  firstContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  firstContactRowBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  firstContactRowText: {
    flex: 1,
  },
  firstContactRowLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  firstContactRowPreview: {
    fontSize: 11.5,
    marginTop: 1,
  },
  firstContactDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
    marginLeft: 52,
    marginRight: 12,
  },

  datePillWrap: {
    alignItems: 'center',
    marginVertical: 12,
  },
  datePill: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  datePillText: {
    fontSize: 11,
    fontWeight: '600',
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
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  externalStatusRow: {
    marginTop: 3,
    marginBottom: 2,
    paddingHorizontal: 4,
  },
  externalStatusRight: {
    alignItems: 'flex-end',
  },
  externalStatusLeft: {
    alignItems: 'flex-start',
  },
  statusCluster: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  externalStatusText: {
    fontSize: 11,
    fontWeight: '500',
  },

  // Bottom Floating Liquid-Glass Dock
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
  predictiveStrip: {
    marginBottom: 8,
    overflow: 'visible',
  },
  predictiveContent: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    gap: 8,
    alignItems: 'center',
  },
  predictiveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 46,
    borderRadius: 18,
    maxWidth: 250,
    gap: 8,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  predictiveChipDark: {
    backgroundColor: 'rgba(30, 41, 59, 0.95)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  predictiveChipIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  predictiveChipTextCol: {
    flex: 1,
  },
  predictiveChipLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  predictiveChipPreview: {
    fontSize: 11,
    marginTop: 1,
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
  composerCapsuleDark: {
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 7,
    paddingVertical: 6,
    gap: 5,
  },
  attachButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachButtonActive: {
    backgroundColor: COLORS.inkPrimary,
  },
  templatesButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.brandRoseSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  templatesButtonActive: {
    backgroundColor: COLORS.brandRose,
  },
  chatInput: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingHorizontal: 8,
    paddingTop: Platform.OS === 'ios' ? 9 : 8,
    paddingBottom: Platform.OS === 'ios' ? 9 : 8,
    minHeight: 38,
    maxHeight: 108,
    fontSize: 15,
    lineHeight: 20,
  },
  micButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.brandRoseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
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

  // Safety Guide Read-More Modal
  safetyBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  safetyModalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 26,
    elevation: 14,
  },
  safetyModalVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.84)' : 'rgba(255, 255, 255, 0.98)',
  },
  safetyModalInner: {
    padding: 22,
  },
  safetyShieldCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  safetyModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.inkPrimary,
    textAlign: 'center',
    marginBottom: 16,
  },
  safetyTipsList: {
    gap: 13,
    marginBottom: 20,
  },
  safetyTipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  safetyTipIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#fffbeb',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  safetyTipTextCol: {
    flex: 1,
  },
  safetyTipTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.inkPrimary,
  },
  safetyTipDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  safetyGotItBtn: {
    backgroundColor: COLORS.inkPrimary,
    borderRadius: RADII.pill,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyGotItText: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
