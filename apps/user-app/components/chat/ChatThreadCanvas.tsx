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
  type LayoutChangeEvent,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  runOnJS,
  scrollTo,
  useAnimatedKeyboard,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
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
  useChatThreadStore,
  getConversationById,
  getConversationMessagesPage,
  sendChatMessage,
  markConversationMessagesAsRead,
  markMessagesAsDelivered,
  uploadChatAttachment,
  getSignedChatAttachmentUrls,
  deleteChatAttachment,
  getMessageAttachments,
  deriveMessageType,
  formatMessagePreview,
  collectChatAttachmentPaths,
  setThreadMessages,
  prependThreadMessages,
  setThreadSignedUrls,
  updateThreadPreviewInStore,
  markThreadReadInStore,
  primeChatThread,
  formatTime12h,
  formatWeekdayDayMonth,
  CHAT_ATTACHMENT_LIMITS,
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
import { CHAT_THEMES, type ChatThemeConfig, type ChatThemeId } from './chatThemes';
import StagedAttachmentsTray from './StagedAttachmentsTray';
import ChatMediaBubble, { type LightboxImage } from './ChatMediaBubble';
import {
  buildChatTemplates,
  matchChatTemplates,
  type ChatTemplateItem,
} from './chatTemplates';
import { notifyChatPrefsChange } from '../../services/chatThreadCache';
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
const LOAD_EARLIER_PAGE_SIZE = 30;
const INITIAL_PAINT_TAIL = 10;
const EMPTY_SIGNED_URLS: Record<string, string> = Object.freeze({});
const EMPTY_STRING_MAP: Record<string, boolean> = Object.freeze({});
const EMPTY_STAGED: StagedChatAttachment[] = [];

const BUBBLE_CORNER_STYLES = {
  user: {
    firstLast: { borderTopRightRadius: 20, borderBottomRightRadius: 6 },
    firstMid: { borderTopRightRadius: 20, borderBottomRightRadius: 10 },
    midLast: { borderTopRightRadius: 10, borderBottomRightRadius: 6 },
    midMid: { borderTopRightRadius: 10, borderBottomRightRadius: 10 },
  },
  other: {
    firstLast: { borderTopLeftRadius: 20, borderBottomLeftRadius: 6 },
    firstMid: { borderTopLeftRadius: 20, borderBottomLeftRadius: 10 },
    midLast: { borderTopLeftRadius: 10, borderBottomLeftRadius: 6 },
    midMid: { borderTopLeftRadius: 10, borderBottomLeftRadius: 10 },
  },
} as const;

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
  attachments: ChatAttachment[];
  hasAttachments: boolean;
  hasAudio: boolean;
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

function getStatusText(msg: ChatMessage): string {
  if (msg.status === 'failed') return 'Failed · Tap to retry';
  if (msg.status === 'sending') return 'Sending';
  if (msg.is_read) return 'Read';
  if (msg.delivered_at || msg.status === 'delivered') return 'Delivered';
  return 'Sent';
}

const AnimatedMessageRowInner: React.FC<{
  isOutgoing: boolean;
  children: React.ReactNode;
}> = ({ isOutgoing, children }) => {
  const opacity = useSharedValue(0);
  const translateX = useSharedValue(isOutgoing ? 10 : -10);
  const translateY = useSharedValue(8);
  const scale = useSharedValue(0.95);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 140 });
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

const AnimatedMessageRow: React.FC<{
  shouldAnimate: boolean;
  isOutgoing: boolean;
  children: React.ReactNode;
}> = ({ shouldAnimate, isOutgoing, children }) => {
  if (!shouldAnimate) {
    return <>{children}</>;
  }
  return <AnimatedMessageRowInner isOutgoing={isOutgoing}>{children}</AnimatedMessageRowInner>;
};

const KeyboardSyncBridge = React.memo<{
  keyboardHeightSV: SharedValue<number>;
  isExitingSV: SharedValue<number>;
}>(
  function KeyboardSyncBridge({ keyboardHeightSV, isExitingSV }) {
    const keyboard = useAnimatedKeyboard({
      isStatusBarTranslucentAndroid: true,
      isNavigationBarTranslucentAndroid: true,
    });

    useAnimatedReaction(
      () => keyboard.height.value,
      (val) => {
        if (isExitingSV.value === 1) return;
        keyboardHeightSV.value = val;
      },
      [keyboardHeightSV, isExitingSV]
    );

    useEffect(() => {
      return () => {
        keyboardHeightSV.value = 0;
      };
    }, [keyboardHeightSV]);

    return null;
  }
);

interface FloatingPropertyDrawerProps {
  isCardExpanded: SharedValue<number>;
  propertyCardSlideStyle: ReturnType<typeof useAnimatedStyle>;
  headerSolid: string;
  isDark: boolean;
  propTitle: string;
  propThumb: string;
  propAddress: string;
  formattedPropPrice: string | null;
  onOpenListing: () => void;
  onToggleCollapse: () => void;
}

const FloatingPropertyDrawer = React.memo<FloatingPropertyDrawerProps>(
  function FloatingPropertyDrawer({
    isCardExpanded,
    propertyCardSlideStyle,
    headerSolid,
    isDark,
    propTitle,
    propThumb,
    propAddress,
    formattedPropPrice,
    onOpenListing,
    onToggleCollapse,
  }) {
    const [interactive, setInteractive] = useState(true);

    useAnimatedReaction(
      () => isCardExpanded.value === 1,
      (expanded, prev) => {
        if (prev === null && !expanded) {
          runOnJS(setInteractive)(false);
        } else if (prev !== null && expanded !== prev) {
          runOnJS(setInteractive)(expanded);
        }
      },
      [isCardExpanded]
    );

    return (
      <Animated.View
        pointerEvents={interactive ? 'auto' : 'none'}
        style={[
          styles.propertyCardLayer,
          {
            backgroundColor: headerSolid,
            borderBottomColor: isDark
              ? 'rgba(255, 255, 255, 0.08)'
              : 'rgba(15, 23, 42, 0.08)',
          },
          propertyCardSlideStyle,
        ]}
      >
        <TouchableOpacity
          style={styles.propertyExpandRow}
          activeOpacity={0.78}
          onPress={onOpenListing}
          accessibilityRole="button"
          accessibilityLabel={`Open details for ${propTitle}`}
        >
          <Image
            source={{ uri: propThumb }}
            fadeDuration={0}
            resizeMethod="resize"
            style={[
              styles.propertyExpandThumb,
              isDark && { borderColor: 'rgba(255, 255, 255, 0.12)' },
            ]}
          />
          <View style={styles.propertyExpandInfo}>
            <Text
              style={[
                styles.propertyExpandTitle,
                { color: isDark ? '#f8fafc' : COLORS.inkPrimary },
              ]}
              numberOfLines={2}
            >
              {propTitle}
            </Text>
            <View style={styles.propertyExpandAddressRow}>
              <Ionicons
                name="location-outline"
                size={11}
                color={isDark ? '#94a3b8' : COLORS.inkMuted}
                style={{ marginRight: 3 }}
              />
              <Text
                style={[
                  styles.propertyExpandAddress,
                  { color: isDark ? '#94a3b8' : COLORS.inkMuted },
                ]}
                numberOfLines={1}
              >
                {propAddress}
              </Text>
            </View>
            <Text style={styles.propertyExpandPrice} numberOfLines={1}>
              {formattedPropPrice || 'Price on request'}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={isDark ? '#94a3b8' : COLORS.inkMuted}
            style={{ marginLeft: 4 }}
          />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          style={styles.propertyCardHandleBtn}
          onPress={onToggleCollapse}
          accessibilityRole="button"
          accessibilityLabel="Collapse property card"
        >
          <View
            style={[
              styles.pullHandlePill,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.24)'
                  : 'rgba(15, 23, 42, 0.16)',
              },
            ]}
          />
        </TouchableOpacity>
      </Animated.View>
    );
  }
);

