import React, {
  useState,
  useEffect,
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
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  Animated,
  Alert,
  type ListRenderItemInfo,
} from 'react-native';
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
  setActiveOpenThreadId,
  setThreadMessages,
  prependThreadMessages,
  setThreadSignedUrls,
  updateThreadPreviewInStore,
  markThreadReadInStore,
} from '@repo/api';
import MessageStatusTicks from './MessageStatusTicks';
import type { StagedChatAttachment } from './chat/chatMediaUtils';
import StagedAttachmentsTray from './chat/StagedAttachmentsTray';
import ChatMediaBubble, { type LightboxImage } from './chat/ChatMediaBubble';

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
const LOAD_EARLIER_PAGE_SIZE = 30;
const MAINTAIN_VISIBLE_POSITION = {
  minIndexForVisible: 0,
  autoscrollToTopThreshold: 12,
} as const;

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

interface OwnerMessageRowProps {
  msg: ChatMessage;
  isOwner: boolean;
  signedUrls: Record<string, string>;
  activeAudioId: string | null;
  onActivateAudio: (id: string | null) => void;
  onOpenLightbox: (images: LightboxImage[], initialIndex: number) => void;
  onRetry: (msg: ChatMessage) => void;
}

const OwnerMessageRow = React.memo<OwnerMessageRowProps>(function OwnerMessageRow({
  msg,
  isOwner,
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
      <View style={styles.outgoingRow}>
        <View style={styles.outgoingBubbleContainer}>
          <View style={styles.outgoingBubbleContent}>
            {attachments.length > 0 && (
              <ChatMediaBubble
                attachments={attachments}
                signedUrls={signedUrls}
                isOutgoing={true}
                caption={hasText ? msg.text : undefined}
                accentColor="#2563eb"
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
                {msg.text}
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
    );
  }

  return (
    <View style={styles.incomingRow}>
      <View style={styles.incomingBubble}>
        {attachments.length > 0 && (
          <ChatMediaBubble
            attachments={attachments}
            signedUrls={signedUrls}
            isOutgoing={false}
            caption={hasText ? msg.text : undefined}
            accentColor="#2563eb"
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
            {msg.text}
          </Text>
        )}
        <View style={styles.incomingFooter}>
          <Text style={styles.incomingTimestamp}>{timeStr}</Text>
        </View>
      </View>
    </View>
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
  const isRealConv = Boolean(
    conversation?.id &&
      !conversation.id.startsWith('demo-') &&
      !conversation.id.startsWith('tour-conv-') &&
      currentUserId !== 'owner-current'
  );
  const storeThreadId = visible && isRealConv ? conversation?.id ?? null : null;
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
  const [lightboxState, setLightboxState] = useState<{
    visible: boolean;
    images: LightboxImage[];
    initialIndex: number;
  }>({ visible: false, images: [], initialIndex: 0 });

  const retryPayloadMapRef = useRef<
    Map<string, { staged?: StagedChatAttachment[]; uploaded?: ChatAttachment[] }>
  >(new Map());
  const flatListRef = useRef<ComponentRef<typeof FlatList<ChatMessage>>>(null);
  const sendButtonScale = useRef(new Animated.Value(1)).current;
  const loadingEarlierRef = useRef(false);

  const messages = isRealConv ? storeMessages : demoMessages;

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
    if (!visible || !conversation?.id || !currentUserId) {
      setActiveOpenThreadId(null);
      setStagedAttachments([]);
      setIsRecordingVoice(false);
      setActiveAudioId(null);
      setLoadingCold(false);
      setLoadingEarlier(false);
      loadingEarlierRef.current = false;
      return;
    }

    if (!isRealConv) {
      setDemoMessages([
        {
          id: `demo-welcome-${conversation.id}`,
          conversation_id: conversation.id,
          sender_id: conversation.buyer_id,
          text:
            conversation.last_message ||
            'Hi! Interested in learning more about this property.',
          created_at: conversation.last_message_at || new Date().toISOString(),
        },
      ]);
      setLoadingCold(false);
      return;
    }

    const convId = conversation.id;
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
  }, [visible, conversation?.id, conversation?.buyer_id, conversation?.last_message, conversation?.last_message_at, currentUserId, isRealConv, hydrated]);

  // Lazy fetch signed attachment URLs strictly while open
  useEffect(() => {
    if (!visible || !isRealConv || !conversation?.id || storeMessages.length === 0) {
      return;
    }
    hydrateSignedUrls(storeMessages, conversation.id, signedUrls).catch(() => undefined);
  }, [visible, isRealConv, conversation?.id, storeMessages, signedUrls, hydrateSignedUrls]);

  const invertedMessages = useMemo(() => {
    if (!messages || messages.length === 0) return [];
    return [...messages].reverse();
  }, [messages]);

  const handleLoadEarlier = useCallback(() => {
    if (
      !visible ||
      !isRealConv ||
      !conversation?.id ||
      !hasMore ||
      loadingEarlierRef.current ||
      storeMessages.length === 0
    ) {
      return;
    }
    const oldestCreatedAt = storeMessages[0]?.created_at;
    if (!oldestCreatedAt) return;

    loadingEarlierRef.current = true;
    setLoadingEarlier(true);

    getConversationMessagesPage(conversation.id, {
      limit: LOAD_EARLIER_PAGE_SIZE,
      before: oldestCreatedAt,
    })
      .then((page) => {
        prependThreadMessages(conversation.id, page.messages, page.hasMore);
      })
      .catch(() => undefined)
      .finally(() => {
        loadingEarlierRef.current = false;
        setLoadingEarlier(false);
      });
  }, [visible, isRealConv, conversation?.id, hasMore, storeMessages]);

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
    const textToSend = (customText !== undefined ? customText : inputText).trim();
    if (
      (!textToSend && activeStaged.length === 0) ||
      !conversation?.id ||
      !currentUserId ||
      sending
    ) {
      return;
    }

    if (customText === undefined && !overrideStaged) {
      setInputText('');
      setStagedAttachments([]);
    }
    setSending(true);

    const clientTempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const optimisticAttachments = toOptimisticAttachments(activeStaged);

    const optimisticMsg: ChatMessage = {
      id: clientTempId,
      conversation_id: conversation.id,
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
      setSending(false);
      return;
    }

    const convId = conversation.id;
    setThreadMessages(convId, (prev) => [...prev, optimisticMsg]);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });

    try {
      let uploadedAttachments: ChatAttachment[] = [];
      if (activeStaged.length > 0) {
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
        if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
          retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
        }
        setThreadMessages(convId, (prev) =>
          prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' } : m))
        );
      }
    } catch (err) {
      console.error('Error sending message:', err);
      if (activeStaged.length > 0 && !retryPayloadMapRef.current.has(clientTempId)) {
        retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
      }
      setThreadMessages(convId, (prev) =>
        prev.map((m) => (m.id === clientTempId ? { ...m, status: 'failed' } : m))
      );
    } finally {
      setSending(false);
    }
  };

  const handleRetryMessage = useCallback(
    async (failedMsg: ChatMessage) => {
      if (!conversation?.id || !currentUserId || !isRealConv) return;
      const convId = conversation.id;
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
    [conversation?.id, currentUserId, isRealConv, onMessageSentSuccess]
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
    const thumb = conversation?.properties?.property_media?.[0]?.url;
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
        conversation?.properties?.title || 'listing_photo'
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
      toValue: 0.88,
      useNativeDriver: true,
    }).start();
  };

  const handleSendPressOut = () => {
    Animated.spring(sendButtonScale, {
      toValue: 1,
      friction: 4,
      tension: 40,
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
      return (
        <OwnerMessageRow
          msg={msg}
          isOwner={msg.sender_id === currentUserId}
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

  if (!conversation) return null;

  const seeker = conversation.buyer;
  const seekerName = seeker?.full_name || 'Home Seeker';
  const seekerInitials = seekerName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const property = conversation.properties;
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
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerCloseButton}
            onPress={onClose}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-down" size={26} color="#0f172a" />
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
                  color="#2563eb"
                  style={{ marginLeft: 4 }}
                />
              </View>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                Active now • Verified Seeker Lead
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.headerActionButton}
            onPress={() => {
              if (seeker?.phone_number) {
                Alert.alert('Seeker Contact', `Phone: ${seeker.phone_number}`);
              } else {
                Alert.alert(
                  'Seeker Lead',
                  `${seekerName} is connected via direct in-app messaging.`
                );
              }
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="call-outline" size={20} color="#0f172a" />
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
              <Ionicons name="open-outline" size={13} color="#2563eb" style={{ marginLeft: 3 }} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Virtualized Inverted Message Thread List */}
        {loadingCold && messages.length === 0 ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#2563eb" />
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
              <Ionicons name="lock-closed" size={12} color="#059669" style={{ marginRight: 5 }} />
              <Text style={styles.securityBadgeText}>
                Live Supabase Realtime synchronized • Direct owner channel
              </Text>
            </View>
            <View style={styles.emptyThreadContainer}>
              <Ionicons name="chatbubbles-outline" size={44} color="#94a3b8" />
              <Text style={styles.emptyThreadTitle}>No messages yet</Text>
              <Text style={styles.emptyThreadSubtitle}>
                Reply to {seekerName} to begin scheduling private tours or answering questions.
              </Text>
            </View>
          </ScrollView>
        ) : (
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
            maintainVisibleContentPosition={MAINTAIN_VISIBLE_POSITION}
            windowSize={21}
            initialNumToRender={20}
            maxToRenderPerBatch={14}
            updateCellsBatchingPeriod={16}
            removeClippedSubviews={false}
            onEndReached={handleLoadEarlier}
            onEndReachedThreshold={0.25}
            ListFooterComponent={
              <View>
                {loadingEarlier ? (
                  <View style={styles.earlierLoader}>
                    <ActivityIndicator size="small" color="#2563eb" />
                  </View>
                ) : null}
                <View style={styles.securityBadge}>
                  <Ionicons
                    name="lock-closed"
                    size={12}
                    color="#059669"
                    style={{ marginRight: 5 }}
                  />
                  <Text style={styles.securityBadgeText}>
                    Live Supabase Realtime synchronized • Direct owner channel
                  </Text>
                </View>
              </View>
            }
          />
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
            accentColor="#2563eb"
          />

          {VoiceRecorderComponent ? (
            <VoiceRecorderComponent
              onCancel={() => setIsRecordingVoice(false)}
              onSendVoiceNote={handleSendVoiceNote}
              accentColor="#2563eb"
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
                  <ActivityIndicator size="small" color="#2563eb" />
                ) : (
                  <Ionicons name="add" size={24} color="#64748b" />
                )}
              </TouchableOpacity>

              <TextInput
                style={styles.textInput}
                placeholder={`Message ${seekerName}...`}
                placeholderTextColor="#94a3b8"
                value={inputText}
                onChangeText={setInputText}
                multiline
                maxLength={1000}
              />

              {!inputText.trim() && stagedAttachments.length === 0 ? (
                <TouchableOpacity
                  style={styles.micButton}
                  onPress={() => setIsRecordingVoice(true)}
                  disabled={sending || processingMedia}
                  activeOpacity={0.8}
                >
                  <Ionicons name="mic-outline" size={21} color="#2563eb" />
                </TouchableOpacity>
              ) : (
                <Animated.View style={{ transform: [{ scale: sendButtonScale }] }}>
                  <TouchableOpacity
                    style={[styles.sendButton, sending && styles.sendButtonDisabled]}
                    onPress={() => handleSendMessage()}
                    onPressIn={handleSendPressIn}
                    onPressOut={handleSendPressOut}
                    disabled={sending}
                    activeOpacity={0.9}
                  >
                    {sending ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Ionicons name="arrow-up" size={20} color="#ffffff" />
                    )}
                  </TouchableOpacity>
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
            accentColor="#2563eb"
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
      </View>
    </Modal>
  );
};

export default OwnerChatSheetModal;

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: '#f8fafc',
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
    borderBottomColor: '#e2e8f0',
  },
  headerCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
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
    backgroundColor: '#e2e8f0',
  },
  avatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  onlineIndicatorDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#10b981',
    borderWidth: 2,
    borderColor: '#ffffff',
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
    color: '#0f172a',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  headerActionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  propertySnapshotContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  propertySnapshotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  propertySnapshotThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#cbd5e1',
    marginRight: 10,
  },
  propertySnapshotDetails: {
    flex: 1,
    marginRight: 8,
  },
  propertySnapshotTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  propertySnapshotAddress: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  propertySnapshotPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
    marginTop: 2,
  },
  viewListingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  viewListingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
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
    color: '#64748b',
  },
  earlierLoader: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  messagesScrollView: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 12,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  securityBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#047857',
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
    color: '#0f172a',
    marginTop: 10,
    marginBottom: 4,
  },
  emptyThreadSubtitle: {
    fontSize: 13,
    color: '#64748b',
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
    backgroundColor: '#2563eb',
    overflow: 'hidden',
    shadowColor: '#2563eb',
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
    color: '#ffffff',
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
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  incomingText: {
    fontSize: 15,
    lineHeight: 21,
    color: '#0f172a',
  },
  incomingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: 4,
  },
  incomingTimestamp: {
    fontSize: 10,
    color: '#94a3b8',
  },
  quickRepliesContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#f1f5f9',
  },
  quickRepliesContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  quickReplyPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  quickReplyText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 8,
  },
  attachmentButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    minHeight: 40,
    maxHeight: 100,
    fontSize: 14,
    color: '#0f172a',
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  sendButtonDisabled: {
    backgroundColor: '#cbd5e1',
    shadowOpacity: 0,
    elevation: 0,
  },
});
