import React, {
  startTransition,
  useState,
  useEffect,
  useLayoutEffect,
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
  type NativeSyntheticEvent,
  type NativeScrollEvent,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedKeyboard,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useAuth,
  getConversationById,
  getConversationMessagesPage,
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
import { MessageStatusTicks } from '../MessageStatusTicks';
import { useNotification } from '../../context/NotificationContext';
import type { StagedChatAttachment } from './chatMediaUtils';
import type { ChatAttachmentSheetProps } from './ChatAttachmentSheet';
import type { ChatTemplatesSheetProps } from './ChatTemplatesSheet';
import type { ChatOptionsModalProps } from './ChatOptionsModal';
import ChatWallpaper from './ChatWallpaper';
import ChatMessageShimmer from './ChatMessageShimmer';
import { CHAT_THEMES, type ChatThemeConfig, type ChatThemeId } from './chatThemes';
import StagedAttachmentsTray from './StagedAttachmentsTray';
import ChatMediaBubble, { type LightboxImage } from './ChatMediaBubble';
import {
  buildChatTemplates,
  matchChatTemplates,
  type ChatTemplateItem,
} from './chatTemplates';
import {
  getChatMessages,
  getChatSignedUrls,
  getChatThread,
  getChatThreadHasMore,
  mergeLatestThreadMessages,
  notifyChatPrefsChange,
  primeChatMessages,
  primeChatSignedUrls,
  primeChatThread,
  setChatThreadHasMore,
  updateCachedThreadPreview,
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
import { formatTime12h, formatWeekdayDayMonth } from '../../utils/fastDateFormat';
import { perfMark } from '../../utils/perfTrace';
import { openPropertyInstant } from '../../utils/navigation';

let cachedAttachmentSheet: React.ComponentType<ChatAttachmentSheetProps> | null = null;
function getAttachmentSheetComponent() {
  if (!cachedAttachmentSheet) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedAttachmentSheet = require('./ChatAttachmentSheet').default;
  }
  return cachedAttachmentSheet!;
}

let cachedTemplatesSheet: React.ComponentType<ChatTemplatesSheetProps> | null = null;
function getTemplatesSheetComponent() {
  if (!cachedTemplatesSheet) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedTemplatesSheet = require('./ChatTemplatesSheet').default;
  }
  return cachedTemplatesSheet!;
}

let cachedOptionsModal: React.ComponentType<ChatOptionsModalProps> | null = null;
function getOptionsModalComponent() {
  if (!cachedOptionsModal) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedOptionsModal = require('./ChatOptionsModal').default;
  }
  return cachedOptionsModal!;
}

let cachedVoiceRecorderBar: React.ComponentType<{
  onCancel: () => void;
  onSendVoiceNote: (staged: StagedChatAttachment) => void;
  accentColor?: string;
}> | null = null;
function getVoiceRecorderBarComponent() {
  if (!cachedVoiceRecorderBar) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedVoiceRecorderBar = require('./VoiceNoteRecorderBar').default;
  }
  return cachedVoiceRecorderBar!;
}

let cachedLightboxModal: React.ComponentType<{
  visible: boolean;
  images: LightboxImage[];
  initialIndex?: number;
  onClose: () => void;
}> | null = null;
function getLightboxModalComponent() {
  if (!cachedLightboxModal) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedLightboxModal = require('./ChatImageLightboxModal').default;
  }
  return cachedLightboxModal!;
}

function getChatMediaUtils() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('./chatMediaUtils') as typeof import('./chatMediaUtils');
}

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=180&q=80';
const DEFAULT_PROP_THUMB =
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=240&q=80';

const GROUP_WINDOW_MS = 5 * 60 * 1000;
const PROPERTY_DRAWER_HEIGHT = 104;
const INITIAL_VISIBLE_MESSAGES = 8;
const COLD_INITIAL_FETCH_LIMIT = 10;
const LOAD_EARLIER_STEP = 25;
const LOAD_EARLIER_THRESHOLD_PX = 120;
const SHIMMER_GRACE_MS = 220;
const SLIDE_SETTLE_MS = 235;

interface MessageRowMeta {
  msg: ChatMessage;
  animKey: string;
  isUser: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  isLastFromSender: boolean;
  showDatePill: boolean;
  dateLabel: string;
  shouldAnimate: boolean;
}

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
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);

  if (date >= startOfToday) return 'Today';
  if (date >= startOfYesterday) return 'Yesterday';
  return formatWeekdayDayMonth(dateStr);
}