interface MessageBubbleRowProps {
  msg: ChatMessage;
  attachments: ChatAttachment[];
  isUser: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showMetaLine: boolean;
  showDatePill: boolean;
  shouldAnimate: boolean;
  dateLabel: string;
  signedUrls: Record<string, string>;
  activeAudioId: string | null;
  theme: ChatThemeConfig;
  outgoingBubbleStyle: { backgroundColor: string; borderWidth: number; borderColor: string };
  incomingBubbleStyle: { backgroundColor: string; borderWidth: number; borderColor: string };
  onActivateAudio: (id: string | null) => void;
  onToggleSelect: (msgId: string, currentlyVisible: boolean) => void;
  onOpenLightbox: (images: LightboxImage[], initialIndex: number) => void;
  onRetry: (msg: ChatMessage) => void;
}

const MessageBubbleRow = React.memo<MessageBubbleRowProps>(function MessageBubbleRow({
  msg,
  attachments,
  isUser,
  isFirstInGroup,
  isLastInGroup,
  showMetaLine,
  showDatePill,
  shouldAnimate,
  dateLabel,
  signedUrls,
  activeAudioId,
  theme,
  outgoingBubbleStyle,
  incomingBubbleStyle,
  onActivateAudio,
  onToggleSelect,
  onOpenLightbox,
  onRetry,
}) {
  const hasText = Boolean(msg.text && msg.text.trim().length > 0);
  const time12h = showMetaLine ? formatTime12h(msg.created_at) : '';

  const sideCorners = isUser ? BUBBLE_CORNER_STYLES.user : BUBBLE_CORNER_STYLES.other;
  const cornerStyle = isFirstInGroup
    ? isLastInGroup
      ? sideCorners.firstLast
      : sideCorners.firstMid
    : isLastInGroup
      ? sideCorners.midLast
      : sideCorners.midMid;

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
              isUser ? outgoingBubbleStyle : incomingBubbleStyle,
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
                mediaReady={true}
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

export interface ChatThreadCanvasProps {
  threadId: string | null;
  isOpen: boolean;
  openSeq?: number;
  slideSettled?: boolean;
  isExiting?: boolean;
  onRequestClose: () => void;
  backInterceptRef?: React.MutableRefObject<(() => boolean) | null>;
}

/**
 * Reusable Pre-Warmed Shared Chat Canvas:
 * - Subscribes atomically to `@repo/api` `chatStore` for `threadId` (`useSyncExternalStore`).
 * - Uses staged tail-first paint (`INITIAL_PAINT_TAIL`) during open slide and UI-thread-only scroll tracking.
 * - Uses GPU-transformed `FloatingPropertyDrawer` + `chatContentSlideStyle` so ScrollView bounds stay stationary on card toggles.
 * - Uses pre-baked multi-DPI WebP wallpapers and zero-SVG voice bars for 60/120Hz scrolling.
 * - Hydrates signed media URLs strictly after slide settle when opening a thread with attachments.
 */
export const ChatThreadCanvas: React.FC<ChatThreadCanvasProps> = React.memo(
  function ChatThreadCanvas({
    threadId,
    isOpen,
    openSeq = 0,
    slideSettled = true,
    isExiting = false,
    onRequestClose,
    backInterceptRef,
  }) {
    const router = useRouter();
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const { refreshCounts } = useNotification();

    const { thread, messages, hasMore, signedUrls, hydrated } =
      useChatThreadStore(threadId);

    const [themeId, setThemeId] = useState<ChatThemeId>(() => getChatThemePreference());
    const [metaVisibilityOverrides, setMetaVisibilityOverrides] = useState<
      Record<string, boolean>
    >({});
    const [replyText, setReplyText] = useState('');
    const [sending, setSending] = useState(false);
    const [loadingCold, setLoadingCold] = useState(false);
    const [loadingEarlier, setLoadingEarlier] = useState(false);

    // Rich media & secondary sheet visibility (lazy-required when toggled)
    const [stagedAttachments, setStagedAttachments] = useState<StagedChatAttachment[]>([]);
    const [attachmentSheetVisible, setAttachmentSheetVisible] = useState(false);
    const [templatesSheetVisible, setTemplatesSheetVisible] = useState(false);
    const [optionsModalVisible, setOptionsModalVisible] = useState(false);
    const [safetyModalVisible, setSafetyModalVisible] = useState(false);
    const [isRecordingVoice, setIsRecordingVoice] = useState(false);
    const [processingMedia, setProcessingMedia] = useState(false);
    const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
    const [lightboxState, setLightboxState] = useState<{
      visible: boolean;
      images: LightboxImage[];
      initialIndex: number;
    }>({ visible: false, images: [], initialIndex: 0 });

    const chatScrollRef = useAnimatedRef<Animated.ScrollView>();
    const chatInputRef = useRef<ComponentRef<typeof TextInput>>(null);
    const retryPayloadMapRef = useRef<
      Map<string, { staged?: StagedChatAttachment[]; uploaded?: ChatAttachment[] }>
    >(new Map());
    const liveAnimatedMsgIdsRef = useRef<Set<string>>(new Set());
    const navLockRef = useRef(false);
    const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isKeyboardOpenRef = useRef(false);
    const shouldStickKeyboardBottomRef = useRef(false);
    const modalDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const modalDelaySubRef = useRef<{ remove: () => void } | null>(null);
    const loadingEarlierRef = useRef(false);
    const lastOpenKeyRef = useRef<string>('');
    const lastBoundThreadIdRef = useRef<string | null>(null);
    const initialScrollDoneRef = useRef(false);
    const pendingSendScrollRef = useRef(false);
    const isNearBottomRef = useRef(true);
    const viewportHeightRef = useRef(0);
    const contentHeightRef = useRef(0);
    const lastNativeContentHRef = useRef(0);
    const scrollOffsetRef = useRef(0);
    const prevOldestMsgIdRef = useRef<string | null>(null);
    const prevNewestMsgIdRef = useRef<string | null>(null);

    const attachRotate = useSharedValue(0);
    const composerActionScale = useSharedValue(1);
    const propertyCardProgress = useSharedValue(1);
    const isCardExpanded = useSharedValue(1);
    const hasSelectedPropertySV = useSharedValue(0);
    const didToggleInGestureSV = useSharedValue(0);
    const forceHiddenSV = useSharedValue(0);
    const keyboardHeightSV = useSharedValue(0);
    const scrollOffsetSV = useSharedValue(0);
    const contentHeightSV = useSharedValue(0);
    const viewportHeightSV = useSharedValue(0);
    const keyboardBaseViewHeightSV = useSharedValue(0);
    const shouldStickKeyboardBottomSV = useSharedValue(0);
    const isUserDraggingSV = useSharedValue(0);
    const hasMoreSV = useSharedValue(0);
    const loadingEarlierSV = useSharedValue(0);
    const isKeyboardOpenSV = useSharedValue(0);
    const slideSettledSV = useSharedValue(1);
    const isExitingSV = useSharedValue(0);
    const didTriggerLoadMoreSV = useSharedValue(0);
    const lastJsSyncedYSV = useSharedValue(-999);

    const theme = CHAT_THEMES[themeId] || CHAT_THEMES.atelier;
    const outgoingBubbleStyle = useMemo(
      () => ({
        backgroundColor: theme.outgoingBubbleBg,
        borderWidth: 1,
        borderColor: theme.outgoingBorder,
      }),
      [theme.outgoingBubbleBg, theme.outgoingBorder]
    );
    const incomingBubbleStyle = useMemo(
      () => ({
        backgroundColor: theme.incomingBubbleBg,
        borderWidth: 1,
        borderColor: theme.incomingBorder,
      }),
      [theme.incomingBubbleBg, theme.incomingBorder]
    );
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
    useEffect(() => {
      hasSelectedPropertySV.value = hasSelectedProperty ? 1 : 0;
    }, [hasSelectedProperty, hasSelectedPropertySV]);

    useEffect(() => {
      hasMoreSV.value = hasMore ? 1 : 0;
    }, [hasMore, hasMoreSV]);

    useEffect(() => {
      loadingEarlierSV.value = loadingEarlier ? 1 : 0;
      if (!loadingEarlier) {
        didTriggerLoadMoreSV.value = 0;
      }
    }, [loadingEarlier, loadingEarlierSV, didTriggerLoadMoreSV]);

    useEffect(() => {
      slideSettledSV.value = slideSettled ? 1 : 0;
    }, [slideSettled, slideSettledSV]);

    useEffect(() => {
      isExitingSV.value = isExiting ? 1 : 0;
    }, [isExiting, isExitingSV]);

    const rawPhone =
      selectedOther?.phone_number || (thread?.properties as any)?.phone || '';
    const phoneDigits = String(rawPhone).replace(/[^\d]/g, '');
    const hasWhatsAppPhone = phoneDigits.length > 0;
    const hasComposerContent = Boolean(
      replyText.trim().length > 0 || stagedAttachments.length > 0
    );
    const restingBottom = insets.bottom > 0 ? insets.bottom + 8 : 12;

    // Reset transient composer/card state when switching threads or reopening
    useEffect(() => {
      const openKey = `${threadId || ''}:${openSeq}`;
      if (lastOpenKeyRef.current === openKey) return;
      lastOpenKeyRef.current = openKey;

      if (!isOpen) {
        chatInputRef.current?.blur();
      }
      setMetaVisibilityOverrides((prev) =>
        Object.keys(prev).length === 0 ? prev : EMPTY_STRING_MAP
      );
      setReplyText((prev) => (prev ? '' : prev));
      setSending((prev) => (prev ? false : prev));
      setLoadingEarlier((prev) => (prev ? false : prev));
      loadingEarlierRef.current = false;
      setStagedAttachments((prev) => (prev.length === 0 ? prev : EMPTY_STAGED));
      setAttachmentSheetVisible((prev) => (prev ? false : prev));
      setTemplatesSheetVisible((prev) => (prev ? false : prev));
      setOptionsModalVisible((prev) => (prev ? false : prev));
      setSafetyModalVisible((prev) => (prev ? false : prev));
      setIsRecordingVoice((prev) => (prev ? false : prev));
      setProcessingMedia((prev) => (prev ? false : prev));
      setActiveAudioId((prev) => (prev !== null ? null : prev));
      setLightboxState((prev) =>
        prev.visible ? { visible: false, images: [], initialIndex: 0 } : prev
      );
      liveAnimatedMsgIdsRef.current.clear();
      retryPayloadMapRef.current.clear();

      propertyCardProgress.value = 1;
      isCardExpanded.value = 1;
      didToggleInGestureSV.value = 0;
      forceHiddenSV.value = 0;
      shouldStickKeyboardBottomSV.value = 0;
      shouldStickKeyboardBottomRef.current = false;
      keyboardBaseViewHeightSV.value = 0;
      isUserDraggingSV.value = 0;
      isKeyboardOpenRef.current = false;
      isKeyboardOpenSV.value = 0;
      didTriggerLoadMoreSV.value = 0;
      lastJsSyncedYSV.value = -999;
      attachRotate.value = 0;
      composerActionScale.value = 1;

      if (isOpen && threadId) {
        const isSameThread = lastBoundThreadIdRef.current === threadId;
        lastBoundThreadIdRef.current = threadId;
        initialScrollDoneRef.current = false;
        pendingSendScrollRef.current = false;
        isNearBottomRef.current = true;
        prevOldestMsgIdRef.current = null;
        prevNewestMsgIdRef.current = null;

        // When reopening a short/<=10-row same thread, visibleRows length doesn't shrink on open,
        // so onContentSizeChange won't re-fire; reset directly to bottom now.
        if (
          isSameThread &&
          messages.length <= INITIAL_PAINT_TAIL &&
          viewportHeightRef.current > 0 &&
          contentHeightRef.current > 0
        ) {
          const initY = Math.max(0, contentHeightRef.current - viewportHeightRef.current);
          scrollOffsetRef.current = initY;
          scrollOffsetSV.value = initY;
          chatScrollRef.current?.scrollTo({
            y: initY,
            animated: false,
          });
          initialScrollDoneRef.current = true;
        } else {
          contentHeightRef.current = 0;
          contentHeightSV.value = 0;
          scrollOffsetRef.current = 0;
          scrollOffsetSV.value = 0;
          if (viewportHeightRef.current > 0) {
            chatScrollRef.current?.scrollTo({ y: 0, animated: false });
          }
          requestAnimationFrame(() => {
            if (
              !initialScrollDoneRef.current &&
              viewportHeightRef.current > 0 &&
              lastNativeContentHRef.current > 0
            ) {
              const fallbackY = Math.max(
                0,
                lastNativeContentHRef.current - viewportHeightRef.current
              );
              contentHeightRef.current = lastNativeContentHRef.current;
              contentHeightSV.value = lastNativeContentHRef.current;
              scrollOffsetRef.current = fallbackY;
              scrollOffsetSV.value = fallbackY;
              chatScrollRef.current?.scrollTo({ y: fallbackY, animated: false });
              initialScrollDoneRef.current = true;
            }
          });
        }
        perfMark('chat canvas bound');
      }
    }, [
      threadId,
      openSeq,
      isOpen,
      propertyCardProgress,
      isCardExpanded,
      didToggleInGestureSV,
      forceHiddenSV,
      shouldStickKeyboardBottomSV,
      keyboardBaseViewHeightSV,
      isUserDraggingSV,
      contentHeightSV,
      scrollOffsetSV,
      chatScrollRef,
      attachRotate,
      composerActionScale,
    ]);

    // Back intercept for modals, trays, lightbox, and voice recorder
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

    useEffect(() => {
      attachRotate.value = withSpring(attachmentSheetVisible ? 45 : 0, SPRINGS.snappy);
    }, [attachmentSheetVisible, attachRotate]);

    useEffect(() => {
      composerActionScale.value = 0.86;
      composerActionScale.value = withSpring(1, SPRINGS.snappy);
    }, [hasComposerContent, composerActionScale]);

    useEffect(() => {
      if (!isOpen) return;
      const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
      const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
      const showSub = Keyboard.addListener(showEvent, () => {
        if (isExitingSV.value === 1) return;
        const wasOpen = isKeyboardOpenRef.current;
        isKeyboardOpenRef.current = true;
        isKeyboardOpenSV.value = 1;
        forceHiddenSV.value = 0;
        const extraPad =
          hasSelectedPropertySV.value === 1 && isCardExpanded.value === 0
            ? PROPERTY_DRAWER_HEIGHT
            : 0;
        if (!wasOpen) {
          const effectiveBottom = Math.max(0, contentHeightRef.current - extraPad);
          const nearBottom =
            effectiveBottom <= viewportHeightRef.current ||
            scrollOffsetRef.current + viewportHeightRef.current >= effectiveBottom - 96;
          shouldStickKeyboardBottomRef.current = nearBottom;
          shouldStickKeyboardBottomSV.value = nearBottom ? 1 : 0;
        }
        if (shouldStickKeyboardBottomRef.current) {
          const targetY = Math.max(
            0,
            contentHeightRef.current - extraPad - viewportHeightRef.current
          );
          if (targetY > scrollOffsetRef.current) {
            scrollOffsetRef.current = targetY;
            scrollOffsetSV.value = targetY;
            chatScrollRef.current?.scrollTo({ y: targetY, animated: true });
          }
        }
      });
      const hideSub = Keyboard.addListener(hideEvent, () => {
        isKeyboardOpenRef.current = false;
        isKeyboardOpenSV.value = 0;
        shouldStickKeyboardBottomRef.current = false;
        shouldStickKeyboardBottomSV.value = 0;
        keyboardBaseViewHeightSV.value = 0;
        if (isExitingSV.value === 1) return;
        forceHiddenSV.value = withTiming(1, { duration: 120 });
      });
      return () => {
        showSub.remove();
        hideSub.remove();
      };
    }, [isOpen, forceHiddenSV]);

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
        cancelAnimation(didToggleInGestureSV);
        cancelAnimation(forceHiddenSV);
        cancelAnimation(keyboardHeightSV);
        cancelAnimation(scrollOffsetSV);
        cancelAnimation(contentHeightSV);
        cancelAnimation(viewportHeightSV);
        cancelAnimation(keyboardBaseViewHeightSV);
        cancelAnimation(shouldStickKeyboardBottomSV);
        cancelAnimation(isUserDraggingSV);
        cancelAnimation(hasMoreSV);
        cancelAnimation(loadingEarlierSV);
        cancelAnimation(isKeyboardOpenSV);
        cancelAnimation(slideSettledSV);
        cancelAnimation(isExitingSV);
        cancelAnimation(didTriggerLoadMoreSV);
        cancelAnimation(lastJsSyncedYSV);
        if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
        if (modalDelayTimerRef.current) clearTimeout(modalDelayTimerRef.current);
        modalDelaySubRef.current?.remove();
      };
    }, [
      attachRotate,
      composerActionScale,
      propertyCardProgress,
      isCardExpanded,
      didToggleInGestureSV,
      forceHiddenSV,
      keyboardHeightSV,
      scrollOffsetSV,
      contentHeightSV,
      viewportHeightSV,
      keyboardBaseViewHeightSV,
      shouldStickKeyboardBottomSV,
      isUserDraggingSV,
      hasMoreSV,
      loadingEarlierSV,
      isKeyboardOpenSV,
      slideSettledSV,
      isExitingSV,
      didTriggerLoadMoreSV,
      lastJsSyncedYSV,
    ]);

    const hydrateSignedUrls = useCallback(
      async (msgs: ChatMessage[], targetThreadId: string, existingUrls: Record<string, string>) => {
        const paths = collectChatAttachmentPaths(msgs);
        if (paths.length === 0) return;
        const missing = paths.filter((p) => !existingUrls[p]);
        if (missing.length === 0) return;

        const map = await getSignedChatAttachmentUrls(missing);
        if (Object.keys(map).length > 0) {
          setThreadSignedUrls(targetThreadId, map);
        }
      },
      []
    );

    // Cold deep-link hydration ONLY if thread or messages missed store (never blocks preloaded chats)
    useEffect(() => {
      if (!isOpen || !slideSettled || !threadId || !user?.id) return;
      let active = true;

      if (!thread) {
        getConversationById(threadId)
          .then((found) => {
            if (active && found) {
              primeChatThread(found);
            }
          })
          .catch(() => undefined);
      }

      if (!hydrated) {
        setLoadingCold(true);
        getConversationMessagesPage(threadId, { limit: LOAD_EARLIER_PAGE_SIZE })
          .then((page) => {
            if (!active) return;
            setThreadMessages(threadId, page.messages, page.hasMore, true);
            setLoadingCold(false);
          })
          .catch(() => {
            if (active) setLoadingCold(false);
          });
      } else {
        setLoadingCold(false);
      }

      return () => {
        active = false;
      };
    }, [isOpen, slideSettled, threadId, user?.id, thread, hydrated]);

    // Delivery, read receipts & lazy signed-URL hydration strictly after open slide settles
    useEffect(() => {
      if (!isOpen || !slideSettled || !threadId || !user?.id) return;
      let active = true;

      markThreadReadInStore(user.id, threadId);
      markMessagesAsDelivered(threadId, user.id).catch(() => undefined);
      markConversationMessagesAsRead(threadId, user.id)
        .then((res) => {
          if (active && (res?.count ?? 0) > 0) {
            refreshCounts();
            notifyChatPrefsChange();
          }
        })
        .catch(() => undefined);

      return () => {
        active = false;
      };
    }, [isOpen, slideSettled, threadId, openSeq, user?.id, refreshCounts]);

    // Lazy fetch signed attachment URLs strictly after slide settles when messages contain attachments
    useEffect(() => {
      if (!isOpen || !slideSettled || !threadId || messages.length === 0) return;
      hydrateSignedUrls(messages, threadId, signedUrls).catch(() => undefined);
    }, [isOpen, slideSettled, threadId, messages, signedUrls, hydrateSignedUrls]);

    // Animated UI-Thread Styles
    const dockKeyboardStyle = useAnimatedStyle(() => {
      const effectiveKbH = keyboardHeightSV.value * (1 - forceHiddenSV.value);
      if (effectiveKbH <= 0.5) return { transform: [{ translateY: 0 }] };
      const lift = Math.max(0, effectiveKbH - restingBottom + 8);
      return { transform: [{ translateY: -lift }] };
    }, [restingBottom]);

    const stageKeyboardStyle = useAnimatedStyle(() => {
      const effectiveKbH = keyboardHeightSV.value * (1 - forceHiddenSV.value);
      if (effectiveKbH <= 0.5) return { marginBottom: 0 };
      return { marginBottom: Math.max(0, effectiveKbH - restingBottom + 8) };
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
        [0, 0.4, 1],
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
      if (hasSelectedPropertySV.value !== 1) {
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
    });

    const personExpandedSubStyle = useAnimatedStyle(() => ({
      opacity: propertyCardProgress.value,
    }));

    const personCollapsedSubStyle = useAnimatedStyle(() => ({
      opacity: interpolate(propertyCardProgress.value, [0, 1], [1, 0], Extrapolation.CLAMP),
    }));

    const headerCollapsedHandleStyle = useAnimatedStyle(() => ({
      opacity: interpolate(propertyCardProgress.value, [0, 0.35], [1, 0], Extrapolation.CLAMP),
    }));

    // Lock bottom-anchored messages 1:1 with the rising keyboard & composer bar on the UI thread (WhatsApp feel).
    useAnimatedReaction(
      () => Math.max(0, keyboardHeightSV.value * (1 - forceHiddenSV.value) - restingBottom + 8),
      (lift, prevLift) => {
        if (lift <= 0.5) return;
        if ((prevLift === null || prevLift <= 0.5) && viewportHeightSV.value > 0) {
          keyboardBaseViewHeightSV.value = viewportHeightSV.value;
        }
        if (shouldStickKeyboardBottomSV.value !== 1 || isUserDraggingSV.value === 1) return;
        const baseH =
          keyboardBaseViewHeightSV.value > 0
            ? keyboardBaseViewHeightSV.value
            : viewportHeightSV.value;
        if (baseH <= 0) return;
        const extraPad =
          hasSelectedPropertySV.value === 1 && isCardExpanded.value === 0
            ? PROPERTY_DRAWER_HEIGHT
            : 0;
        const curViewH = Math.max(120, baseH - lift);
        const targetY = Math.max(0, contentHeightSV.value - extraPad - curViewH);
        if (targetY > scrollOffsetSV.value) {
          scrollTo(chatScrollRef, 0, targetY, false);
        }
      },
      [restingBottom]
    );

    const nativeScrollGesture = useMemo(() => Gesture.Native(), []);

    // Swipe UP collapses Property Details; Swipe DOWN expands Property Details (default expanded on open)
    const swipeCardGesture = useMemo(
      () =>
        Gesture.Pan()
          .activeOffsetY([-12, 12])
          .failOffsetX([-20, 20])
          .simultaneousWithExternalGesture(nativeScrollGesture)
          .onBegin(() => {
            'worklet';
            didToggleInGestureSV.value = 0;
          })
          .onUpdate((e) => {
            'worklet';
            if (hasSelectedPropertySV.value !== 1) return;
            if (didToggleInGestureSV.value === 1) return;
            if (e.translationY < -22 && isCardExpanded.value === 1) {
              didToggleInGestureSV.value = 1;
              isCardExpanded.value = 0;
              propertyCardProgress.value = withTiming(0, {
                duration: 190,
                easing: Easing.out(Easing.cubic),
              });
            } else if (e.translationY > 22 && isCardExpanded.value === 0) {
              didToggleInGestureSV.value = 1;
              isCardExpanded.value = 1;
              propertyCardProgress.value = withTiming(1, {
                duration: 210,
                easing: Easing.out(Easing.cubic),
              });
            }
          }),
      [
        nativeScrollGesture,
        hasSelectedPropertySV,
        didToggleInGestureSV,
        isCardExpanded,
        propertyCardProgress,
      ]
    );

    const handleTogglePropertyCard = useCallback(() => {
      if (!hasSelectedProperty) return;
      triggerSelectionHaptic();
      const nextExpand = isCardExpanded.value === 0;
      isCardExpanded.value = nextExpand ? 1 : 0;
      propertyCardProgress.value = withTiming(nextExpand ? 1 : 0, {
        duration: nextExpand ? 210 : 190,
        easing: Easing.out(Easing.cubic),
      });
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
      setAttachmentSheetVisible(false);
      setTemplatesSheetVisible(false);
      onRequestClose();
    }, [onRequestClose]);

    const handleToggleAttachmentSheet = useCallback(() => {
      triggerSelectionHaptic();
      if (isKeyboardOpenRef.current) {
        Keyboard.dismiss();
      }
      setTemplatesSheetVisible(false);
      setAttachmentSheetVisible((prev) => !prev);
    }, []);

    const handleToggleTemplatesSheet = useCallback(() => {
      triggerSelectionHaptic();
      if (isKeyboardOpenRef.current) {
        Keyboard.dismiss();
      }
      setAttachmentSheetVisible(false);
      setTemplatesSheetVisible((prev) => !prev);
    }, []);

    const handleDismissTrays = useCallback(() => {
      setAttachmentSheetVisible(false);
      setTemplatesSheetVisible(false);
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
          deleteChatAttachment(partial.storage_path, partial.thumbnail_path).catch(
            () => undefined
          );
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
      if ((!text && activeStaged.length === 0) || !threadId || !user?.id || sending) {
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
        conversation_id: threadId,
        sender_id: user.id,
        text,
        message_type: deriveMessageType(optimisticAttachments),
        attachments: optimisticAttachments,
        client_temp_id: clientTempId,
        status: 'sending',
        is_read: false,
        created_at: new Date().toISOString(),
      };

      setThreadMessages(threadId, (prev) => [...prev, optimisticMsg]);
      pendingSendScrollRef.current = true;
      isNearBottomRef.current = true;
      const extraPad =
        hasSelectedProperty && isCardExpanded.value === 0 ? PROPERTY_DRAWER_HEIGHT : 0;
      const sendY = Math.max(0, contentHeightRef.current - extraPad - viewportHeightRef.current);
      if (sendY > 0) {
        scrollOffsetRef.current = sendY;
        scrollOffsetSV.value = sendY;
        chatScrollRef.current?.scrollTo({ y: sendY, animated: true });
      }

      try {
        let uploadedAttachments: ChatAttachment[] = [];
        if (activeStaged.length > 0) {
          uploadedAttachments = await uploadStagedBatch(threadId, activeStaged);
          retryPayloadMapRef.current.set(clientTempId, { uploaded: uploadedAttachments });
        }

        const res = await sendChatMessage(threadId, user.id, text, {
          attachments: uploadedAttachments,
          clientTempId,
        });

        if (res.success && res.data) {
          retryPayloadMapRef.current.delete(clientTempId);
          const realMsg = res.data;
          setThreadMessages(threadId, (prev) =>
            prev.some((m) => m.id === realMsg.id)
              ? prev.filter((m) => m.id !== clientTempId)
              : prev.map((m) =>
                  m.id === clientTempId
                    ? {
                        ...realMsg,
                        status: realMsg.delivered_at ? ('delivered' as const) : ('sent' as const),
                      }
                    : m
                )
          );
          const nowIso = realMsg.created_at || new Date().toISOString();
          const updatedPreview = formatMessagePreview(text, uploadedAttachments);
          updateThreadPreviewInStore(threadId, updatedPreview, nowIso);
          notifyChatPrefsChange();
        } else {
          if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
            retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
          }
          setThreadMessages(threadId, (prev) =>
            prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' as const } : m))
          );
        }
      } catch (err) {
        console.error('[Chat] Error sending message:', err);
        if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
          retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
        }
        setThreadMessages(threadId, (prev) =>
          prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' as const } : m))
        );
      } finally {
        setSending(false);
      }
    };

    const resendMessage = useCallback(
      async (failedMsg: ChatMessage) => {
        if (!threadId || !user?.id) return;
        triggerSelectionHaptic();

        const tempKey = failedMsg.client_temp_id || failedMsg.id;
        const retryData = retryPayloadMapRef.current.get(tempKey);

        setThreadMessages(threadId, (prev) =>
          prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'sending' as const } : m))
        );

        try {
          let uploadedAttachments: ChatAttachment[] = retryData?.uploaded || [];
          if (
            uploadedAttachments.length === 0 &&
            retryData?.staged &&
            retryData.staged.length > 0
          ) {
            uploadedAttachments = await uploadStagedBatch(threadId, retryData.staged);
            retryPayloadMapRef.current.set(tempKey, { uploaded: uploadedAttachments });
          }

          const res = await sendChatMessage(threadId, user.id, failedMsg.text, {
            attachments: uploadedAttachments,
            clientTempId: tempKey,
          });

          if (res.success && res.data) {
            triggerSuccessHaptic();
            retryPayloadMapRef.current.delete(tempKey);
            const realMsg = res.data;
            setThreadMessages(threadId, (prev) =>
              prev.some((m) => m.id === realMsg.id)
                ? prev.filter((m) => m.id !== failedMsg.id)
                : prev.map((m) =>
                    m.id === failedMsg.id
                      ? {
                          ...realMsg,
                          status: realMsg.delivered_at ? ('delivered' as const) : ('sent' as const),
                        }
                      : m
                  )
            );
            const resentPreview = formatMessagePreview(
              failedMsg.text || '',
              uploadedAttachments
            );
            updateThreadPreviewInStore(threadId, resentPreview, realMsg.created_at);
            notifyChatPrefsChange();
          } else {
            setThreadMessages(threadId, (prev) =>
              prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'failed' as const } : m))
            );
          }
        } catch (err) {
          console.error('[Chat] Error resending message:', err);
          setThreadMessages(threadId, (prev) =>
            prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'failed' as const } : m))
          );
        }
      },
      [threadId, user?.id]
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
        const remaining =
          CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - stagedAttachments.length;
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
        const remaining =
          CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - stagedAttachments.length;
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
        const remaining =
          CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - stagedAttachments.length;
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

    // Chronological grouping metadata in top-to-bottom order (0 = oldest, N-1 = newest)
    const chronologicalRows = useMemo<MessageRowMeta[]>(() => {
      const senderId = user?.id;
      const totalLen = messages.length;
      if (totalLen === 0 || !senderId) return [];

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

      const chronological: MessageRowMeta[] = new Array(totalLen);
      for (let idx = 0; idx < totalLen; idx += 1) {
        const msg = messages[idx];
        const prevMsg = idx > 0 ? messages[idx - 1] : null;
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

        const attachments = getMessageAttachments(msg);
        const hasAudio = attachments.some((a) => a.type === 'AUDIO');
        const animKey = msg.client_temp_id || msg.id || `msg-${idx}`;
        const shouldAnimate =
          Boolean(animKey && liveAnimatedMsgIdsRef.current.has(animKey)) ||
          Boolean(msg.id && liveAnimatedMsgIdsRef.current.has(msg.id));

        chronological[idx] = {
          msg,
          animKey,
          isUser,
          isFirstInGroup,
          isLastInGroup,
          isLastFromSender: idx === lastUserMsgIdx || idx === lastOtherMsgIdx,
          showDatePill,
          dateLabel: showDatePill ? formatChatDateLabel(msg.created_at) : '',
          shouldAnimate,
          attachments,
          hasAttachments: attachments.length > 0,
          hasAudio,
        };
      }

      return chronological;
    }, [messages, user?.id]);

    const visibleRows = useMemo(
      () =>
        !slideSettled && chronologicalRows.length > INITIAL_PAINT_TAIL
          ? chronologicalRows.slice(-INITIAL_PAINT_TAIL)
          : chronologicalRows,
      [slideSettled, chronologicalRows]
    );

    const handleLoadEarlier = useCallback(() => {
      if (
        !isOpen ||
        !threadId ||
        !hasMore ||
        loadingEarlierRef.current ||
        messages.length === 0
      ) {
        return;
      }
      const oldestCreatedAt = messages[0]?.created_at;
      if (!oldestCreatedAt) return;

      loadingEarlierRef.current = true;
      setLoadingEarlier(true);

      getConversationMessagesPage(threadId, {
        limit: LOAD_EARLIER_PAGE_SIZE,
        before: oldestCreatedAt,
      })
        .then((page) => {
          if (page.messages.length > 0) {
            prependThreadMessages(threadId, page.messages, page.hasMore);
          } else {
            prependThreadMessages(threadId, [], false);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          loadingEarlierRef.current = false;
          setLoadingEarlier(false);
        });
    }, [isOpen, threadId, hasMore, messages]);

    const handleListLayout = useCallback(
      (e: LayoutChangeEvent) => {
        const nextH = e.nativeEvent.layout.height;
        const prevH = viewportHeightRef.current;
        viewportHeightRef.current = nextH;
        viewportHeightSV.value = nextH;
        if (!isKeyboardOpenRef.current) {
          keyboardBaseViewHeightSV.value = nextH;
        }
        const contentH = contentHeightRef.current;
        const extraPad =
          hasSelectedProperty && isCardExpanded.value === 0 ? PROPERTY_DRAWER_HEIGHT : 0;

        if (contentH > 0 && !initialScrollDoneRef.current) {
          const initY = Math.max(0, contentH - nextH);
          if (initY > 2) {
            scrollOffsetRef.current = initY;
            scrollOffsetSV.value = initY;
            chatScrollRef.current?.scrollTo({
              y: initY,
              animated: false,
            });
          } else {
            scrollOffsetRef.current = 0;
            scrollOffsetSV.value = 0;
            chatScrollRef.current?.scrollTo({ y: 0, animated: false });
          }
          initialScrollDoneRef.current = true;
        } else if (
          isKeyboardOpenRef.current &&
          shouldStickKeyboardBottomRef.current &&
          nextH < prevH
        ) {
          const kbY = Math.max(0, contentH - extraPad - nextH);
          if (kbY > scrollOffsetRef.current) {
            scrollOffsetRef.current = kbY;
            scrollOffsetSV.value = kbY;
            chatScrollRef.current?.scrollTo({
              y: kbY,
              animated: false,
            });
          }
        }
      },
      [
        hasSelectedProperty,
        isCardExpanded,
        viewportHeightSV,
        keyboardBaseViewHeightSV,
        scrollOffsetSV,
        chatScrollRef,
      ]
    );

    const handleListContentSizeChange = useCallback(
      (_w: number, h: number) => {
        const prevH = contentHeightRef.current;
        contentHeightRef.current = h;
        lastNativeContentHRef.current = h;
        contentHeightSV.value = h;

        const oldestId = visibleRows[0]?.msg.id || null;
        const newestId = visibleRows[visibleRows.length - 1]?.msg.id || null;
        const didPrepend =
          Boolean(prevOldestMsgIdRef.current) &&
          Boolean(oldestId) &&
          oldestId !== prevOldestMsgIdRef.current &&
          prevH > 0 &&
          h > prevH;
        const didAppendAtBottom =
          Boolean(prevNewestMsgIdRef.current) &&
          Boolean(newestId) &&
          newestId !== prevNewestMsgIdRef.current;
        prevOldestMsgIdRef.current = oldestId;
        prevNewestMsgIdRef.current = newestId;

        const viewH = viewportHeightRef.current;
        if (viewH <= 0) return;

        const extraPad =
          hasSelectedProperty && isCardExpanded.value === 0 ? PROPERTY_DRAWER_HEIGHT : 0;

        if (!initialScrollDoneRef.current) {
          const initY = Math.max(0, h - viewH);
          if (initY > 2) {
            scrollOffsetRef.current = initY;
            scrollOffsetSV.value = initY;
            chatScrollRef.current?.scrollTo({
              y: initY,
              animated: false,
            });
          } else {
            scrollOffsetRef.current = 0;
            scrollOffsetSV.value = 0;
            chatScrollRef.current?.scrollTo({ y: 0, animated: false });
          }
          initialScrollDoneRef.current = true;
          return;
        }

        if (didPrepend) {
          const maxY = Math.max(0, h - viewH);
          const compensatedY = isNearBottomRef.current
            ? maxY
            : Math.min(maxY, Math.max(0, scrollOffsetRef.current + (h - prevH)));
          scrollOffsetRef.current = compensatedY;
          scrollOffsetSV.value = compensatedY;
          chatScrollRef.current?.scrollTo({
            y: compensatedY,
            animated: false,
          });
          return;
        }

        if (pendingSendScrollRef.current) {
          pendingSendScrollRef.current = false;
          const targetY = Math.max(0, h - extraPad - viewH);
          if (targetY > 0) {
            scrollOffsetRef.current = targetY;
            scrollOffsetSV.value = targetY;
            chatScrollRef.current?.scrollTo({
              y: targetY,
              animated: true,
            });
          }
          return;
        }

        if (didAppendAtBottom && isNearBottomRef.current) {
          const targetY = Math.max(0, h - extraPad - viewH);
          if (targetY > scrollOffsetRef.current) {
            scrollOffsetRef.current = targetY;
            scrollOffsetSV.value = targetY;
            chatScrollRef.current?.scrollTo({
              y: targetY,
              animated: true,
            });
          }
        }
      },
      [visibleRows, hasSelectedProperty, isCardExpanded, contentHeightSV, scrollOffsetSV, chatScrollRef]
    );

    const syncScrollRefsJS = useCallback(
      (
        y: number,
        viewH: number,
        contentH: number,
        nearBottom: boolean,
        stickKeyboard: number
      ) => {
        scrollOffsetRef.current = y;
        viewportHeightRef.current = viewH;
        contentHeightRef.current = contentH;
        isNearBottomRef.current = nearBottom;
        if (stickKeyboard !== -1) {
          shouldStickKeyboardBottomRef.current = stickKeyboard === 1;
        }
      },
      []
    );

    const handleListScroll = useAnimatedScrollHandler(
      {
        onBeginDrag: () => {
          'worklet';
          isUserDraggingSV.value = 1;
        },
        onScroll: (e) => {
          'worklet';
          const y = e.contentOffset.y;
          const viewH = e.layoutMeasurement.height;
          const contentH = e.contentSize.height;
          scrollOffsetSV.value = y;
          viewportHeightSV.value = viewH;
          contentHeightSV.value = contentH;

          const extraPad =
            hasSelectedPropertySV.value === 1 && isCardExpanded.value === 0
              ? PROPERTY_DRAWER_HEIGHT
              : 0;
          const effectiveBottom = Math.max(0, contentH - extraPad);
          const nearBottom = y + viewH >= effectiveBottom - 84;
          if (isUserDraggingSV.value === 1 && isKeyboardOpenSV.value === 1) {
            shouldStickKeyboardBottomSV.value = nearBottom ? 1 : 0;
          }

          if (
            slideSettledSV.value === 1 &&
            contentH > viewH + 24 &&
            y <= 120 &&
            hasMoreSV.value === 1 &&
            loadingEarlierSV.value === 0 &&
            didTriggerLoadMoreSV.value === 0
          ) {
            didTriggerLoadMoreSV.value = 1;
            runOnJS(handleLoadEarlier)();
          }

          if (Math.abs(y - lastJsSyncedYSV.value) >= 48) {
            lastJsSyncedYSV.value = y;
            runOnJS(syncScrollRefsJS)(y, viewH, contentH, nearBottom, -1);
          }
        },
        onEndDrag: (e) => {
          'worklet';
          const y = e.contentOffset.y;
          const viewH = e.layoutMeasurement.height;
          const contentH = e.contentSize.height;
          scrollOffsetSV.value = y;
          viewportHeightSV.value = viewH;
          contentHeightSV.value = contentH;
          isUserDraggingSV.value = 0;

          const extraPad =
            hasSelectedPropertySV.value === 1 && isCardExpanded.value === 0
              ? PROPERTY_DRAWER_HEIGHT
              : 0;
          const nearBottom = y + viewH >= Math.max(0, contentH - extraPad) - 84;
          let stickVal = -1;
          if (isKeyboardOpenSV.value === 1) {
            shouldStickKeyboardBottomSV.value = nearBottom ? 1 : 0;
            stickVal = nearBottom ? 1 : 0;
          }
          lastJsSyncedYSV.value = y;
          runOnJS(syncScrollRefsJS)(y, viewH, contentH, nearBottom, stickVal);
        },
        onMomentumEnd: (e) => {
          'worklet';
          const y = e.contentOffset.y;
          const viewH = e.layoutMeasurement.height;
          const contentH = e.contentSize.height;
          scrollOffsetSV.value = y;
          viewportHeightSV.value = viewH;
          contentHeightSV.value = contentH;
          isUserDraggingSV.value = 0;

          const extraPad =
            hasSelectedPropertySV.value === 1 && isCardExpanded.value === 0
              ? PROPERTY_DRAWER_HEIGHT
              : 0;
          const nearBottom = y + viewH >= Math.max(0, contentH - extraPad) - 84;
          lastJsSyncedYSV.value = y;
          runOnJS(syncScrollRefsJS)(y, viewH, contentH, nearBottom, -1);
        },
      },
      [
        isUserDraggingSV,
        scrollOffsetSV,
        viewportHeightSV,
        contentHeightSV,
        hasSelectedPropertySV,
        isCardExpanded,
        isKeyboardOpenSV,
        shouldStickKeyboardBottomSV,
        slideSettledSV,
        hasMoreSV,
        loadingEarlierSV,
        didTriggerLoadMoreSV,
        lastJsSyncedYSV,
        handleLoadEarlier,
        syncScrollRefsJS,
      ]
    );

    const renderedMessageRows = useMemo(
      () =>
        visibleRows.map((row) => {
          const override = metaVisibilityOverrides[row.msg.id];
          const showMetaLine =
            row.msg.status === 'failed' ||
            (override !== undefined ? override : row.isLastFromSender);
          return (
            <MessageBubbleRow
              key={row.animKey}
              msg={row.msg}
              attachments={row.attachments}
              isUser={row.isUser}
              isFirstInGroup={row.isFirstInGroup}
              isLastInGroup={row.isLastInGroup}
              showMetaLine={showMetaLine}
              showDatePill={row.showDatePill}
              shouldAnimate={row.shouldAnimate}
              dateLabel={row.dateLabel}
              signedUrls={row.hasAttachments ? signedUrls : EMPTY_SIGNED_URLS}
              activeAudioId={row.hasAudio ? activeAudioId : null}
              theme={theme}
              outgoingBubbleStyle={outgoingBubbleStyle}
              incomingBubbleStyle={incomingBubbleStyle}
              onActivateAudio={setActiveAudioId}
              onToggleSelect={handleToggleSelectMsg}
              onOpenLightbox={handleOpenLightbox}
              onRetry={resendMessage}
            />
          );
        }),
      [
        visibleRows,
        metaVisibilityOverrides,
        signedUrls,
        activeAudioId,
        theme,
        outgoingBubbleStyle,
        incomingBubbleStyle,
        handleToggleSelectMsg,
        handleOpenLightbox,
        resendMessage,
      ]
    );

    const chatScrollBottomPad =
      restingBottom +
      96 +
      (stagedAttachments.length > 0 ? 80 : 0) +
      (showPredictiveStrip ? 48 : 0);

    const bottomSpacerHeight =
      chatScrollBottomPad + (hasSelectedProperty ? PROPERTY_DRAWER_HEIGHT : 0);

    const chatScrollTopPad = 12;

    const listContentContainerStyle = useMemo(
      () => [styles.chatMessagesContent, { paddingTop: chatScrollTopPad }],
      [chatScrollTopPad]
    );

    const safetyHeader = useMemo(
      () => (
        <View style={styles.safetyHeaderWrap}>
          {loadingEarlier ? (
            <View style={styles.earlierSpinnerWrap}>
              <ActivityIndicator size="small" color={COLORS.brandRose} />
            </View>
          ) : null}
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
        </View>
      ),
      [loadingEarlier, theme.isDark, openModalAfterKeyboardDismiss]
    );

    const bottomSpacer = useMemo(
      () => <View style={{ height: bottomSpacerHeight }} />,
      [bottomSpacerHeight]
    );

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
        {isOpen && (
          <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
        )}

        {/* 1. Solid Opaque Top Header */}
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
                  resizeMethod="resize"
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
                      style={[
                        styles.headerSubLayer,
                        styles.collapsedSubRow,
                        personCollapsedSubStyle,
                      ]}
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
                    (theme.isDark
                      ? styles.whatsappButtonDisabledDark
                      : styles.whatsappButtonDisabled),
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

        {/* 2. Clipped Chat Canvas + Pushed Property Drawer + Chat Stage */}
        <View style={[styles.chatBodyClip, { backgroundColor: theme.canvasBg }]}>
          <ChatWallpaper themeId={themeId} />

          <KeyboardSyncBridge keyboardHeightSV={keyboardHeightSV} isExitingSV={isExitingSV} />

          {/* Stationary Gesture Host: card overlay never shifts ScrollView/GestureDetector bounds */}
          <GestureDetector gesture={swipeCardGesture}>
            <View style={styles.chatTouchHost}>
              <Animated.View style={[styles.chatStageWrap, stageKeyboardStyle]}>
                {loadingCold && messages.length === 0 ? (
                  <View style={styles.coldLoadingCenter}>
                    <ActivityIndicator size="small" color={COLORS.brandRose} />
                  </View>
                ) : messages.length === 0 ? (
                  <GestureDetector gesture={nativeScrollGesture}>
                    <ScrollView
                      style={styles.scrollView}
                      contentContainerStyle={listContentContainerStyle}
                      showsVerticalScrollIndicator={false}
                      keyboardDismissMode="interactive"
                      keyboardShouldPersistTaps="handled"
                    >
                      <Animated.View style={chatContentSlideStyle}>
                        {safetyHeader}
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
                        {bottomSpacer}
                      </Animated.View>
                    </ScrollView>
                  </GestureDetector>
                ) : (
                  <GestureDetector gesture={nativeScrollGesture}>
                    <Animated.ScrollView
                      ref={chatScrollRef}
                      style={styles.scrollView}
                      contentContainerStyle={listContentContainerStyle}
                      showsVerticalScrollIndicator={false}
                      keyboardDismissMode="interactive"
                      keyboardShouldPersistTaps="handled"
                      onLayout={handleListLayout}
                      onContentSizeChange={handleListContentSizeChange}
                      onScroll={handleListScroll}
                      scrollEventThrottle={16}
                    >
                      <Animated.View style={chatContentSlideStyle}>
                        {safetyHeader}
                        {renderedMessageRows}
                        {bottomSpacer}
                      </Animated.View>
                    </Animated.ScrollView>
                  </GestureDetector>
                )}
              </Animated.View>

              {/* Floating Editorial Property Card (GPU slide overlay; content pushed cleanly via chatContentSlideStyle) */}
              {thread?.properties && (
                <FloatingPropertyDrawer
                  isCardExpanded={isCardExpanded}
                  propertyCardSlideStyle={propertyCardSlideStyle}
                  headerSolid={theme.headerSolid}
                  isDark={theme.isDark}
                  propTitle={thread.properties.title}
                  propThumb={selectedPropThumb}
                  propAddress={thread.properties.address || 'Verified luxury residence'}
                  formattedPropPrice={formattedSelectedPropPrice}
                  onOpenListing={handleOpenListingFromChat}
                  onToggleCollapse={handleTogglePropertyCard}
                />
              )}
            </View>
          </GestureDetector>

          {(attachmentSheetVisible || templatesSheetVisible) && (
            <Pressable
              style={[StyleSheet.absoluteFill, styles.inTreeTrayBackdrop]}
              accessibilityRole="button"
              accessibilityLabel="Close overlay"
              onPress={handleDismissTrays}
            />
          )}

          {/* 4. Floating Liquid-Glass Bottom Dock */}
          <Animated.View
            style={[styles.floatingDockWrap, dockKeyboardStyle]}
            pointerEvents="box-none"
            collapsable={false}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <LinearGradient
                colors={[theme.mistClear, theme.mistSolid, theme.mistSolid]}
                locations={[0, 0.45, 1]}
                style={StyleSheet.absoluteFill}
              />
            </View>

            <View
              pointerEvents="box-none"
              style={[styles.floatingDockInner, { paddingBottom: restingBottom }]}
            >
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

              <StagedAttachmentsTray
                items={stagedAttachments}
                onRemove={(localId) =>
                  setStagedAttachments((prev) =>
                    prev.filter((item) => item.localId !== localId)
                  )
                }
                accentColor={COLORS.brandRose}
              />

              {VoiceRecorderComponent ? (
                <VoiceRecorderComponent
                  onCancel={() => setIsRecordingVoice(false)}
                  onSendVoiceNote={handleSendVoiceNote}
                  accentColor={COLORS.brandRose}
                />
              ) : (
                <View
                  collapsable={false}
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

                  <View collapsable={false} style={styles.composerRow}>
                    <Pressable
                      collapsable={false}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                      style={({ pressed }) => [
                        styles.attachButton,
                        theme.isDark && { backgroundColor: 'rgba(255,255,255,0.10)' },
                        attachmentSheetVisible && styles.attachButtonActive,
                        pressed && { opacity: 0.75 },
                      ]}
                      onPress={handleToggleAttachmentSheet}
                      disabled={processingMedia || sending}
                      accessibilityRole="button"
                      accessibilityLabel={
                        attachmentSheetVisible ? 'Close attachments' : 'Attach photo or document'
                      }
                    >
                      {processingMedia ? (
                        <ActivityIndicator size="small" color={COLORS.brandRose} />
                      ) : (
                        <Animated.View pointerEvents="none" style={attachPlusStyle}>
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
                    </Pressable>

                    {replyText.length === 0 && (
                      <Pressable
                        collapsable={false}
                        hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                        style={({ pressed }) => [
                          styles.templatesButton,
                          templatesSheetVisible && styles.templatesButtonActive,
                          pressed && { opacity: 0.75 },
                        ]}
                        onPress={handleToggleTemplatesSheet}
                        disabled={sending}
                        accessibilityRole="button"
                        accessibilityLabel={
                          templatesSheetVisible ? 'Close templates' : 'Message templates'
                        }
                      >
                        <Ionicons
                          name={templatesSheetVisible ? 'sparkles' : 'sparkles-outline'}
                          size={17}
                          color={templatesSheetVisible ? '#ffffff' : COLORS.brandRose}
                        />
                      </Pressable>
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
                      onFocus={() => {
                        const extraPad =
                          hasSelectedProperty && isCardExpanded.value === 0
                            ? PROPERTY_DRAWER_HEIGHT
                            : 0;
                        const effectiveBottom = Math.max(0, contentHeightRef.current - extraPad);
                        const nearBottom =
                          effectiveBottom <= viewportHeightRef.current ||
                          scrollOffsetRef.current + viewportHeightRef.current >=
                            effectiveBottom - 96;
                        isKeyboardOpenRef.current = true;
                        isKeyboardOpenSV.value = 1;
                        shouldStickKeyboardBottomRef.current = nearBottom;
                        shouldStickKeyboardBottomSV.value = nearBottom ? 1 : 0;
                        if (
                          keyboardBaseViewHeightSV.value <= 0 &&
                          viewportHeightRef.current > 0
                        ) {
                          keyboardBaseViewHeightSV.value = viewportHeightRef.current;
                        }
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

        {safetyModalVisible && (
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
                <View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, styles.safetyModalVeil]}
                />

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
  }
);

export default ChatThreadCanvas;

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
  chatTouchHost: {
    flex: 1,
    position: 'relative',
  },
  chatStageWrap: {
    flex: 1,
  },
  propertyCardLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: PROPERTY_DRAWER_HEIGHT,
    zIndex: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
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
  coldLoadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  earlierSpinnerWrap: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  chatMessagesContent: {
    paddingHorizontal: 14,
  },
  safetyHeaderWrap: {
    paddingBottom: 10,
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
    alignItems: 'center',
  },
  safetyShieldCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  safetyModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.inkPrimary,
    marginBottom: 14,
  },
  safetyTipsList: {
    width: '100%',
    gap: 12,
    marginBottom: 18,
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
    backgroundColor: '#fef3c7',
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
    marginBottom: 2,
  },
  safetyTipDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.inkMuted,
  },
  safetyGotItBtn: {
    width: '100%',
    height: 46,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.inkPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyGotItText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
