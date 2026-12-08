import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useMemo,
  type ComponentRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  Animated,
  Easing,
  Alert,
  Dimensions,
  Keyboard,
  useWindowDimensions,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Conversation,
  ChatMessage,
  ChatAttachment,
  CHAT_ATTACHMENT_LIMITS,
  useChatThreadStore,
  getConversationMessagesPage,
  sendChatMessage,
  markMessagesAsDelivered,
  markConversationMessagesAsRead,
  markEnquiryAsRead,
  uploadChatAttachment,
  getSignedChatAttachmentUrls,
  deleteChatAttachment,
  getMessageAttachments,
  deriveMessageType,
  formatMessagePreview,
  collectChatAttachmentPaths,
  formatINRPrice,
  formatTime12h,
  parseWhatsAppFormatting,
  setActiveOpenThreadId,
  setThreadMessages,
  prependThreadMessages,
  setThreadSignedUrls,
  updateThreadPreviewInStore,
  markThreadReadInStore,
  type FormattedTextSegment,
} from '@repo/api';
import MessageStatusTicks from './MessageStatusTicks';
import type { StagedChatAttachment } from './chat/chatMediaUtils';
import StagedAttachmentsTray from './chat/StagedAttachmentsTray';
import ChatMediaBubble, { type LightboxImage } from './chat/ChatMediaBubble';
import { OWNER_COLORS } from '../theme/tokens';

let cachedAttachmentSheet: React.ComponentType<any> | null = null;
function getAttachmentSheetComponent() {
  if (!cachedAttachmentSheet) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedAttachmentSheet = require('./chat/ChatAttachmentSheet').default;
  }
  return cachedAttachmentSheet!;
}

let cachedVoiceRecorderBar: React.ComponentType<any> | null = null;
function getVoiceRecorderBarComponent() {
  if (!cachedVoiceRecorderBar) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedVoiceRecorderBar = require('./chat/VoiceNoteRecorderBar').default;
  }
  return cachedVoiceRecorderBar!;
}

let cachedLightboxModal: React.ComponentType<any> | null = null;
function getLightboxModalComponent() {
  if (!cachedLightboxModal) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedLightboxModal = require('./chat/ChatImageLightboxModal').default;
  }
  return cachedLightboxModal!;
}

function getChatMediaUtils() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('./chat/chatMediaUtils') as typeof import('./chat/chatMediaUtils');
}

const EMPTY_SIGNED_URLS: Record<string, string> = Object.freeze({});
const INITIAL_SCREEN_HEIGHT = Dimensions.get('window').height;
const LOAD_EARLIER_PAGE_SIZE = 30;

export interface OwnerChatSheetModalProps {
  visible: boolean;
  onClose: () => void;
  conversation: Conversation | null;
  currentUserId: string;
  onViewListing?: (propertyId: string) => void;
  onMessageSentSuccess?: () => void;
}

const QUICK_REPLIES = [
  {
    id: 'tour',
    label: '📅 Yes, available for tour',
    text: 'Yes, absolutely! The property is available for a private tour. What date and time works best for you?',
  },
  {
    id: 'price',
    label: '💰 Price is negotiable',
    text: 'The price is somewhat flexible for qualified buyers with flexible closing terms.',
  },
  {
    id: 'floorplan',
    label: '📐 Floor plan is available',
    text: 'Yes, full architectural floor plans and specifications are available. Would you like me to share them?',
  },
  {
    id: 'call',
    label: "📞 Let's arrange a call",
    text: "I'd be glad to discuss the details over a brief phone call. What is your preferred contact number?",
  },
];

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

function renderOwnerFormattedText(
  text: string,
  isOutgoing: boolean
): React.ReactNode {
  const segments = parseWhatsAppFormatting(text, { preserveMarkers: false });
  if (segments.length === 0) return text;
  if (
    segments.length === 1 &&
    !segments[0].bold &&
    !segments[0].italic &&
    !segments[0].strikethrough &&
    !segments[0].monospace &&
    !segments[0].codeBlock
  ) {
    return segments[0].text;
  }

  const codeBg = isOutgoing
    ? 'rgba(255, 255, 255, 0.18)'
    : 'rgba(15, 23, 42, 0.07)';

  return segments.map((seg: FormattedTextSegment, idx: number) => {
    const styleObj: Record<string, any> = {};
    if (seg.bold) styleObj.fontWeight = '700';
    if (seg.italic) styleObj.fontStyle = 'italic';
    if (seg.strikethrough) styleObj.textDecorationLine = 'line-through';
    if (seg.monospace || seg.codeBlock) {
      styleObj.fontFamily = MONO_FONT;
      styleObj.backgroundColor = codeBg;
    }
    return Object.keys(styleObj).length > 0 ? (
      <Text key={idx} style={styleObj}>
        {seg.text}
      </Text>
    ) : (
      seg.text
    );
  });
}

function renderOwnerInputChildren(text: string): React.ReactNode {
  if (!text) return null;
  const segments = parseWhatsAppFormatting(text, { preserveMarkers: true });
  return (
    <Text>
      {segments.map((seg: FormattedTextSegment, idx: number) => {
        const styleObj: Record<string, any> = {};
        if (seg.isMarker) styleObj.color = 'rgba(100, 116, 139, 0.55)';
        if (seg.bold) styleObj.fontWeight = '700';
        if (seg.italic) styleObj.fontStyle = 'italic';
        if (seg.strikethrough) styleObj.textDecorationLine = 'line-through';
        if (seg.monospace || seg.codeBlock) {
          styleObj.fontFamily = MONO_FONT;
          if (!seg.isMarker) styleObj.color = '#334155';
        }
        return Object.keys(styleObj).length > 0 ? (
          <Text key={idx} style={styleObj}>
            {seg.text}
          </Text>
        ) : (
          seg.text
        );
      })}
    </Text>
  );
}

interface OwnerMessageRowProps {
  msg: ChatMessage;
  animKey: string;
  shouldAnimate: boolean;
  isOwner: boolean;
  playedAnimKeysRef: React.MutableRefObject<Set<string>>;
  signedUrls: Record<string, string>;
  activeAudioId: string | null;
  onActivateAudio: (id: string | null) => void;
  onOpenLightbox: (images: LightboxImage[], initialIndex: number) => void;
  onRetry: (msg: ChatMessage) => void;
}

function estimateOwnerMessageGlideHeight(msg: ChatMessage): number {
  const attachments = getMessageAttachments(msg);
  const text = (msg.text || '').trim();
  const newlineCount = text ? (text.match(/\n/g)?.length ?? 0) : 0;
  const wrapLines = text ? Math.ceil(text.length / 32) : 0;
  const lines = Math.min(5, Math.max(text ? 1 : 0, wrapLines + newlineCount));
  const textH = lines > 0 ? 28 + lines * 21 : 0;
  const mediaH = attachments.length > 0 ? 116 : 0;
  return Math.min(156, Math.max(48, textH + mediaH + 10));
}