function formatChat12HourTime(dateStr?: string | null): string {
  return formatTime12h(dateStr);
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

const AnimatedMessageRowInner: React.FC<{
  isOutgoing: boolean;
  children: React.ReactNode;
}> = ({ isOutgoing, children }) => {
  const opacity = useSharedValue(0);
  const translateX = useSharedValue(isOutgoing ? 12 : -12);
  const translateY = useSharedValue(10);
  const scale = useSharedValue(0.94);

  useEffect(() => {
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
  }, [opacity, translateX, translateY, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return <Animated.View style={animStyle}>{children}</Animated.View>;
};

const AnimatedMessageRow: React.FC<AnimatedMessageRowProps> = ({
  shouldAnimate,
  isOutgoing,
  children,
}) => {
  if (!shouldAnimate) {
    return <>{children}</>;
  }

  return <AnimatedMessageRowInner isOutgoing={isOutgoing}>{children}</AnimatedMessageRowInner>;
};

const KeyboardSyncBridge = React.memo<{ keyboardHeightSV: SharedValue<number> }>(
  function KeyboardSyncBridge({ keyboardHeightSV }) {
    const keyboard = useAnimatedKeyboard({
      isStatusBarTranslucentAndroid: true,
      isNavigationBarTranslucentAndroid: true,
    });

    useAnimatedReaction(
      () => keyboard.height.value,
      (val) => {
        keyboardHeightSV.value = val;
      },
      [keyboardHeightSV]
    );

    useEffect(() => {
      return () => {
        keyboardHeightSV.value = 0;
      };
    }, [keyboardHeightSV]);

    return null;
  }
);

interface MessageBubbleRowProps {
  msg: ChatMessage;
  isUser: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showMetaLine: boolean;
  showDatePill: boolean;
  shouldAnimate: boolean;
  dateLabel: string;
  signedUrls: Record<string, string>;
  mediaReady: boolean;
  activeAudioId: string | null;
  theme: ChatThemeConfig;
  onActivateAudio: (id: string | null) => void;
  onToggleSelect: (msgId: string, currentlyVisible: boolean) => void;
  onOpenLightbox: (images: LightboxImage[], initialIndex: number) => void;
  onRetry: (msg: ChatMessage) => void;
}

const MessageBubbleRow = React.memo<MessageBubbleRowProps>(function MessageBubbleRow({
  msg,
  isUser,
  isFirstInGroup,
  isLastInGroup,
  showMetaLine,
  showDatePill,
  shouldAnimate,
  dateLabel,
  signedUrls,
  mediaReady,
  activeAudioId,
  theme,
  onActivateAudio,
  onToggleSelect,
  onOpenLightbox,
  onRetry,
}) {
  const attachments = getMessageAttachments(msg);
  const hasText = Boolean(msg.text && msg.text.trim().length > 0);
  const time12h = showMetaLine ? formatChat12HourTime(msg.created_at) : '';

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
                onToggleSelect(msg.id, showMetaLine);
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
                mediaReady={mediaReady}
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

export interface ChatThreadViewProps {
  mode: 'overlay' | 'route';
  threadId: string | null;
  isOpen: boolean;
  openSeq?: number;
  onRequestClose: () => void;
  backInterceptRef?: React.MutableRefObject<(() => boolean) | null>;
}

/**
 * Unified Warm Chat Canvas:
 * Keeps Header frame, rasterized ChatWallpaper, ScrollView, and Composer permanently warm in RAM
 * (0 messages when dormant). On tap, hydrates only the newest 8 text messages immediately,
 * defers media/Realtime until the ~235ms slide lands, and shows bubble shimmer ONLY if a cold
 * network fetch exceeds ~220ms.
 */
export const ChatThreadView: React.FC<ChatThreadViewProps> = React.memo(function ChatThreadView({
  mode,
  threadId,
  isOpen,
  openSeq = 0,
  onRequestClose,
  backInterceptRef,
}) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { refreshCounts } = useNotification();

  const [themeId, setThemeId] = useState<ChatThemeId>(() => getChatThemePreference());
  const [thread, setThread] = useState<Conversation | null>(() =>
    isOpen && threadId ? getChatThread(threadId) || null : null
  );

  const initialCachedAtMount = useMemo(
    () => (isOpen && threadId ? getChatMessages(threadId) : undefined),
    [isOpen, threadId]
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => initialCachedAtMount || []);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(
    () => Boolean(isOpen && threadId && initialCachedAtMount === undefined)
  );
  const [showDelayedShimmer, setShowDelayedShimmer] = useState(false);
  const [mediaReady, setMediaReady] = useState<boolean>(() => mode === 'route');
  const [hasMoreNetwork, setHasMoreNetwork] = useState<boolean>(() =>
    threadId ? getChatThreadHasMore(threadId) ?? false : false
  );
  const [loadingEarlierNetwork, setLoadingEarlierNetwork] = useState(false);
  const [windowStart, setWindowStart] = useState<number | null>(() =>
    initialCachedAtMount
      ? Math.max(0, initialCachedAtMount.length - INITIAL_VISIBLE_MESSAGES)
      : null
  );
  const [metaVisibilityOverrides, setMetaVisibilityOverrides] = useState<Record<string, boolean>>({});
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
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>(() =>
    isOpen && threadId ? getChatSignedUrls(threadId) || {} : {}
  );
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    visible: boolean;
    images: LightboxImage[];
    initialIndex: number;
  }>({ visible: false, images: [], initialIndex: 0 });
  const [cardExpandedState, setCardExpandedState] = useState(true);
  const [reserveExpandedBottomPad, setReserveExpandedBottomPad] = useState(true);

  const retryPayloadMapRef = useRef<
    Map<string, { staged?: StagedChatAttachment[]; uploaded?: ChatAttachment[] }>
  >(new Map());
  const liveAnimatedMsgIdsRef = useRef<Set<string>>(new Set());
  const chatScrollViewRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const chatInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isKeyboardOpenRef = useRef(false);
  const modalDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const modalDelaySubRef = useRef<{ remove: () => void } | null>(null);
  const didMountAttachRef = useRef(false);
  const didMountComposerRef = useRef(false);
  const coldFetchDoneRef = useRef(false);
  const shimmerDisplayedRef = useRef(false);
  const pendingPrependRef = useRef<{ prevHeight: number; prevOffset: number } | null>(null);
  const contentHeightRef = useRef(0);
  const scrollOffsetRef = useRef(0);
  const loadingEarlierRef = useRef(false);
  const loadingEarlierNetworkRef = useRef(false);
  const hasMoreNetworkRef = useRef(hasMoreNetwork);
  hasMoreNetworkRef.current = hasMoreNetwork;
  const initialScrollDoneRef = useRef(false);
  const effectiveWindowStartRef = useRef(0);
  const messagesLengthRef = useRef(0);

  const prevOpenRef = useRef<boolean>(isOpen);
  const prevThreadIdRef = useRef<string | null>(threadId);
  const prevOpenSeqRef = useRef<number>(openSeq);

  const attachRotate = useSharedValue(0);
  const composerActionScale = useSharedValue(1);
  const propertyCardProgress = useSharedValue(1);
  const isCardExpanded = useSharedValue(1);
  const forceHiddenSV = useSharedValue(0);
  const keyboardHeightSV = useSharedValue(0);
  const coldRevealOpacity = useSharedValue(1);

  // Clean batched reset on open/close without tearing down the warm ChatWallpaper canvas
  useLayoutEffect(() => {
    const wasOpen = prevOpenRef.current;
    const prevTid = prevThreadIdRef.current;
    const prevSeq = prevOpenSeqRef.current;
    prevOpenRef.current = isOpen;
    prevThreadIdRef.current = threadId;
    prevOpenSeqRef.current = openSeq;

    if (!isOpen) {
      if (wasOpen) {
        chatInputRef.current?.blur();
        setThread(null);
        setMessages([]);
        setLoadingMessages(false);
        setShowDelayedShimmer(false);
        setMediaReady(false);
        setHasMoreNetwork(false);
        setLoadingEarlierNetwork(false);
        setWindowStart(null);
        setMetaVisibilityOverrides({});
        setReplyText('');
        setSending(false);
        setStagedAttachments([]);
        setAttachmentSheetVisible(false);
        setTemplatesSheetVisible(false);
        setOptionsModalVisible(false);
        setSafetyModalVisible(false);
        setIsRecordingVoice(false);
        setProcessingMedia(false);
        setSignedUrls({});
        setActiveAudioId(null);
        setLightboxState({ visible: false, images: [], initialIndex: 0 });
        setCardExpandedState(true);
        setReserveExpandedBottomPad(true);

        propertyCardProgress.value = 1;
        isCardExpanded.value = 1;
        forceHiddenSV.value = 0;
        attachRotate.value = 0;
        composerActionScale.value = 1;
        coldRevealOpacity.value = 1;

        initialScrollDoneRef.current = false;
        pendingPrependRef.current = null;
        loadingEarlierRef.current = false;
        loadingEarlierNetworkRef.current = false;
        coldFetchDoneRef.current = false;
        shimmerDisplayedRef.current = false;
        scrollOffsetRef.current = 0;
        contentHeightRef.current = 0;
        liveAnimatedMsgIdsRef.current.clear();
        retryPayloadMapRef.current.clear();
      }
      return;
    }

    const threadChanged = prevTid !== threadId || prevSeq !== openSeq || !wasOpen;
    if (threadChanged && threadId) {
      const nextThread = getChatThread(threadId) || null;
      const nextCached = getChatMessages(threadId);
      const nextSigned = getChatSignedUrls(threadId) || {};
      const nextHasMore = getChatThreadHasMore(threadId) ?? false;

      setThemeId(getChatThemePreference());
      setThread(nextThread);
      setMessages(nextCached || []);
      setLoadingMessages(nextCached === undefined);
      setShowDelayedShimmer(false);
      setMediaReady(mode === 'route');
      setHasMoreNetwork(nextHasMore);
      setLoadingEarlierNetwork(false);
      setWindowStart(
        nextCached ? Math.max(0, nextCached.length - INITIAL_VISIBLE_MESSAGES) : null
      );
      setSignedUrls(nextSigned);
      setMetaVisibilityOverrides({});
      setReplyText('');
      setSending(false);
      setStagedAttachments([]);
      setAttachmentSheetVisible(false);
      setTemplatesSheetVisible(false);
      setOptionsModalVisible(false);
      setSafetyModalVisible(false);
      setIsRecordingVoice(false);
      setProcessingMedia(false);
      setActiveAudioId(null);
      setLightboxState({ visible: false, images: [], initialIndex: 0 });
      setCardExpandedState(true);
      setReserveExpandedBottomPad(true);

      propertyCardProgress.value = 1;
      isCardExpanded.value = 1;
      forceHiddenSV.value = 0;
      attachRotate.value = 0;
      composerActionScale.value = 1;
      coldRevealOpacity.value = 1;

      initialScrollDoneRef.current = false;
      pendingPrependRef.current = null;
      loadingEarlierRef.current = false;
      loadingEarlierNetworkRef.current = false;
      coldFetchDoneRef.current = nextCached !== undefined;
      shimmerDisplayedRef.current = false;
      scrollOffsetRef.current = 0;
      contentHeightRef.current = 0;
      liveAnimatedMsgIdsRef.current.clear();
      retryPayloadMapRef.current.clear();

      perfMark('chat first commit');
    }
  }, [
    isOpen,
    threadId,
    openSeq,
    mode,
    propertyCardProgress,
    isCardExpanded,
    forceHiddenSV,
    attachRotate,
    composerActionScale,
    coldRevealOpacity,
  ]);

  const theme = CHAT_THEMES[themeId] || CHAT_THEMES.atelier;
  const isSelectedBuyer = thread?.buyer_id === user?.id;
  const selectedOther = isSelectedBuyer ? thread?.owner : thread?.buyer;
  const rawOtherName = selectedOther?.full_name?.trim();
  const selectedOtherName =
    rawOtherName ||
    (thread ? (isSelectedBuyer ? 'Property Owner' : 'Home Seeker') : 'Direct Concierge');
  const rawRoleSubtitle = isSelectedBuyer ? 'Verified Owner' : 'Prospective Buyer';
  const selectedOtherSubtitle = thread
    ? rawRoleSubtitle.toLowerCase() === selectedOtherName.toLowerCase()
      ? 'Direct Concierge'
      : rawRoleSubtitle
    : 'Connecting...';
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
  const hasComposerContent = Boolean(
    replyText.trim().length > 0 || stagedAttachments.length > 0
  );
  const restingBottom = insets.bottom > 0 ? insets.bottom + 8 : 12;

  // Register hardware-back intercept for in-tree popovers, modals & lightbox
  useEffect(() => {
    if (!backInterceptRef) return;
    backInterceptRef.current = () => {
      if (lightboxState.visible) {
        setLightboxState((prev) => ({ ...prev, visible: false }));
        return true;
      }
      if (optionsModalVisible) {
        setOptionsModalVisible(false);
        return true;
      }
      if (safetyModalVisible) {
        setSafetyModalVisible(false);
        return true;
      }
      if (attachmentSheetVisible || templatesSheetVisible) {
        setAttachmentSheetVisible(false);
        setTemplatesSheetVisible(false);
        return true;
      }
      if (isRecordingVoice) {
        setIsRecordingVoice(false);
        return true;
      }
      return false;
    };
    return () => {
      if (backInterceptRef) {
        backInterceptRef.current = null;
      }
    };
  }, [
    backInterceptRef,
    lightboxState.visible,
    optionsModalVisible,
    safetyModalVisible,
    attachmentSheetVisible,
    templatesSheetVisible,
    isRecordingVoice,
  ]);

  // Post-slide activation: enable media/Realtime after slide settles + show shimmer ONLY if cold fetch >220ms
  useEffect(() => {
    if (!isOpen || !threadId) return;

    let cancelled = false;
    const settleDelay = mode === 'route' ? 16 : SLIDE_SETTLE_MS;
    const settleTimer = setTimeout(() => {
      if (cancelled) return;
      perfMark('slide settled');
      startTransition(() => {
        setMediaReady(true);
      });
    }, settleDelay);

    let shimmerTimer: ReturnType<typeof setTimeout> | null = null;
    if (!coldFetchDoneRef.current) {
      shimmerTimer = setTimeout(() => {
        if (!cancelled && !coldFetchDoneRef.current) {
          shimmerDisplayedRef.current = true;
          setShowDelayedShimmer(true);
        }
      }, SHIMMER_GRACE_MS);
    }

    return () => {
      cancelled = true;
      clearTimeout(settleTimer);
      if (shimmerTimer) clearTimeout(shimmerTimer);
    };
  }, [isOpen, threadId, openSeq, mode]);

  useEffect(() => {
    if (!didMountAttachRef.current) {
      didMountAttachRef.current = true;
      return;
    }
    attachRotate.value = withSpring(attachmentSheetVisible ? 45 : 0, SPRINGS.snappy);
  }, [attachmentSheetVisible, attachRotate]);

  useEffect(() => {
    if (!didMountComposerRef.current) {
      didMountComposerRef.current = true;
      return;
    }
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
    if (!isOpen) return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => {
      isKeyboardOpenRef.current = true;
      forceHiddenSV.value = 0;
      scheduleScrollToEnd(40);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      isKeyboardOpenRef.current = false;
      forceHiddenSV.value = withTiming(1, { duration: 120 });
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [isOpen, scheduleScrollToEnd, forceHiddenSV]);

  const openModalAfterKeyboardDismiss = useCallback((openFn: () => void) => {
    if (modalDelayTimerRef.current) {
      clearTimeout(modalDelayTimerRef.current);
      modalDelayTimerRef.current = null;
    }
    if (modalDelaySubRef.current) {
      modalDelaySubRef.current.remove();
      modalDelaySubRef.current = null;
    }

    if (!isKeyboardOpenRef.current) {
      openFn();
      return;
    }

    Keyboard.dismiss();
    let fired = false;
    const triggerOnce = () => {
      if (fired) return;
      fired = true;
      if (modalDelayTimerRef.current) {
        clearTimeout(modalDelayTimerRef.current);
        modalDelayTimerRef.current = null;
      }
      if (modalDelaySubRef.current) {
        modalDelaySubRef.current.remove();
        modalDelaySubRef.current = null;
      }
      openFn();
    };

    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    modalDelaySubRef.current = Keyboard.addListener(hideEvent, triggerOnce);
    modalDelayTimerRef.current = setTimeout(triggerOnce, 180);
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimation(attachRotate);
      cancelAnimation(composerActionScale);
      cancelAnimation(propertyCardProgress);
      cancelAnimation(isCardExpanded);
      cancelAnimation(forceHiddenSV);
      cancelAnimation(keyboardHeightSV);
      cancelAnimation(coldRevealOpacity);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
      if (modalDelayTimerRef.current) clearTimeout(modalDelayTimerRef.current);
      modalDelaySubRef.current?.remove();
    };
  }, [
    attachRotate,
    composerActionScale,
    propertyCardProgress,
    isCardExpanded,
    forceHiddenSV,
    keyboardHeightSV,
    coldRevealOpacity,
  ]);

  // Hydrate single thread if opened cold without cache (e.g., deep link)
  useEffect(() => {
    if (!isOpen || thread || !threadId || !user?.id) {
      return;
    }
    let mounted = true;
    getConversationById(threadId)
      .then((found) => {
        if (!mounted || !found) return;
        primeChatThread(found);
        setThread(found);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [isOpen, thread, threadId, user?.id]);

  const hydrateSignedUrls = useCallback(
    async (msgs: ChatMessage[], targetThreadId?: string) => {
      const paths = collectChatAttachmentPaths(msgs);
      if (paths.length === 0) return;
      const existing = targetThreadId ? getChatSignedUrls(targetThreadId) || {} : {};
      const missing = paths.filter((p) => !existing[p]);
      if (missing.length === 0) return;

      const map = await getSignedChatAttachmentUrls(missing);
      if (Object.keys(map).length > 0) {
        if (targetThreadId) {
          primeChatSignedUrls(targetThreadId, map);
        }
        setSignedUrls((prev) => ({ ...prev, ...map }));
      }
    },
    []
  );

  const applyFetchedTailMessages = useCallback(
    (
      targetThreadId: string,
      data: ChatMessage[] | null | undefined,
      serverHasMore: boolean | undefined,
      hadCached: boolean,
      hydrateMediaNow: boolean
    ) => {
      const unique = Array.from(new Map((data || []).map((m) => [m.id, m])).values());
      const mapped: ChatMessage[] = unique.map((m) => ({
        ...m,
        status: m.status || (m.delivered_at ? ('delivered' as const) : ('sent' as const)),
      }));

      const prevCached = getChatMessages(targetThreadId) || [];
      const merged = prevCached.length > 0 ? mergeLatestThreadMessages(prevCached, mapped) : mapped;

      const resolvedHasMore =
        prevCached.length > mapped.length
          ? getChatThreadHasMore(targetThreadId) ?? serverHasMore
          : serverHasMore;

      const sameTail =
        prevCached.length === merged.length &&
        prevCached[prevCached.length - 1]?.id === merged[merged.length - 1]?.id;

      coldFetchDoneRef.current = true;
      primeChatMessages(targetThreadId, merged, resolvedHasMore);
      if (typeof resolvedHasMore === 'boolean') {
        setHasMoreNetwork(resolvedHasMore);
      }

      if (!hadCached && shimmerDisplayedRef.current) {
        coldRevealOpacity.value = 0;
      }

      if (!sameTail || !hadCached) {
        setMessages(merged);
        if (!hadCached) {
          setWindowStart(Math.max(0, merged.length - INITIAL_VISIBLE_MESSAGES));
        }
      }
      setLoadingMessages(false);
      setShowDelayedShimmer(false);

      if (!hadCached && shimmerDisplayedRef.current) {
        requestAnimationFrame(() => {
          coldRevealOpacity.value = withTiming(1, {
            duration: 150,
            easing: Easing.out(Easing.cubic),
          });
        });
      }

      if (merged.length > 0) {
        const latest = merged[merged.length - 1];
        const previewText = formatMessagePreview(
          latest.text || '',
          getMessageAttachments(latest)
        );
        if (previewText) {
          updateCachedThreadPreview(targetThreadId, previewText, latest.created_at);
          if (!sameTail) {
            notifyChatPrefsChange();
          }
        }
      }

      if (hydrateMediaNow) {
        hydrateSignedUrls(merged.slice(-INITIAL_VISIBLE_MESSAGES), targetThreadId).catch(
          console.error
        );
      }
      if (!sameTail && hadCached) {
        scheduleScrollToEnd(40);
      }
    },
    [hydrateSignedUrls, scheduleScrollToEnd, coldRevealOpacity]
  );

  // Fast limit:10 fetch immediately on cold uncached open
  useEffect(() => {
    if (!isOpen || !threadId || !user?.id || coldFetchDoneRef.current) {
      return;
    }

    let active = true;
    getConversationMessagesPage(threadId, { limit: COLD_INITIAL_FETCH_LIMIT })
      .then((page) => {
        if (!active) return;
        applyFetchedTailMessages(
          threadId,
          page.messages,
          page.hasMore,
          false,
          mediaReady
        );
      })
      .catch((err) => {
        console.error('[Chat] Error loading cold messages:', err);
        if (active) {
          coldFetchDoneRef.current = true;
          setLoadingMessages(false);
          setShowDelayedShimmer(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, threadId, openSeq, user?.id, mediaReady, applyFetchedTailMessages]);

  // Background tail refresh, media signed URLs, delivery/read receipts & Realtime AFTER slide lands
  useEffect(() => {
    if (!isOpen || !mediaReady || !threadId || !user?.id) {
      return;
    }

    let isMounted = true;
    liveAnimatedMsgIdsRef.current.clear();

    markMessagesAsDelivered(threadId, user.id).catch(console.error);
    markConversationMessagesAsRead(threadId, user.id)
      .then((res) => {
        if (isMounted && (res?.count ?? 0) > 0) {
          refreshCounts();
          notifyChatPrefsChange();
        }
      })
      .catch((err) => console.error('[Chat] Error marking read:', err));

    const cachedNow = getChatMessages(threadId);
    if (cachedNow && cachedNow.length > 0) {
      hydrateSignedUrls(cachedNow.slice(-INITIAL_VISIBLE_MESSAGES), threadId).catch(
        console.error
      );
    }

    getConversationMessagesPage(threadId, { limit: COLD_INITIAL_FETCH_LIMIT })
      .then((page) => {
        if (isMounted) {
          applyFetchedTailMessages(
            threadId,
            page.messages,
            page.hasMore,
            Boolean(cachedNow && cachedNow.length > 0),
            true
          );
        }
      })
      .catch((err) => {
        console.error('[Chat] Error refreshing messages:', err);
        if (isMounted) setLoadingMessages(false);
      });

    const unsubscribe = subscribeToConversationMessages(
      threadId,
      (newMsg) => {
        if (!isMounted) return;
        if (getMessageAttachments(newMsg).length > 0) {
          hydrateSignedUrls([newMsg], threadId).catch(console.error);
        }

        if (newMsg.sender_id !== user.id) {
          markMessagesAsDelivered(threadId, user.id).catch(console.error);
          markConversationMessagesAsRead(threadId, user.id)
            .then((res) => {
              if (isMounted && (res?.count ?? 0) > 0) {
                refreshCounts();
                notifyChatPrefsChange();
              }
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
            primeChatMessages(threadId, updated);
            return updated;
          }

          liveAnimatedMsgIdsRef.current.add(newMsg.id);
          const appended: ChatMessage[] = [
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
          primeChatMessages(threadId, appended);
          return appended;
        });

        const incomingPreview = formatMessagePreview(
          newMsg.text || '',
          getMessageAttachments(newMsg)
        );
        updateCachedThreadPreview(threadId, incomingPreview, newMsg.created_at);
        notifyChatPrefsChange();

        scheduleScrollToEnd(50);
      },
      (updatedMsg) => {
        if (!isMounted) return;
        setMessages((prev) => {
          const next = prev.map((m) =>
            m.id === updatedMsg.id
              ? {
                  ...m,
                  ...updatedMsg,
                  status: updatedMsg.delivered_at
                    ? ('delivered' as const)
                    : updatedMsg.status || m.status || 'sent',
                }
              : m
          );
          primeChatMessages(threadId, next);
          return next;
        });
      }
    );

    return () => {
      isMounted = false;
      setTimeout(() => {
        try {
          unsubscribe();
        } catch {
          // ignore channel teardown errors
        }
      }, 0);
    };
  }, [
    isOpen,
    mediaReady,
    threadId,
    openSeq,
    user?.id,
    refreshCounts,
    hydrateSignedUrls,
    applyFetchedTailMessages,
    scheduleScrollToEnd,
  ]);

  // Animated UI-Thread Styles
  const coldRevealStyle = useAnimatedStyle(() => ({
    opacity: coldRevealOpacity.value,
  }));

  const dockKeyboardStyle = useAnimatedStyle(() => {
    const effectiveKbH = keyboardHeightSV.value * (1 - forceHiddenSV.value);
    if (effectiveKbH <= 0.5) return { transform: [{ translateY: 0 }] };
    const lift = Math.max(0, effectiveKbH - restingBottom + 8);
    return { transform: [{ translateY: -lift }] };
  }, [restingBottom]);

  const scrollKeyboardSpacerStyle = useAnimatedStyle(() => {
    const effectiveKbH = keyboardHeightSV.value * (1 - forceHiddenSV.value);
    if (effectiveKbH <= 0.5) return { height: 0 };
    return { height: Math.max(0, effectiveKbH - restingBottom + 8) };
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
      [0, 0.2, 1],
      [0, 0, 1],
      Extrapolation.CLAMP
    ),
    transform: [
      {
        translateY: interpolate(
          propertyCardProgress.value,
          [0, 1],
          [-(PROPERTY_DRAWER_HEIGHT + 6), 0],
          Extrapolation.CLAMP
        ),
      },
    ],
  }));

  const chatContentSlideStyle = useAnimatedStyle(() => {
    if (!hasSelectedProperty) {
      return { transform: [{ translateY: 0 }] };
    }
    return {
      transform: [
        {
          translateY: interpolate(
            propertyCardProgress.value,
            [0, 1],
            [0, PROPERTY_DRAWER_HEIGHT],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  }, [hasSelectedProperty]);

  const personExpandedSubStyle = useAnimatedStyle(() => ({
    opacity: propertyCardProgress.value,
  }));

  const personCollapsedSubStyle = useAnimatedStyle(() => ({
    opacity: interpolate(propertyCardProgress.value, [0, 1], [1, 0], Extrapolation.CLAMP),
  }));

  const headerCollapsedHandleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(propertyCardProgress.value, [0, 0.35], [1, 0], Extrapolation.CLAMP),
  }));

  const nativeScrollGesture = useMemo(() => Gesture.Native(), []);

  const swipeCardGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-12, 12])
        .failOffsetX([-20, 20])
        .simultaneousWithExternalGesture(nativeScrollGesture)
        .onUpdate((e) => {
          'worklet';
          if (!hasSelectedProperty) return;
          if (e.translationY < -22 && isCardExpanded.value === 1) {
            isCardExpanded.value = 0;
            runOnJS(setCardExpandedState)(false);
            propertyCardProgress.value = withSpring(0, SPRINGS.gentle, (finished) => {
              'worklet';
              if (finished) {
                runOnJS(setReserveExpandedBottomPad)(false);
              }
            });
          } else if (e.translationY > 22 && isCardExpanded.value === 0) {
            isCardExpanded.value = 1;
            runOnJS(setCardExpandedState)(true);
            runOnJS(setReserveExpandedBottomPad)(true);
            propertyCardProgress.value = withSpring(1, SPRINGS.gentle);
          }
        }),
    [nativeScrollGesture, hasSelectedProperty, isCardExpanded, propertyCardProgress]
  );

  const handleTogglePropertyCard = useCallback(() => {
    if (!hasSelectedProperty) return;
    triggerSelectionHaptic();
    const expand = isCardExpanded.value === 0;
    isCardExpanded.value = expand ? 1 : 0;
    setCardExpandedState(expand);
    if (expand) {
      setReserveExpandedBottomPad(true);
      propertyCardProgress.value = withSpring(1, SPRINGS.gentle);
    } else {
      propertyCardProgress.value = withSpring(0, SPRINGS.gentle, (finished) => {
        'worklet';
        if (finished) {
          runOnJS(setReserveExpandedBottomPad)(false);
        }
      });
    }
  }, [hasSelectedProperty, isCardExpanded, propertyCardProgress]);

  const handleToggleSelectMsg = useCallback((msgId: string, currentlyVisible: boolean) => {
    triggerSelectionHaptic();
    setMetaVisibilityOverrides((prev) => ({
      ...prev,
      [msgId]: !currentlyVisible,
    }));
  }, []);

  const handleOpenLightbox = useCallback((images: LightboxImage[], initialIndex: number) => {
    setLightboxState({ visible: true, images, initialIndex });
  }, []);

  const roleTemplates = useMemo(
    () =>
      buildChatTemplates({
        propertyTitle: thread?.properties?.title,
      }),
    [thread?.properties?.title]
  );

  const matchedTemplates = useMemo(
    () => matchChatTemplates(replyText, roleTemplates),
    [replyText, roleTemplates]
  );

  const showPredictiveStrip =
    isOpen &&
    !isRecordingVoice &&
    !attachmentSheetVisible &&
    !templatesSheetVisible &&
    matchedTemplates.length > 0;

  const handleAutofillTemplate = useCallback(
    (template: ChatTemplateItem) => {
      triggerSelectionHaptic();
      setTemplatesSheetVisible(false);
      setAttachmentSheetVisible(false);
      setReplyText(template.message);
      forceHiddenSV.value = 0;
      requestAnimationFrame(() => {
        chatInputRef.current?.focus();
      });
    },
    [forceHiddenSV]
  );

  const handleGoBack = useCallback(() => {
    triggerSelectionHaptic();
    if (isKeyboardOpenRef.current) {
      Keyboard.dismiss();
    }
    setAttachmentSheetVisible(false);
    setTemplatesSheetVisible(false);
    onRequestClose();
  }, [onRequestClose]);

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

    setMessages((prev) => {
      const next = [...prev, optimisticMsg];
      primeChatMessages(thread.id, next);
      return next;
    });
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
          hydrateSignedUrls([realMsg], thread.id).catch(console.error);
        }
        setMessages((prev) => {
          const next: ChatMessage[] = prev.some((m) => m.id === realMsg.id)
            ? prev.filter((m) => m.id !== clientTempId)
            : prev.map((m) =>
                m.id === clientTempId
                  ? {
                      ...realMsg,
                      status: realMsg.delivered_at ? ('delivered' as const) : ('sent' as const),
                    }
                  : m
              );
          primeChatMessages(thread.id, next);
          return next;
        });
        const nowIso = realMsg.created_at || new Date().toISOString();
        const updatedPreview = formatMessagePreview(text, uploadedAttachments);
        updateCachedThreadPreview(thread.id, updatedPreview, nowIso);
        const updatedThread = {
          ...thread,
          last_message: updatedPreview,
          last_message_at: nowIso,
        };
        primeChatThread(updatedThread);
        setThread(updatedThread);
        notifyChatPrefsChange();
      } else {
        if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
          retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
        }
        setMessages((prev) => {
          const next = prev.map((m) =>
            m.id === clientTempId ? { ...m, status: 'failed' as const } : m
          );
          primeChatMessages(thread.id, next);
          return next;
        });
      }
    } catch (err) {
      console.error('[Chat] Error sending message:', err);
      if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
        retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
      }
      setMessages((prev) => {
        const next = prev.map((m) =>
          m.id === clientTempId ? { ...m, status: 'failed' as const } : m
        );
        primeChatMessages(thread.id, next);
        return next;
      });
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
            hydrateSignedUrls([realMsg], thread.id).catch(console.error);
          }
          setMessages((prev) => {
            const next: ChatMessage[] = prev.some((m) => m.id === realMsg.id)
              ? prev.filter((m) => m.id !== failedMsg.id)
              : prev.map((m) =>
                  m.id === failedMsg.id
                    ? {
                        ...realMsg,
                        status: realMsg.delivered_at ? ('delivered' as const) : ('sent' as const),
                      }
                    : m
                );
            primeChatMessages(thread.id, next);
            return next;
          });
          const resentPreview = formatMessagePreview(failedMsg.text || '', uploadedAttachments);
          updateCachedThreadPreview(thread.id, resentPreview, realMsg.created_at);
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
      const items = await getChatMediaUtils().pickChatImages('camera', remaining);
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
      const items = await getChatMediaUtils().pickChatImages('library', remaining);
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
      const items = await getChatMediaUtils().pickChatDocuments(remaining);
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
            handleGoBack();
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
            handleGoBack();
          },
        },
      ]
    );
  };

  const effectiveWindowStart =
    windowStart !== null
      ? Math.max(0, Math.min(windowStart, messages.length))
      : Math.max(0, messages.length - INITIAL_VISIBLE_MESSAGES);

  effectiveWindowStartRef.current = effectiveWindowStart;
  messagesLengthRef.current = messages.length;

  const messageRowMeta = useMemo<MessageRowMeta[]>(() => {
    const senderId = user?.id;
    const totalLen = messages.length;
    if (!isOpen || totalLen === 0 || !senderId) return [];

    let lastUserMsgIdx = -1;
    let lastOtherMsgIdx = -1;
    for (let i = totalLen - 1; i >= 0; i -= 1) {
      if (messages[i].sender_id === senderId) {
        if (lastUserMsgIdx === -1) lastUserMsgIdx = i;
      } else if (lastOtherMsgIdx === -1) {
        lastOtherMsgIdx = i;
      }
      if (lastUserMsgIdx !== -1 && lastOtherMsgIdx !== -1) break;
    }

    const startIdx =
      windowStart !== null
        ? Math.max(0, Math.min(windowStart, totalLen))
        : Math.max(0, totalLen - INITIAL_VISIBLE_MESSAGES);

    const rows: MessageRowMeta[] = [];
    for (let idx = startIdx; idx < totalLen; idx += 1) {
      const msg = messages[idx];
      const prevMsg = idx > startIdx ? messages[idx - 1] : null;
      const nextMsg = idx < totalLen - 1 ? messages[idx + 1] : null;

      const isUser = msg.sender_id === senderId;
      const currentDayKey = getDateDayKey(msg.created_at);
      const prevDayKey = getDateDayKey(prevMsg?.created_at);
      const nextDayKey = getDateDayKey(nextMsg?.created_at);
      const showDatePill = !prevMsg || currentDayKey !== prevDayKey;

      const currMs = msg.created_at ? new Date(msg.created_at).getTime() : 0;
      const prevMs = prevMsg?.created_at ? new Date(prevMsg.created_at).getTime() : 0;
      const nextMs = nextMsg?.created_at ? new Date(nextMsg.created_at).getTime() : 0;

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

      const animKey = msg.client_temp_id || msg.id || `msg-${idx}`;
      const shouldAnimate =
        Boolean(animKey && liveAnimatedMsgIdsRef.current.has(animKey)) ||
        Boolean(msg.id && liveAnimatedMsgIdsRef.current.has(msg.id));

      rows.push({
        msg,
        animKey,
        isUser,
        isFirstInGroup,
        isLastInGroup,
        isLastFromSender: idx === lastUserMsgIdx || idx === lastOtherMsgIdx,
        showDatePill,
        dateLabel: showDatePill ? formatChatDateLabel(msg.created_at) : '',
        shouldAnimate,
      });
    }
    return rows;
  }, [isOpen, messages, windowStart, user?.id]);

  const requestEarlier = useCallback(() => {
    if (!threadId || loadingEarlierRef.current || loadingEarlierNetworkRef.current) return;
    const currentStart = effectiveWindowStartRef.current;

    if (currentStart > 0) {
      loadingEarlierRef.current = true;
      pendingPrependRef.current = {
        prevHeight: contentHeightRef.current,
        prevOffset: scrollOffsetRef.current,
      };
      const nextStart = Math.max(0, currentStart - LOAD_EARLIER_STEP);
      setWindowStart(nextStart);
      if (mediaReady) {
        hydrateSignedUrls(messages.slice(nextStart, currentStart), threadId).catch(
          console.error
        );
      }
      return;
    }

    if (hasMoreNetworkRef.current && messages.length > 0 && messages[0]?.created_at) {
      loadingEarlierNetworkRef.current = true;
      setLoadingEarlierNetwork(true);
      const cursor = messages[0].created_at;
      const snapshotHeight = contentHeightRef.current;
      const snapshotOffset = scrollOffsetRef.current;

      getConversationMessagesPage(threadId, {
        limit: LOAD_EARLIER_STEP,
        before: cursor,
      })
        .then((page) => {
          const older = (page.messages || []).map((m) => ({
            ...m,
            status: m.status || (m.delivered_at ? ('delivered' as const) : ('sent' as const)),
          }));
          setHasMoreNetwork(page.hasMore);
          setChatThreadHasMore(threadId, page.hasMore);

          if (older.length > 0) {
            pendingPrependRef.current = {
              prevHeight: snapshotHeight,
              prevOffset: snapshotOffset,
            };
            setMessages((prev) => {
              const combined = [...older, ...prev];
              const deduped = Array.from(new Map(combined.map((m) => [m.id, m])).values());
              primeChatMessages(threadId, deduped, page.hasMore);
              return deduped;
            });
            setWindowStart(0);
            hydrateSignedUrls(older, threadId).catch(console.error);
          } else {
            pendingPrependRef.current = null;
          }
        })
        .catch(() => {
          pendingPrependRef.current = null;
        })
        .finally(() => {
          loadingEarlierNetworkRef.current = false;
          setLoadingEarlierNetwork(false);
        });
    }
  }, [messages, threadId, mediaReady, hydrateSignedUrls]);

  const handleChatScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      scrollOffsetRef.current = offsetY;
      if (
        isOpen &&
        offsetY <= LOAD_EARLIER_THRESHOLD_PX &&
        (effectiveWindowStartRef.current > 0 || hasMoreNetworkRef.current) &&
        !loadingEarlierRef.current &&
        !loadingEarlierNetworkRef.current
      ) {
        requestEarlier();
      }
    },
    [isOpen, requestEarlier]
  );

  const handleContentSizeChange = useCallback(
    (_w: number, h: number) => {
      contentHeightRef.current = h;

      if (pendingPrependRef.current) {
        const pending = pendingPrependRef.current;
        pendingPrependRef.current = null;
        loadingEarlierRef.current = false;
        const delta = h - pending.prevHeight;
        if (delta > 0) {
          const nextOffset = pending.prevOffset + delta;
          scrollOffsetRef.current = nextOffset;
          (chatScrollViewRef.current as any)?.scrollTo?.({
            y: nextOffset,
            animated: false,
          });
        }
        return;
      }

      if (isOpen && !initialScrollDoneRef.current && h > 0 && messagesLengthRef.current > 0) {
        initialScrollDoneRef.current = true;
        requestAnimationFrame(() => {
          (chatScrollViewRef.current as any)?.scrollToEnd?.({ animated: false });
        });
      }
    },
    [isOpen]
  );

  const chatScrollTopPad = 12;
  const chatScrollBottomPad =
    restingBottom +
    96 +
    (stagedAttachments.length > 0 ? 80 : 0) +
    (showPredictiveStrip ? 48 : 0) +
    (hasSelectedProperty && reserveExpandedBottomPad ? PROPERTY_DRAWER_HEIGHT : 0);

  const AttachmentSheetComponent =
    isOpen && attachmentSheetVisible ? getAttachmentSheetComponent() : null;
  const TemplatesSheetComponent =
    isOpen && templatesSheetVisible ? getTemplatesSheetComponent() : null;
  const OptionsModalComponent =
    isOpen && optionsModalVisible ? getOptionsModalComponent() : null;
  const VoiceRecorderComponent =
    isOpen && isRecordingVoice ? getVoiceRecorderBarComponent() : null;
  const LightboxModalComponent =
    isOpen && lightboxState.visible ? getLightboxModalComponent() : null;

  return (
    <View style={[styles.root, { backgroundColor: theme.headerSolid }]}>
      {isOpen && <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />}

      {/* 1. Always-Warm Solid Opaque Top Header */}
      <View
        style={[
          styles.slimHeaderWrap,
          {
            paddingTop: insets.top,
            backgroundColor: theme.headerSolid,
            borderBottomColor: theme.isDark
              ? 'rgba(255, 255, 255, 0.08)'
              : 'rgba(15, 23, 42, 0.07)',
          },
        ]}
      >
        <View style={styles.modalHeaderRow}>
          <TouchableOpacity
            style={[
              styles.modalBackBtn,
              theme.isDark && { backgroundColor: 'rgba(255,255,255,0.10)' },
            ]}
            activeOpacity={0.75}
            onPress={handleGoBack}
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
              <View
                style={[
                  styles.headerLiveDot,
                  { borderColor: theme.headerSolid },
                ]}
              />
            </View>

            <View style={styles.headerTitleSlot} pointerEvents="none">
              <Text
                style={[
                  styles.modalHeaderName,
                  { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                ]}
                numberOfLines={1}
              >
                {selectedOtherName}
              </Text>

              <View style={styles.headerSubSlot}>
                <Animated.View style={[styles.headerSubLayer, personExpandedSubStyle]}>
                  <Text
                    style={[styles.modalHeaderSub, { color: theme.metaText }]}
                    numberOfLines={1}
                  >
                    {selectedOtherSubtitle}
                  </Text>
                </Animated.View>

                {hasSelectedProperty && (
                  <Animated.View
                    style={[styles.headerSubLayer, styles.collapsedSubRow, personCollapsedSubStyle]}
                  >
                    <Text
                      style={[
                        styles.modalHeaderSub,
                        styles.collapsedPropTitleText,
                        { color: theme.metaText },
                      ]}
                      numberOfLines={1}
                    >
                      {selectedPropTitle}
                    </Text>
                    {formattedSelectedPropPrice ? (
                      <Text
                        style={[
                          styles.modalHeaderSub,
                          styles.collapsedPropPriceText,
                          { color: theme.metaText },
                        ]}
                        numberOfLines={1}
                      >
                        {` · ${formattedSelectedPropPrice}`}
                      </Text>
                    ) : null}
                  </Animated.View>
                )}
              </View>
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
                openModalAfterKeyboardDismiss(() => setOptionsModalVisible(true));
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

        {hasSelectedProperty && (
          <Animated.View
            pointerEvents="none"
            style={[styles.headerBottomPillWrap, headerCollapsedHandleStyle]}
          >
            <View
              style={[
                styles.pullHandlePill,
                {
                  backgroundColor: theme.isDark
                    ? 'rgba(255, 255, 255, 0.24)'
                    : 'rgba(15, 23, 42, 0.16)',
                },
              ]}
            />
          </Animated.View>
        )}
      </View>

      {/* 2. Always-Warm Clipped Chat Canvas & ScrollView */}
      <View style={[styles.chatBodyClip, { backgroundColor: theme.canvasBg }]}>
        {/* Permanently Mounted & Rasterized SVG Doodle Wallpaper (never fades in late!) */}
        <ChatWallpaper themeId={themeId} />

        {/* Keyboard Insets Sync Bridge (active ONLY while open & settled) */}
        {isOpen && mediaReady && <KeyboardSyncBridge keyboardHeightSV={keyboardHeightSV} />}

        {/* Conditional Delayed Bubble Shimmer (shown ONLY if cold fetch >220ms) */}
        {isOpen && loadingMessages && messages.length === 0 ? (
          <View
            style={[
              styles.coldShimmerWrap,
              {
                paddingBottom: restingBottom + 78,
                paddingTop: hasSelectedProperty ? PROPERTY_DRAWER_HEIGHT + 12 : 12,
              },
            ]}
          >
            {showDelayedShimmer ? <ChatMessageShimmer theme={theme} /> : null}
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
                keyboardDismissMode="interactive"
                keyboardShouldPersistTaps="handled"
                onScroll={handleChatScroll}
                scrollEventThrottle={32}
                onContentSizeChange={handleContentSizeChange}
              >
                {isOpen && (
                  <Animated.View style={[chatContentSlideStyle, coldRevealStyle]}>
                    {loadingEarlierNetwork && (
                      <View style={styles.earlierSpinnerWrap}>
                        <ActivityIndicator size="small" color={COLORS.brandRose} />
                      </View>
                    )}

                    {/* Centered Compact Safety Pill */}
                    <TouchableOpacity
                      activeOpacity={0.82}
                      style={[
                        styles.safetyNoticePill,
                        theme.isDark && styles.safetyNoticePillDark,
                      ]}
                      onPress={() => {
                        triggerSelectionHaptic();
                        openModalAfterKeyboardDismiss(() => setSafetyModalVisible(true));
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
                                ? 'rgba(30, 41, 59, 0.88)'
                                : 'rgba(255, 255, 255, 0.94)',
                            },
                          ]}
                        />
                        <View style={styles.firstContactInner}>
                          <View style={styles.firstContactIcon}>
                            <Ionicons name="sparkles" size={20} color={COLORS.brandRose} />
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
                            Tap a suggestion below to autofill and customize
                          </Text>

                          <View style={styles.firstContactCardsStack}>
                            {roleTemplates.slice(0, 4).map((tpl) => (
                              <TouchableOpacity
                                key={tpl.id}
                                activeOpacity={0.74}
                                style={[
                                  styles.firstContactItemCard,
                                  theme.isDark
                                    ? styles.firstContactItemCardDark
                                    : styles.firstContactItemCardLight,
                                ]}
                                onPress={() => handleAutofillTemplate(tpl)}
                              >
                                <View style={styles.firstContactItemTop}>
                                  <Text
                                    style={[
                                      styles.firstContactItemCategory,
                                      { color: theme.isDark ? '#fb7185' : COLORS.brandRose },
                                    ]}
                                  >
                                    {tpl.category}
                                  </Text>
                                  <Ionicons
                                    name="add-circle-outline"
                                    size={14}
                                    color={theme.metaText}
                                  />
                                </View>
                                <Text
                                  style={[
                                    styles.firstContactItemMessage,
                                    { color: theme.isDark ? '#f1f5f9' : COLORS.inkPrimary },
                                  ]}
                                >
                                  {tpl.message}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      </View>
                    ) : (
                      messageRowMeta.map((row) => {
                        const override = metaVisibilityOverrides[row.msg.id];
                        const showMetaLine =
                          row.msg.status === 'failed' ||
                          (override !== undefined ? override : row.isLastFromSender);
                        return (
                          <MessageBubbleRow
                            key={row.animKey}
                            msg={row.msg}
                            isUser={row.isUser}
                            isFirstInGroup={row.isFirstInGroup}
                            isLastInGroup={row.isLastInGroup}
                            showMetaLine={showMetaLine}
                            showDatePill={row.showDatePill}
                            shouldAnimate={row.shouldAnimate}
                            dateLabel={row.dateLabel}
                            signedUrls={signedUrls}
                            mediaReady={mediaReady}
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
                  </Animated.View>
                )}

                <Animated.View style={scrollKeyboardSpacerStyle} />
              </Animated.ScrollView>
            </GestureDetector>
          </GestureDetector>
        )}

        {/* 3. Editorial Collapsible Property Card */}
        {isOpen && thread?.properties && (
          <Animated.View
            pointerEvents={cardExpandedState ? 'auto' : 'none'}
            style={[
              styles.propertyCardLayer,
              {
                backgroundColor: theme.headerSolid,
                borderBottomColor: theme.isDark
                  ? 'rgba(255, 255, 255, 0.08)'
                  : 'rgba(15, 23, 42, 0.08)',
              },
              propertyCardSlideStyle,
            ]}
          >
            <TouchableOpacity
              style={styles.propertyExpandRow}
              activeOpacity={0.78}
              onPress={handleOpenListingFromChat}
              accessibilityRole="button"
              accessibilityLabel={`Open details for ${thread.properties.title}`}
            >
              <Image
                source={{ uri: selectedPropThumb }}
                fadeDuration={0}
                style={[
                  styles.propertyExpandThumb,
                  theme.isDark && { borderColor: 'rgba(255, 255, 255, 0.12)' },
                ]}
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
              <Ionicons
                name="chevron-forward"
                size={18}
                color={theme.metaText}
                style={{ marginLeft: 4 }}
              />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.propertyCardHandleBtn}
              onPress={handleTogglePropertyCard}
              accessibilityRole="button"
              accessibilityLabel="Collapse property card"
            >
              <View
                style={[
                  styles.pullHandlePill,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(255, 255, 255, 0.24)'
                      : 'rgba(15, 23, 42, 0.16)',
                  },
                ]}
              />
            </TouchableOpacity>
          </Animated.View>
        )}

        {isOpen && (attachmentSheetVisible || templatesSheetVisible) && (
          <Pressable
            style={[StyleSheet.absoluteFill, styles.inTreeTrayBackdrop]}
            onPress={() => {
              setAttachmentSheetVisible(false);
              setTemplatesSheetVisible(false);
            }}
          />
        )}

        {/* 4. Always-Warm Floating Liquid-Glass Bottom Dock */}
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
            {AttachmentSheetComponent && (
              <AttachmentSheetComponent
                visible={attachmentSheetVisible}
                onClose={() => setAttachmentSheetVisible(false)}
                onPickCamera={handlePickCamera}
                onPickLibrary={handlePickLibrary}
                onPickDocument={handlePickDocument}
                accentColor={COLORS.brandRose}
                isDark={theme.isDark}
              />
            )}

            {TemplatesSheetComponent && (
              <TemplatesSheetComponent
                visible={templatesSheetVisible}
                templates={roleTemplates}
                onClose={() => setTemplatesSheetVisible(false)}
                onSelectTemplate={handleAutofillTemplate}
                isDark={theme.isDark}
              />
            )}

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
                    activeOpacity={0.76}
                    style={[
                      styles.predictivePill,
                      theme.isDark && styles.predictivePillDark,
                    ]}
                    onPress={() => handleAutofillTemplate(tpl)}
                    accessibilityRole="button"
                    accessibilityLabel={`Autofill ${tpl.label}`}
                  >
                    <View style={styles.predictivePillDot} />
                    <Text
                      style={[
                        styles.predictivePillText,
                        { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                      ]}
                      numberOfLines={1}
                    >
                      {tpl.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {isOpen && stagedAttachments.length > 0 && (
              <StagedAttachmentsTray
                items={stagedAttachments}
                onRemove={(localId) =>
                  setStagedAttachments((prev) =>
                    prev.filter((item) => item.localId !== localId)
                  )
                }
                accentColor={COLORS.brandRose}
              />
            )}

            {VoiceRecorderComponent ? (
              <VoiceRecorderComponent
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
                    disabled={!isOpen || processingMedia || sending}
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
                      disabled={!isOpen || sending}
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
                    editable={isOpen}
                    style={[
                      styles.chatInput,
                      { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                    ]}
                    placeholder="Message..."
                    placeholderTextColor={theme.isDark ? '#94a3b8' : COLORS.inkSubtle}
                    value={replyText}
                    onChangeText={setReplyText}
                    onFocus={() => {
                      forceHiddenSV.value = 0;
                      if (attachmentSheetVisible) setAttachmentSheetVisible(false);
                      if (templatesSheetVisible) setTemplatesSheetVisible(false);
                    }}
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
                        disabled={!isOpen || sending || processingMedia}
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
                        disabled={!isOpen || sending}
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
      </View>

      {OptionsModalComponent && (
        <OptionsModalComponent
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
      )}

      {isOpen && safetyModalVisible && (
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
      )}

      {LightboxModalComponent && (
        <LightboxModalComponent
          visible={lightboxState.visible}
          images={lightboxState.images}
          initialIndex={lightboxState.initialIndex}
          onClose={() => setLightboxState((prev) => ({ ...prev, visible: false }))}
        />
      )}
    </View>
  );
});

export default ChatThreadView;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  slimHeaderWrap: {
    zIndex: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
    position: 'relative',
  },
  chatBodyClip: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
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
    width: 40,
    height: 40,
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
  },
  headerTitleSlot: {
    flex: 1,
    justifyContent: 'center',
  },
  headerSubSlot: {
    height: 17,
    position: 'relative',
    justifyContent: 'center',
    marginTop: 1,
  },
  headerSubLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    justifyContent: 'center',
  },
  collapsedSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  collapsedPropTitleText: {
    flexShrink: 1,
  },
  collapsedPropPriceText: {
    flexShrink: 0,
    fontWeight: '600',
  },
  modalHeaderName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  modalHeaderSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  headerBottomPillWrap: {
    position: 'absolute',
    bottom: 4,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pullHandlePill: {
    width: 34,
    height: 3.5,
    borderRadius: 2,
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
  propertyCardLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  propertyExpandRow: {
    height: 88,
    paddingHorizontal: 14,
    paddingTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  propertyExpandThumb: {
    width: 84,
    height: 64,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  propertyExpandInfo: {
    flex: 1,
    marginHorizontal: 12,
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
  propertyCardHandleBtn: {
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 3,
  },
  coldShimmerWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
  },
  earlierSpinnerWrap: {
    paddingVertical: 10,
    alignItems: 'center',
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
  firstContactCardsStack: {
    width: '100%',
    gap: 8,
  },
  firstContactItemCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  firstContactItemCardLight: {
    backgroundColor: '#FAF9F7',
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  firstContactItemCardDark: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  firstContactItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  firstContactItemCategory: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  firstContactItemMessage: {
    fontSize: 13,
    lineHeight: 18.5,
    fontWeight: '500',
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
  inTreeTrayBackdrop: {
    backgroundColor: 'rgba(15, 23, 42, 0.18)',
    zIndex: 23,
  },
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
    paddingVertical: 3,
    gap: 8,
    alignItems: 'center',
  },
  predictivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    paddingHorizontal: 13,
    height: 36,
    borderRadius: 18,
    gap: 7,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  predictivePillDark: {
    backgroundColor: 'rgba(30, 41, 59, 0.96)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  predictivePillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.brandRose,
  },
  predictivePillText: {
    fontSize: 12.5,
    fontWeight: '700',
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