const OwnerAnimatedMessageRowInner: React.FC<{
  animKey: string;
  isOutgoing: boolean;
  playedAnimKeysRef: React.MutableRefObject<Set<string>>;
  children: React.ReactNode;
}> = ({ animKey, isOutgoing, playedAnimKeysRef, children }) => {
  const alreadyPlayedRef = useRef(playedAnimKeysRef.current.has(animKey));
  const alreadyPlayed = alreadyPlayedRef.current;

  const opacity = useRef(new Animated.Value(alreadyPlayed ? 1 : 0)).current;
  const translateX = useRef(
    new Animated.Value(alreadyPlayed ? 0 : isOutgoing ? 18 : -18)
  ).current;
  const translateY = useRef(
    new Animated.Value(alreadyPlayed ? 0 : isOutgoing ? 28 : 20)
  ).current;
  const scale = useRef(
    new Animated.Value(alreadyPlayed ? 1 : isOutgoing ? 0.78 : 0.84)
  ).current;

  useEffect(() => {
    if (alreadyPlayed) return;
    playedAnimKeysRef.current.add(animKey);
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: isOutgoing ? 115 : 130,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(translateX, {
        toValue: 0,
        stiffness: 360,
        damping: 24,
        mass: 0.72,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        stiffness: 360,
        damping: 24,
        mass: 0.72,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        stiffness: 360,
        damping: 24,
        mass: 0.72,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [alreadyPlayed, animKey, isOutgoing, playedAnimKeysRef, opacity, translateX, translateY, scale]);

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    >
      {children}
    </Animated.View>
  );
};

const OwnerAnimatedMessageRow: React.FC<{
  animKey: string;
  shouldAnimate: boolean;
  isOutgoing: boolean;
  playedAnimKeysRef: React.MutableRefObject<Set<string>>;
  children: React.ReactNode;
}> = ({ animKey, shouldAnimate, isOutgoing, playedAnimKeysRef, children }) => {
  if (!shouldAnimate) {
    return <>{children}</>;
  }
  return (
    <OwnerAnimatedMessageRowInner
      animKey={animKey}
      isOutgoing={isOutgoing}
      playedAnimKeysRef={playedAnimKeysRef}
    >
      {children}
    </OwnerAnimatedMessageRowInner>
  );
};

const OwnerMessageRow = React.memo<OwnerMessageRowProps>(function OwnerMessageRow({
  msg,
  animKey,
  shouldAnimate,
  isOwner,
  playedAnimKeysRef,
  signedUrls,
  activeAudioId,
  onActivateAudio,
  onOpenLightbox,
  onRetry,
}) {
  const attachments = getMessageAttachments(msg);
  const hasText = Boolean(msg.text && msg.text.trim().length > 0);
  const timeStr = formatTime12h(msg.created_at);

  if (isOwner) {
    return (
      <OwnerAnimatedMessageRow
        animKey={animKey}
        shouldAnimate={shouldAnimate}
        isOutgoing={true}
        playedAnimKeysRef={playedAnimKeysRef}
      >
        <View style={styles.outgoingRow}>
          <View style={styles.outgoingBubbleContainer}>
            <View style={styles.outgoingBubbleContent}>
              {attachments.length > 0 && (
                <ChatMediaBubble
                  attachments={attachments}
                  signedUrls={signedUrls}
                  isOutgoing={true}
                  caption={hasText ? msg.text : undefined}
                  accentColor={OWNER_COLORS.brandPrimary}
                  activeAudioId={activeAudioId}
                  onActivateAudio={onActivateAudio}
                  onOpenLightbox={onOpenLightbox}
                />
              )}
              {hasText && (
                <Text
                  style={[
                    styles.outgoingText,
                    attachments.length > 0 && { marginTop: 6 },
                  ]}
                >
                  {renderOwnerFormattedText(msg.text, true)}
                </Text>
              )}
              <View style={styles.outgoingFooter}>
                <Text style={styles.outgoingTimestamp}>{timeStr}</Text>
                <MessageStatusTicks
                  status={msg.status}
                  deliveredAt={msg.delivered_at}
                  isRead={msg.is_read}
                  color="rgba(255, 255, 255, 0.9)"
                  onRetry={() => onRetry(msg)}
                />
              </View>
            </View>
          </View>
        </View>
      </OwnerAnimatedMessageRow>
    );
  }

  return (
    <OwnerAnimatedMessageRow
      animKey={animKey}
      shouldAnimate={shouldAnimate}
      isOutgoing={false}
      playedAnimKeysRef={playedAnimKeysRef}
    >
      <View style={styles.incomingRow}>
        <View style={styles.incomingBubble}>
          {attachments.length > 0 && (
            <ChatMediaBubble
              attachments={attachments}
              signedUrls={signedUrls}
              isOutgoing={false}
              caption={hasText ? msg.text : undefined}
              accentColor={OWNER_COLORS.brandPrimary}
              activeAudioId={activeAudioId}
              onActivateAudio={onActivateAudio}
              onOpenLightbox={onOpenLightbox}
            />
          )}
          {hasText && (
            <Text
              style={[
                styles.incomingText,
                attachments.length > 0 && { marginTop: 6 },
              ]}
            >
              {renderOwnerFormattedText(msg.text, false)}
            </Text>
          )}
          <View style={styles.incomingFooter}>
            <Text style={styles.incomingTimestamp}>{timeStr}</Text>
          </View>
        </View>
      </View>
    </OwnerAnimatedMessageRow>
  );
});

export const OwnerChatSheetModal: React.FC<OwnerChatSheetModalProps> = ({
  visible,
  onClose,
  conversation,
  currentUserId,
  onViewListing,
  onMessageSentSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const screenHeight = Math.max(windowHeight, INITIAL_SCREEN_HEIGHT);
  const screenHeightRef = useRef(screenHeight);
  screenHeightRef.current = screenHeight;

  const lastConvRef = useRef<Conversation | null>(conversation);
  if (conversation) {
    lastConvRef.current = conversation;
  }
  const activeConversation = conversation ?? lastConvRef.current;

  const [modalMounted, setModalMounted] = useState(visible);
  const sheetTranslateY = useRef(new Animated.Value(visible ? 0 : screenHeight)).current;
  const backdropOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const closeAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isRealConv = Boolean(
    activeConversation?.id &&
      !activeConversation.id.startsWith('demo-') &&
      !activeConversation.id.startsWith('tour-conv-') &&
      currentUserId !== 'owner-current'
  );
  const storeThreadId = visible && isRealConv ? activeConversation?.id ?? null : null;
  const {
    messages: storeMessages,
    hasMore,
    signedUrls,
    hydrated,
  } = useChatThreadStore(storeThreadId);

  const [demoMessages, setDemoMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loadingCold, setLoadingCold] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [sending, setSending] = useState(false);

  const [stagedAttachments, setStagedAttachments] = useState<StagedChatAttachment[]>([]);
  const [attachmentSheetVisible, setAttachmentSheetVisible] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [processingMedia, setProcessingMedia] = useState(false);
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [phoneTooltipOpen, setPhoneTooltipOpen] = useState(false);
  const [phoneTooltipText, setPhoneTooltipText] = useState('');
  const [lightboxState, setLightboxState] = useState<{
    visible: boolean;
    images: LightboxImage[];
    initialIndex: number;
  }>({ visible: false, images: [], initialIndex: 0 });

  const retryPayloadMapRef = useRef<
    Map<string, { staged?: StagedChatAttachment[]; uploaded?: ChatAttachment[] }>
  >(new Map());
  const liveAnimatedMsgIdsRef = useRef<Set<string>>(new Set());
  const playedAnimKeysRef = useRef<Set<string>>(new Set());
  const seenMessageKeysRef = useRef<Set<string>>(new Set());
  const initializedConvKeyRef = useRef<string>('');
  const prevLastMsgKeyRef = useRef<string | null>(null);
  const pendingGlideDeltaRef = useRef<number>(0);
  const listLayoutHeightRef = useRef<number>(0);
  const listContentHeightRef = useRef<number>(0);
  const isListOverflowingRef = useRef<boolean>(false);
  const scrollOffsetRef = useRef<number>(0);
  const flatListRef = useRef<ComponentRef<typeof FlatList<ChatMessage>>>(null);
  const ownerInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const sendButtonScale = useRef(new Animated.Value(1)).current;
  const sendArrowY = useRef(new Animated.Value(0)).current;
  const listGlideY = useRef(new Animated.Value(0)).current;
  const phoneTooltipAnim = useRef(new Animated.Value(0)).current;
  const phoneTooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phoneTooltipSeqRef = useRef(0);
  const loadingEarlierRef = useRef(false);
  const hasUserScrolledRef = useRef(false);
  const demoFallbackTextRef = useRef(activeConversation?.last_message);
  const demoFallbackAtRef = useRef(activeConversation?.last_message_at);
  demoFallbackTextRef.current = activeConversation?.last_message;
  demoFallbackAtRef.current = activeConversation?.last_message_at;

  const messages = isRealConv ? storeMessages : demoMessages;

  // Smooth native-driver GPU slide & backdrop fade lifecycle
  useEffect(() => {
    if (closeAnimTimerRef.current) {
      clearTimeout(closeAnimTimerRef.current);
      closeAnimTimerRef.current = null;
    }

    if (visible) {
      setModalMounted(true);
      sheetTranslateY.stopAnimation();
      backdropOpacity.stopAnimation();
      sheetTranslateY.setValue(screenHeightRef.current);
      backdropOpacity.setValue(0);

      const rafId = requestAnimationFrame(() => {
        Animated.parallel([
          Animated.spring(sheetTranslateY, {
            toValue: 0,
            stiffness: 380,
            damping: 38,
            mass: 1,
            overshootClamping: true,
            useNativeDriver: true,
          }),
          Animated.timing(backdropOpacity, {
            toValue: 1,
            duration: 220,
            useNativeDriver: true,
          }),
        ]).start();
      });

      return () => {
        cancelAnimationFrame(rafId);
      };
    }

    if (modalMounted) {
      Keyboard.dismiss();
      sheetTranslateY.stopAnimation();
      backdropOpacity.stopAnimation();

      const finishUnmount = () => {
        if (closeAnimTimerRef.current) {
          clearTimeout(closeAnimTimerRef.current);
          closeAnimTimerRef.current = null;
        }
        setModalMounted(false);
      };

      closeAnimTimerRef.current = setTimeout(finishUnmount, 450);

      Animated.parallel([
        Animated.spring(sheetTranslateY, {
          toValue: screenHeightRef.current,
          stiffness: 420,
          damping: 42,
          mass: 1,
          overshootClamping: true,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          finishUnmount();
        }
      });
    }

    return undefined;
  }, [visible, modalMounted, sheetTranslateY, backdropOpacity]);

  useEffect(() => {
    return () => {
      if (closeAnimTimerRef.current) {
        clearTimeout(closeAnimTimerRef.current);
      }
      if (phoneTooltipTimerRef.current) {
        clearTimeout(phoneTooltipTimerRef.current);
      }
      sendButtonScale.stopAnimation();
      sendArrowY.stopAnimation();
      listGlideY.stopAnimation();
    };
  }, [sendButtonScale, sendArrowY, listGlideY]);

  const hidePhoneTooltip = useCallback(() => {
    if (phoneTooltipTimerRef.current) {
      clearTimeout(phoneTooltipTimerRef.current);
      phoneTooltipTimerRef.current = null;
    }
    setPhoneTooltipOpen(false);
    const seq = phoneTooltipSeqRef.current;
    phoneTooltipAnim.stopAnimation();
    Animated.timing(phoneTooltipAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && phoneTooltipSeqRef.current === seq) {
        setPhoneTooltipText('');
      }
    });
  }, [phoneTooltipAnim]);

  const showPhoneTooltip = useCallback(
    (text: string) => {
      if (phoneTooltipTimerRef.current) {
        clearTimeout(phoneTooltipTimerRef.current);
        phoneTooltipTimerRef.current = null;
      }
      phoneTooltipSeqRef.current += 1;
      setPhoneTooltipText(text);
      setPhoneTooltipOpen(true);
      phoneTooltipAnim.stopAnimation();
      phoneTooltipAnim.setValue(0);
      Animated.spring(phoneTooltipAnim, {
        toValue: 1,
        damping: 22,
        stiffness: 380,
        mass: 0.5,
        useNativeDriver: true,
      }).start();
      phoneTooltipTimerRef.current = setTimeout(() => {
        phoneTooltipTimerRef.current = null;
        hidePhoneTooltip();
      }, 2600);
    },
    [phoneTooltipAnim, hidePhoneTooltip]
  );

  const hydrateSignedUrls = useCallback(
    async (msgs: ChatMessage[], targetThreadId: string, existing: Record<string, string>) => {
      const paths = collectChatAttachmentPaths(msgs);
      if (paths.length === 0) return;
      const missing = paths.filter((p) => !existing[p]);
      if (missing.length === 0) return;
      const map = await getSignedChatAttachmentUrls(missing);
      if (Object.keys(map).length > 0) {
        setThreadSignedUrls(targetThreadId, map);
      }
    },
    []
  );

  // Sync open thread state, read receipts, and fallback cold load if not yet in chatStore
  useEffect(() => {
    hasUserScrolledRef.current = false;
    scrollOffsetRef.current = 0;
    liveAnimatedMsgIdsRef.current.clear();
    playedAnimKeysRef.current.clear();
    seenMessageKeysRef.current.clear();
    initializedConvKeyRef.current = '';
    prevLastMsgKeyRef.current = null;
    pendingGlideDeltaRef.current = 0;
    listGlideY.stopAnimation();
    listGlideY.setValue(0);
    sendArrowY.stopAnimation();
    sendArrowY.setValue(0);
    if (phoneTooltipTimerRef.current) {
      clearTimeout(phoneTooltipTimerRef.current);
      phoneTooltipTimerRef.current = null;
    }
    phoneTooltipSeqRef.current += 1;
    phoneTooltipAnim.stopAnimation();
    phoneTooltipAnim.setValue(0);
    setPhoneTooltipOpen(false);
    setPhoneTooltipText('');
    if (!visible || !activeConversation?.id || !currentUserId) {
      setActiveOpenThreadId(null);
      setInputText('');
      ownerInputRef.current?.clear();
      setStagedAttachments([]);
      setIsRecordingVoice(false);
      setActiveAudioId(null);
      setLoadingCold(false);
      setLoadingEarlier(false);
      loadingEarlierRef.current = false;
      return;
    }

    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });

    if (!isRealConv) {
      setDemoMessages([
        {
          id: `demo-welcome-${activeConversation.id}`,
          conversation_id: activeConversation.id,
          sender_id: activeConversation.buyer_id,
          text:
            demoFallbackTextRef.current ||
            'Hi! Interested in learning more about this property.',
          created_at: demoFallbackAtRef.current || new Date().toISOString(),
        },
      ]);
      setLoadingCold(false);
      return;
    }

    const convId = activeConversation.id;
    let isMounted = true;
    setActiveOpenThreadId(convId);
    markThreadReadInStore(currentUserId, convId);

    markMessagesAsDelivered(convId, currentUserId).catch(() => undefined);
    markConversationMessagesAsRead(convId, currentUserId).catch(() => undefined);
    markEnquiryAsRead(convId).catch(() => undefined);

    if (!hydrated) {
      setLoadingCold(true);
      getConversationMessagesPage(convId, { limit: LOAD_EARLIER_PAGE_SIZE })
        .then((page) => {
          if (!isMounted) return;
          setThreadMessages(convId, page.messages, page.hasMore, true);
          setLoadingCold(false);
        })
        .catch(() => {
          if (isMounted) setLoadingCold(false);
        });
    } else {
      setLoadingCold(false);
    }

    return () => {
      isMounted = false;
      setActiveOpenThreadId(null);
    };
  }, [visible, activeConversation?.id, activeConversation?.buyer_id, currentUserId, isRealConv, hydrated]);

  // Lazy fetch signed attachment URLs strictly while open
  useEffect(() => {
    if (!visible || !isRealConv || !activeConversation?.id || storeMessages.length === 0) {
      return;
    }
    hydrateSignedUrls(storeMessages, activeConversation.id, signedUrls).catch(() => undefined);
  }, [visible, isRealConv, activeConversation?.id, storeMessages, signedUrls, hydrateSignedUrls]);

  const invertedMessages = useMemo(() => {
    const totalLen = messages.length;
    const convKey =
      visible && activeConversation?.id
        ? `${activeConversation.id}:${isRealConv ? 'real' : 'demo'}`
        : '';

    if (convKey) {
      if (initializedConvKeyRef.current !== convKey) {
        if (totalLen > 0 || (visible && (hydrated || !isRealConv))) {
          for (let i = 0; i < totalLen; i += 1) {
            const m = messages[i];
            const k = m.client_temp_id || m.id;
            if (k) {
              seenMessageKeysRef.current.add(k);
              if (
                liveAnimatedMsgIdsRef.current.has(k) ||
                (m.id && liveAnimatedMsgIdsRef.current.has(m.id))
              ) {
                pendingGlideDeltaRef.current = Math.min(
                  180,
                  pendingGlideDeltaRef.current + estimateOwnerMessageGlideHeight(m)
                );
              }
            }
          }
          prevLastMsgKeyRef.current =
            totalLen > 0
              ? messages[totalLen - 1].client_temp_id || messages[totalLen - 1].id || null
              : null;
          initializedConvKeyRef.current = convKey;
        }
      } else if (totalLen > 0) {
        if (visible && (hydrated || !isRealConv)) {
          let prevTailIdx = -1;
          if (prevLastMsgKeyRef.current !== null) {
            for (let i = totalLen - 1; i >= 0; i -= 1) {
              const k = messages[i].client_temp_id || messages[i].id;
              if (k === prevLastMsgKeyRef.current) {
                prevTailIdx = i;
                break;
              }
            }
          }
          const startIdx =
            prevLastMsgKeyRef.current === null
              ? 0
              : prevTailIdx !== -1
                ? prevTailIdx + 1
                : totalLen;
          for (let i = startIdx; i < totalLen; i += 1) {
            const m = messages[i];
            const k = m.client_temp_id || m.id;
            if (k && !seenMessageKeysRef.current.has(k)) {
              seenMessageKeysRef.current.add(k);
              liveAnimatedMsgIdsRef.current.add(k);
              if (m.id) liveAnimatedMsgIdsRef.current.add(m.id);
              pendingGlideDeltaRef.current = Math.min(
                180,
                pendingGlideDeltaRef.current + estimateOwnerMessageGlideHeight(m)
              );
            }
          }
        }
        for (let i = 0; i < totalLen; i += 1) {
          const k = messages[i].client_temp_id || messages[i].id;
          if (k) seenMessageKeysRef.current.add(k);
        }
        prevLastMsgKeyRef.current =
          messages[totalLen - 1].client_temp_id || messages[totalLen - 1].id || null;
      }
    }

    if (!messages || totalLen === 0) return [];
    return [...messages].reverse();
  }, [messages, visible, activeConversation?.id, isRealConv, hydrated]);

  const latestMsgKey =
    messages.length > 0
      ? messages[messages.length - 1].client_temp_id || messages[messages.length - 1].id || ''
      : '';

  useLayoutEffect(() => {
    const delta = pendingGlideDeltaRef.current;
    if (delta <= 0) return;
    pendingGlideDeltaRef.current = 0;

    if (isListOverflowingRef.current && scrollOffsetRef.current < 80) {
      const startY = Math.min(110, delta);
      listGlideY.stopAnimation();
      listGlideY.setValue(startY);
      Animated.spring(listGlideY, {
        toValue: 0,
        stiffness: 340,
        damping: 28,
        mass: 0.78,
        overshootClamping: true,
        useNativeDriver: true,
      }).start();
    }
  }, [messages.length, latestMsgKey, listGlideY]);

  const handleLoadEarlier = useCallback(() => {
    if (
      !visible ||
      !isRealConv ||
      !activeConversation?.id ||
      !hasMore ||
      loadingEarlierRef.current ||
      !hasUserScrolledRef.current ||
      storeMessages.length === 0
    ) {
      return;
    }
    const oldestCreatedAt = storeMessages[0]?.created_at;
    if (!oldestCreatedAt) return;

    loadingEarlierRef.current = true;
    setLoadingEarlier(true);

    getConversationMessagesPage(activeConversation.id, {
      limit: LOAD_EARLIER_PAGE_SIZE,
      before: oldestCreatedAt,
    })
      .then((page) => {
        prependThreadMessages(activeConversation.id, page.messages, page.hasMore);
      })
      .catch(() => undefined)
      .finally(() => {
        loadingEarlierRef.current = false;
        setLoadingEarlier(false);
      });
  }, [visible, isRealConv, activeConversation?.id, hasMore, storeMessages]);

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
    customText?: string,
    overrideStaged?: StagedChatAttachment[]
  ) => {
    const activeStaged = overrideStaged || stagedAttachments;
    const hasStaged = activeStaged.length > 0;
    const textToSend = (customText !== undefined ? customText : inputText).trim();
    if (
      (!textToSend && !hasStaged) ||
      !activeConversation?.id ||
      !currentUserId ||
      (hasStaged && sending)
    ) {
      return;
    }

    sendArrowY.stopAnimation();
    Animated.sequence([
      Animated.timing(sendArrowY, {
        toValue: -6,
        duration: 90,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(sendArrowY, {
        toValue: 0,
        stiffness: 520,
        damping: 26,
        mass: 0.45,
        useNativeDriver: true,
      }),
    ]).start();

    if (customText === undefined && !overrideStaged) {
      setInputText('');
      ownerInputRef.current?.clear();
      setStagedAttachments([]);
    }
    if (hasStaged) {
      setSending(true);
    }

    const clientTempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    liveAnimatedMsgIdsRef.current.add(clientTempId);
    const optimisticAttachments = toOptimisticAttachments(activeStaged);

    const optimisticMsg: ChatMessage = {
      id: clientTempId,
      conversation_id: activeConversation.id,
      sender_id: currentUserId,
      text: textToSend,
      message_type: deriveMessageType(optimisticAttachments),
      attachments: optimisticAttachments,
      client_temp_id: clientTempId,
      is_read: false,
      status: 'sending',
      created_at: new Date().toISOString(),
    };

    if (!isRealConv) {
      setDemoMessages((prev) => [...prev, { ...optimisticMsg, status: 'sent' }]);
      const wasScrolledUpDemo = scrollOffsetRef.current > 2;
      if (wasScrolledUpDemo) {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      }
      requestAnimationFrame(() => {
        if (scrollOffsetRef.current > 1) {
          flatListRef.current?.scrollToOffset({ offset: 0, animated: wasScrolledUpDemo });
        }
      });
      if (hasStaged) {
        setSending(false);
      }
      return;
    }

    const convId = activeConversation.id;
    setThreadMessages(convId, (prev) => [...prev, optimisticMsg]);
    const wasScrolledUp = scrollOffsetRef.current > 2;
    if (wasScrolledUp) {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
    requestAnimationFrame(() => {
      if (scrollOffsetRef.current > 1) {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: wasScrolledUp });
      }
    });

    try {
      let uploadedAttachments: ChatAttachment[] = [];
      if (hasStaged) {
        uploadedAttachments = await uploadStagedBatch(convId, activeStaged);
        retryPayloadMapRef.current.set(clientTempId, { uploaded: uploadedAttachments });
      }

      const res = await sendChatMessage(convId, currentUserId, textToSend, {
        attachments: uploadedAttachments,
        clientTempId,
      });

      if (res.success && res.data) {
        retryPayloadMapRef.current.delete(clientTempId);
        const realMsg: ChatMessage = {
          ...res.data,
          client_temp_id: res.data.client_temp_id || clientTempId,
          status: res.data.delivered_at ? 'delivered' : 'sent',
        };
        setThreadMessages(convId, (prev) => {
          if (prev.some((m) => m.id === realMsg.id)) {
            return prev.filter((m) => m.id !== clientTempId);
          }
          return prev.map((m) => (m.id === clientTempId ? realMsg : m));
        });
        const preview = formatMessagePreview(textToSend, uploadedAttachments);
        updateThreadPreviewInStore(convId, preview, realMsg.created_at);
        onMessageSentSuccess?.();
      } else {
        if (!retryPayloadMapRef.current.has(clientTempId) && hasStaged) {
          retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
        }
        setThreadMessages(convId, (prev) =>
          prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' } : m))
        );
      }
    } catch (err) {
      console.error('Error sending message:', err);
      if (hasStaged && !retryPayloadMapRef.current.has(clientTempId)) {
        retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
      }
      setThreadMessages(convId, (prev) =>
        prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' } : m))
      );
    } finally {
      if (hasStaged) {
        setSending(false);
      }
    }
  };

  const handleRetryMessage = useCallback(
    async (failedMsg: ChatMessage) => {
      if (!activeConversation?.id || !currentUserId || !isRealConv) return;
      const convId = activeConversation.id;
      const tempKey = failedMsg.client_temp_id || failedMsg.id;
      const retryData = retryPayloadMapRef.current.get(tempKey);

      setThreadMessages(convId, (prev) =>
        prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'sending' } : m))
      );

      try {
        let uploadedAttachments: ChatAttachment[] = retryData?.uploaded || [];
        if (
          uploadedAttachments.length === 0 &&
          retryData?.staged &&
          retryData.staged.length > 0
        ) {
          uploadedAttachments = await uploadStagedBatch(convId, retryData.staged);
          retryPayloadMapRef.current.set(tempKey, { uploaded: uploadedAttachments });
        }

        const res = await sendChatMessage(convId, currentUserId, failedMsg.text, {
          attachments: uploadedAttachments,
          clientTempId: tempKey,
        });

        if (res.success && res.data) {
          retryPayloadMapRef.current.delete(tempKey);
          const realMsg: ChatMessage = {
            ...res.data,
            status: res.data.delivered_at ? 'delivered' : 'sent',
          };
          setThreadMessages(convId, (prev) => {
            if (prev.some((m) => m.id === realMsg.id)) {
              return prev.filter((m) => m.id !== failedMsg.id);
            }
            return prev.map((m) => (m.id === failedMsg.id ? realMsg : m));
          });
          const preview = formatMessagePreview(failedMsg.text || '', uploadedAttachments);
          updateThreadPreviewInStore(convId, preview, realMsg.created_at);
          onMessageSentSuccess?.();
        } else {
          setThreadMessages(convId, (prev) =>
            prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'failed' } : m))
          );
        }
      } catch (err) {
        console.error('Error retrying message:', err);
        setThreadMessages(convId, (prev) =>
          prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'failed' } : m))
        );
      }
    },
    [activeConversation?.id, currentUserId, isRealConv, onMessageSentSuccess]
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

  const handleShareListingPhoto = async () => {
    const thumb = activeConversation?.properties?.property_media?.[0]?.url;
    if (!thumb) return;
    setProcessingMedia(true);
    try {
      const remaining =
        CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - stagedAttachments.length;
      if (remaining <= 0) {
        Alert.alert(
          'Attachment Limit',
          `You can attach up to ${CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE} items per message.`
        );
        return;
      }
      const item = await getChatMediaUtils().createStagedAttachmentFromRemoteImageUrl(
        thumb,
        activeConversation?.properties?.title || 'listing_photo'
      );
      appendStagedAttachments([item]);
    } catch (err: any) {
      Alert.alert('Photo Error', err?.message || 'Unable to attach listing photo.');
    } finally {
      setProcessingMedia(false);
    }
  };

  const handleSendVoiceNote = (voiceStaged: StagedChatAttachment) => {
    setIsRecordingVoice(false);
    handleSendMessage('', [voiceStaged]);
  };

  const handleSendPressIn = () => {
    Animated.spring(sendButtonScale, {
      toValue: 0.86,
      stiffness: 520,
      damping: 26,
      mass: 0.45,
      useNativeDriver: true,
    }).start();
  };

  const handleSendPressOut = () => {
    Animated.spring(sendButtonScale, {
      toValue: 1,
      stiffness: 520,
      damping: 26,
      mass: 0.45,
      useNativeDriver: true,
    }).start();
  };

  const handleOpenLightbox = useCallback((images: LightboxImage[], initialIndex: number) => {
    setLightboxState({ visible: true, images, initialIndex });
  }, []);

  const renderMessageRow = useCallback(
    ({ item: msg }: ListRenderItemInfo<ChatMessage>) => {
      const attachments = getMessageAttachments(msg);
      const hasAttachments = attachments.length > 0;
      const hasAudio = attachments.some((a) => a.type === 'AUDIO');
      const animKey = msg.client_temp_id || msg.id || 'msg-row';
      const shouldAnimate =
        Boolean(animKey && liveAnimatedMsgIdsRef.current.has(animKey)) ||
        Boolean(msg.id && liveAnimatedMsgIdsRef.current.has(msg.id));
      return (
        <OwnerMessageRow
          msg={msg}
          animKey={animKey}
          shouldAnimate={shouldAnimate}
          isOwner={msg.sender_id === currentUserId}
          playedAnimKeysRef={playedAnimKeysRef}
          signedUrls={hasAttachments ? signedUrls : EMPTY_SIGNED_URLS}
          activeAudioId={hasAudio ? activeAudioId : null}
          onActivateAudio={setActiveAudioId}
          onOpenLightbox={handleOpenLightbox}
          onRetry={handleRetryMessage}
        />
      );
    },
    [currentUserId, signedUrls, activeAudioId, handleOpenLightbox, handleRetryMessage]
  );

  const keyExtractor = useCallback(
    (item: ChatMessage, index: number) => item.client_temp_id || item.id || `msg-${index}`,
    []
  );

  if (!activeConversation || !modalMounted) return null;

  const seeker = activeConversation.buyer;
  const seekerName = seeker?.full_name || 'Home Seeker';
  const seekerInitials = seekerName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const property = activeConversation.properties;
  const propertyTitle = property?.title || 'Luxury Residence';
  const propertyPrice = formatINRPrice(property?.price);
  const propertyAddress = property?.address || 'Prime Location';
  const propertyFeaturedUrl = property?.property_media?.[0]?.url || null;
  const propertyThumbnail =
    propertyFeaturedUrl ||
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=300';

  const AttachmentSheetComponent =
    visible && attachmentSheetVisible ? getAttachmentSheetComponent() : null;
  const VoiceRecorderComponent =
    visible && isRecordingVoice ? getVoiceRecorderBarComponent() : null;
  const LightboxModalComponent =
    visible && lightboxState.visible ? getLightboxModalComponent() : null;

  return (
    <Modal
      visible={modalMounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlayHost}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.modalBackdrop, { opacity: backdropOpacity }]}
        />
        <Animated.View
          style={[
            styles.modalRoot,
            {
              paddingBottom: insets.bottom,
              transform: [{ translateY: sheetTranslateY }],
            },
          ]}
        >
        {/* Top Header */}
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 4 }]}>
          <TouchableOpacity
            style={styles.headerCloseButton}
            onPress={onClose}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-down" size={26} color={OWNER_COLORS.inkPrimary} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <View style={styles.avatarContainer}>
              {seeker?.avatar_url ? (
                <Image
                  source={{ uri: seeker.avatar_url }}
                  fadeDuration={0}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitials}>{seekerInitials}</Text>
                </View>
              )}
              <View style={styles.onlineIndicatorDot} />
            </View>

            <View style={styles.headerTextGroup}>
              <View style={styles.headerNameRow}>
                <Text style={styles.headerName} numberOfLines={1}>
                  {seekerName}
                </Text>
                <Ionicons
                  name="checkmark-circle"
                  size={15}
                  color={OWNER_COLORS.brandPrimary}
                  style={{ marginLeft: 4 }}
                />
              </View>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                Active now • Verified Seeker Lead
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.headerActionButton,
              !seeker?.phone_number && styles.headerActionButtonDisabled,
            ]}
            onPress={() => {
              if (seeker?.phone_number) {
                hidePhoneTooltip();
                Alert.alert('Seeker Contact', `Phone: ${seeker.phone_number}`);
              } else {
                showPhoneTooltip(`${seekerName} hasn't added a phone number yet`);
              }
            }}
            onLongPress={() => {
              if (seeker?.phone_number) {
                showPhoneTooltip(`Call ${seekerName}: ${seeker.phone_number}`);
              } else {
                showPhoneTooltip(`${seekerName} hasn't added a phone number yet`);
              }
            }}
            delayLongPress={320}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={
              seeker?.phone_number ? 'Call seeker' : 'Phone unavailable — no phone number'
            }
          >
            <Ionicons
              name="call-outline"
              size={20}
              color={seeker?.phone_number ? OWNER_COLORS.inkPrimary : OWNER_COLORS.inkSubtle}
            />
          </TouchableOpacity>
        </View>

        {/* Pinned Property Snapshot Card */}
        <View style={styles.propertySnapshotContainer}>
          <View style={styles.propertySnapshotCard}>
            <Image
              source={{ uri: propertyThumbnail }}
              fadeDuration={0}
              style={styles.propertySnapshotThumb}
            />
            <View style={styles.propertySnapshotDetails}>
              <Text style={styles.propertySnapshotTitle} numberOfLines={1}>
                {propertyTitle}
              </Text>
              <Text style={styles.propertySnapshotAddress} numberOfLines={1}>
                {propertyAddress}
              </Text>
              <Text style={styles.propertySnapshotPrice}>{propertyPrice}</Text>
            </View>
            <TouchableOpacity
              style={styles.viewListingButton}
              onPress={() => {
                if (property?.id && onViewListing) {
                  onViewListing(property.id);
                } else if (property?.id) {
                  Alert.alert('Property Listing', `Listing ID: ${property.id}\n${propertyTitle}`);
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.viewListingText}>View</Text>
              <Ionicons name="open-outline" size={13} color={OWNER_COLORS.brandPrimary} style={{ marginLeft: 3 }} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Virtualized Inverted Message Thread List */}
        {loadingCold && messages.length === 0 ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={OWNER_COLORS.brandPrimary} />
            <Text style={styles.loadingText}>Syncing Realtime messages...</Text>
          </View>
        ) : messages.length === 0 ? (
          <ScrollView
            style={styles.messagesScrollView}
            contentContainerStyle={styles.messagesContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.securityBadge}>
              <Ionicons name="lock-closed" size={12} color={OWNER_COLORS.brandPrimary} style={{ marginRight: 5 }} />
              <Text style={styles.securityBadgeText}>
                Live Supabase Realtime synchronized • Direct owner channel
              </Text>
            </View>
            <View style={styles.emptyThreadContainer}>
              <Ionicons name="chatbubbles-outline" size={44} color={OWNER_COLORS.inkSubtle} />
              <Text style={styles.emptyThreadTitle}>No messages yet</Text>
              <Text style={styles.emptyThreadSubtitle}>
                Reply to {seekerName} to begin scheduling private tours or answering questions.
              </Text>
            </View>
          </ScrollView>
        ) : (
          <Animated.View
            style={[
              styles.messagesScrollView,
              { transform: [{ translateY: listGlideY }] },
            ]}
          >
            <FlatList
              ref={flatListRef}
              data={invertedMessages}
              keyExtractor={keyExtractor}
              renderItem={renderMessageRow}
              inverted={true}
              style={styles.messagesScrollView}
              contentContainerStyle={styles.messagesContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              windowSize={21}
              initialNumToRender={20}
              maxToRenderPerBatch={14}
              updateCellsBatchingPeriod={16}
              removeClippedSubviews={false}
              onLayout={(e) => {
                listLayoutHeightRef.current = e.nativeEvent.layout.height;
                isListOverflowingRef.current =
                  listContentHeightRef.current > listLayoutHeightRef.current - 16;
              }}
              onContentSizeChange={(_w, h) => {
                listContentHeightRef.current = h;
                isListOverflowingRef.current = h > listLayoutHeightRef.current - 16;
              }}
              onScroll={(e) => {
                scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
              }}
              scrollEventThrottle={16}
              onScrollBeginDrag={() => {
                hasUserScrolledRef.current = true;
                if (phoneTooltipTimerRef.current) {
                  hidePhoneTooltip();
                }
              }}
              onEndReached={handleLoadEarlier}
              onEndReachedThreshold={0.25}
              ListFooterComponent={
                <View>
                  {loadingEarlier ? (
                    <View style={styles.earlierLoader}>
                      <ActivityIndicator size="small" color={OWNER_COLORS.brandPrimary} />
                    </View>
                  ) : null}
                  <View style={styles.securityBadge}>
                    <Ionicons
                      name="lock-closed"
                      size={12}
                      color={OWNER_COLORS.brandPrimary}
                      style={{ marginRight: 5 }}
                    />
                    <Text style={styles.securityBadgeText}>
                      Live Supabase Realtime synchronized • Direct owner channel
                    </Text>
                  </View>
                </View>
              }
            />
          </Animated.View>
        )}

        {/* Bottom Input Area */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
        >
          <View style={styles.quickRepliesContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickRepliesContent}
            >
              {QUICK_REPLIES.map((pill) => (
                <TouchableOpacity
                  key={pill.id}
                  style={styles.quickReplyPill}
                  onPress={() => handleSendMessage(pill.text)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.quickReplyText}>{pill.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <StagedAttachmentsTray
            items={stagedAttachments}
            onRemove={(localId) =>
              setStagedAttachments((prev) => prev.filter((item) => item.localId !== localId))
            }
            accentColor={OWNER_COLORS.brandPrimary}
          />

          {VoiceRecorderComponent ? (
            <VoiceRecorderComponent
              onCancel={() => setIsRecordingVoice(false)}
              onSendVoiceNote={handleSendVoiceNote}
              accentColor={OWNER_COLORS.brandPrimary}
            />
          ) : (
            <View style={styles.inputBar}>
              <TouchableOpacity
                style={styles.attachmentButton}
                onPress={() => setAttachmentSheetVisible(true)}
                disabled={processingMedia || sending}
                activeOpacity={0.7}
              >
                {processingMedia ? (
                  <ActivityIndicator size="small" color={OWNER_COLORS.brandPrimary} />
                ) : (
                  <Ionicons name="add" size={24} color={OWNER_COLORS.inkMuted} />
                )}
              </TouchableOpacity>

              <TextInput
                ref={ownerInputRef}
                style={styles.textInput}
                placeholder={`Message ${seekerName}...`}
                placeholderTextColor={OWNER_COLORS.inkSubtle}
                onChangeText={setInputText}
                multiline
                maxLength={1000}
              >
                {inputText.length > 0 ? renderOwnerInputChildren(inputText) : null}
              </TextInput>

              {!inputText.trim() && stagedAttachments.length === 0 ? (
                <TouchableOpacity
                  style={styles.micButton}
                  onPress={() => setIsRecordingVoice(true)}
                  disabled={sending || processingMedia}
                  activeOpacity={0.8}
                >
                  <Ionicons name="mic-outline" size={21} color={OWNER_COLORS.brandPrimary} />
                </TouchableOpacity>
              ) : (
                <Animated.View style={{ transform: [{ scale: sendButtonScale }] }}>
                  <Pressable
                    style={[
                      styles.sendButton,
                      sending && stagedAttachments.length > 0 && styles.sendButtonDisabled,
                    ]}
                    onPress={() => handleSendMessage()}
                    onPressIn={handleSendPressIn}
                    onPressOut={handleSendPressOut}
                    disabled={sending && stagedAttachments.length > 0}
                    accessibilityRole="button"
                    accessibilityLabel="Send message"
                  >
                    {sending && stagedAttachments.length > 0 ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Animated.View style={{ transform: [{ translateY: sendArrowY }] }}>
                        <Ionicons name="arrow-up" size={20} color="#ffffff" />
                      </Animated.View>
                    )}
                  </Pressable>
                </Animated.View>
              )}
            </View>
          )}
        </KeyboardAvoidingView>

        {AttachmentSheetComponent && (
          <AttachmentSheetComponent
            visible={attachmentSheetVisible}
            onClose={() => setAttachmentSheetVisible(false)}
            onPickCamera={handlePickCamera}
            onPickLibrary={handlePickLibrary}
            onPickDocument={handlePickDocument}
            onSharePropertyPhoto={handleShareListingPhoto}
            propertyPhotoUrl={propertyFeaturedUrl}
            accentColor={OWNER_COLORS.brandPrimary}
          />
        )}

        {LightboxModalComponent && (
          <LightboxModalComponent
            visible={lightboxState.visible}
            images={lightboxState.images}
            initialIndex={lightboxState.initialIndex}
            onClose={() => setLightboxState((prev) => ({ ...prev, visible: false }))}
          />
        )}

        <Animated.View
          pointerEvents={phoneTooltipOpen ? 'auto' : 'none'}
          accessibilityElementsHidden={!phoneTooltipOpen}
          importantForAccessibility={phoneTooltipOpen ? 'auto' : 'no-hide-descendants'}
          style={[
            styles.phoneTooltipAnchor,
            {
              top: Math.max(insets.top, 12) + 56,
              opacity: phoneTooltipAnim,
              transform: [
                {
                  translateY: phoneTooltipAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-6, 0],
                  }),
                },
                {
                  scale: phoneTooltipAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.94, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.phoneTooltipCaret} />
          <Pressable
            onPress={hidePhoneTooltip}
            accessibilityRole="alert"
            style={styles.phoneTooltipPill}
          >
            <Ionicons
              name="information-circle-outline"
              size={15}
              color="#f8fafc"
              style={{ marginRight: 6 }}
            />
            <Text style={styles.phoneTooltipText} numberOfLines={2}>
              {phoneTooltipText}
            </Text>
          </Pressable>
        </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  );
};

export default OwnerChatSheetModal;

const styles = StyleSheet.create({
  modalOverlayHost: {
    flex: 1,
  },
  modalBackdrop: {
    backgroundColor: 'rgba(28, 25, 23, 0.36)',
  },
  modalRoot: {
    flex: 1,
    backgroundColor: OWNER_COLORS.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 14 : 16,
    paddingBottom: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: OWNER_COLORS.borderHairline,
  },
  headerCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 12,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 10,
  },
  avatarImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: OWNER_COLORS.borderHairline,
  },
  avatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: OWNER_COLORS.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 15,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  onlineIndicatorDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: OWNER_COLORS.executiveAccent,
    borderWidth: 2,
    borderColor: OWNER_COLORS.surface,
  },
  headerTextGroup: {
    flex: 1,
  },
  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
    marginTop: 1,
  },
  headerActionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActionButtonDisabled: {
    opacity: 0.72,
  },
  phoneTooltipAnchor: {
    position: 'absolute',
    right: 16,
    zIndex: 60,
    elevation: 24,
    maxWidth: 270,
    alignItems: 'flex-end',
  },
  phoneTooltipCaret: {
    width: 0,
    height: 0,
    marginRight: 12,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: OWNER_COLORS.executiveBg,
  },
  phoneTooltipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.executiveBg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 8,
  },
  phoneTooltipText: {
    color: OWNER_COLORS.executiveText,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    flexShrink: 1,
  },
  propertySnapshotContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: OWNER_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: OWNER_COLORS.surfaceSubtle,
  },
  propertySnapshotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.canvas,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
  },
  propertySnapshotThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.borderHairline,
    marginRight: 10,
  },
  propertySnapshotDetails: {
    flex: 1,
    marginRight: 8,
  },
  propertySnapshotTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  propertySnapshotAddress: {
    fontSize: 11,
    color: OWNER_COLORS.inkMuted,
    marginTop: 1,
  },
  propertySnapshotPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
    marginTop: 2,
  },
  viewListingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
  },
  viewListingText: {
    fontSize: 12,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: OWNER_COLORS.inkMuted,
  },
  earlierLoader: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  messagesScrollView: {
    flex: 1,
  },
  messagesContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 12,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
  },
  securityBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: OWNER_COLORS.brandPressed,
  },
  emptyThreadContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyThreadTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
    marginTop: 10,
    marginBottom: 4,
  },
  emptyThreadSubtitle: {
    fontSize: 13,
    color: OWNER_COLORS.inkMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  outgoingRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  outgoingBubbleContainer: {
    maxWidth: '80%',
    borderRadius: 18,
    borderBottomRightRadius: 4,
    backgroundColor: OWNER_COLORS.brandPrimary,
    overflow: 'hidden',
    shadowColor: OWNER_COLORS.brandPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 3,
  },
  outgoingBubbleContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
  },
  outgoingText: {
    fontSize: 15,
    lineHeight: 21,
    color: OWNER_COLORS.brandForeground,
    fontWeight: '400',
  },
  outgoingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  outgoingTimestamp: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.8)',
    marginRight: 4,
  },
  incomingRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 4,
  },
  incomingBubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    backgroundColor: OWNER_COLORS.surface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  incomingText: {
    fontSize: 15,
    lineHeight: 21,
    color: OWNER_COLORS.inkPrimary,
  },
  incomingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: 4,
  },
  incomingTimestamp: {
    fontSize: 10,
    color: OWNER_COLORS.inkSubtle,
  },
  quickRepliesContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: OWNER_COLORS.surfaceSubtle,
  },
  quickRepliesContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  quickReplyPill: {
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
  },
  quickReplyText: {
    fontSize: 12,
    fontWeight: '600',
    color: OWNER_COLORS.inkSecondary,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: OWNER_COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: OWNER_COLORS.borderHairline,
    gap: 8,
  },
  attachmentButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    minHeight: 40,
    maxHeight: 116,
    fontSize: 14,
    color: OWNER_COLORS.inkPrimary,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    backgroundColor: OWNER_COLORS.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: OWNER_COLORS.brandPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  sendButtonDisabled: {
    backgroundColor: OWNER_COLORS.borderHairline,
    shadowOpacity: 0,
    elevation: 0,
  },
});
