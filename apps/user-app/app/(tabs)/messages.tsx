import React, { useState, useEffect, useCallback, useRef, type ComponentRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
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
  Conversation,
  ChatMessage,
  ChatAttachment,
} from '@repo/api';
import { MessageStatusTicks } from '../../components/MessageStatusTicks';
import { useNotification } from '../../context/NotificationContext';
import {
  StagedChatAttachment,
  pickChatImages,
  pickChatDocuments,
} from '../../components/chat/chatMediaUtils';
import ChatAttachmentSheet from '../../components/chat/ChatAttachmentSheet';
import StagedAttachmentsTray from '../../components/chat/StagedAttachmentsTray';
import VoiceNoteRecorderBar from '../../components/chat/VoiceNoteRecorderBar';
import ChatMediaBubble, { type LightboxImage } from '../../components/chat/ChatMediaBubble';
import ChatImageLightboxModal from '../../components/chat/ChatImageLightboxModal';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';

type FilterType = 'ALL' | 'UNREAD';

const MessagesScreenContent = React.memo(function MessagesScreenContent() {
  const router = useRouter();
  const { user } = useAuth();
  const { refreshCounts } = useNotification();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [threads, setThreads] = useState<Conversation[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [selectedThread, setSelectedThread] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const hydrateSignedUrls = useCallback(async (msgs: ChatMessage[]) => {
    const paths = collectChatAttachmentPaths(msgs);
    if (paths.length === 0) return;
    const map = await getSignedChatAttachmentUrls(paths);
    if (Object.keys(map).length > 0) {
      setSignedUrls((prev) => ({ ...prev, ...map }));
    }
  }, []);

  // Load user conversations & unread counts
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
      console.error('Error loading conversations:', err);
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

  // Load messages and subscribe when thread is opened
  useEffect(() => {
    if (!selectedThread?.id || !user?.id) {
      setMessages([]);
      return;
    }

    let isMounted = true;
    setLoadingMessages(true);

    // On selecting thread, immediately mark conversation messages as delivered and read
    markMessagesAsDelivered(selectedThread.id, user.id).catch(console.error);
    markConversationMessagesAsRead(selectedThread.id, user.id)
      .then(() => {
        if (isMounted) {
          setUnreadCounts((prev) => ({ ...prev, [selectedThread.id]: 0 }));
          refreshCounts();
        }
      })
      .catch((err) => console.error('Error marking read on thread select:', err));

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
          setTimeout(() => {
            scrollViewRef.current?.scrollToEnd({ animated: true });
          }, 100);
        }
      })
      .catch((err) => {
        console.error('Error loading messages:', err);
        if (isMounted) setLoadingMessages(false);
      });

    // Realtime subscription with onMessage AND onMessageUpdate
    const unsubscribe = subscribeToConversationMessages(
      selectedThread.id,
      // onMessage: appends new incoming message
      (newMsg) => {
        if (isMounted) {
          if (getMessageAttachments(newMsg).length > 0) {
            hydrateSignedUrls([newMsg]).catch(console.error);
          }

          // If counterpart sent this while viewing thread, mark as delivered and read immediately
          if (newMsg.sender_id !== user.id) {
            markMessagesAsDelivered(selectedThread.id, user.id).catch(console.error);
            markConversationMessagesAsRead(selectedThread.id, user.id)
              .then(() => {
                setUnreadCounts((prev) => ({ ...prev, [selectedThread.id]: 0 }));
                refreshCounts();
              })
              .catch((err) => console.error('Error marking incoming message read:', err));
          }

          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;

            // Match pending optimistic message
            const optIdx = prev.findIndex(
              (m) =>
                (Boolean(m.client_temp_id && newMsg.client_temp_id && m.client_temp_id === newMsg.client_temp_id)) ||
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

          setTimeout(() => {
            scrollViewRef.current?.scrollToEnd({ animated: true });
          }, 50);
        }
      },
      // onMessageUpdate: updates message when delivered_at arrives, turning single tick to double gray tick in real time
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
                      : (updatedMsg.status || m.status || 'sent'),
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
  }, [selectedThread?.id, user?.id, refreshCounts, hydrateSignedUrls]);

  const onRefresh = () => {
    setRefreshing(true);
    loadConversations();
  };

  const handleOpenThread = async (thread: Conversation) => {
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
        console.error('Error marking conversation messages as read on open:', err);
      }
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

  const handleSendMessage = async (overrideStaged?: StagedChatAttachment[]) => {
    const activeStaged = overrideStaged || stagedAttachments;
    const text = overrideStaged ? '' : replyText.trim();
    if ((!text && activeStaged.length === 0) || !selectedThread?.id || !user?.id || sending) return;

    setSending(true);
    if (!overrideStaged) {
      setReplyText('');
      setStagedAttachments([]);
    }

    const clientTempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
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
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 50);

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
      console.error('Error sending message:', err);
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

  // Resend handler: retries sending the failed message (text or rich media)
  const resendMessage = async (failedMsg: ChatMessage) => {
    if (!selectedThread?.id || !user?.id) return;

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
      console.error('Error resending message:', err);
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

  const unreadThreadsTotal = threads.filter((t) => (unreadCounts[t.id] || 0) > 0).length;

  const filteredThreads = threads.filter((thread) => {
    const unreadCount = unreadCounts[thread.id] || 0;
    if (activeFilter === 'UNREAD' && unreadCount === 0) {
      return false;
    }

    const isBuyer = thread.buyer_id === user?.id;
    const otherName = isBuyer
      ? thread.owner?.full_name || 'Property Owner'
      : thread.buyer?.full_name || 'Buyer';
    const propTitle = thread.properties?.title || '';
    const lastMsg = thread.last_message || '';

    const matchesSearch =
      otherName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      propTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lastMsg.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesSearch;
  });

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyState}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="chatbubbles-outline" size={40} color="#e11d48" />
          </View>
          <Text style={styles.emptyTitle}>Sign In to View Messages</Text>
          <Text style={styles.emptySubtitle}>
            Log in to chat directly with property owners and brokers in real time.
          </Text>
          <TouchableOpacity
            style={styles.signInButton}
            onPress={() => router.push('/login')}
          >
            <Text style={styles.signInButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isSelectedBuyer = selectedThread?.buyer_id === user.id;
  const selectedOther = isSelectedBuyer ? selectedThread?.owner : selectedThread?.buyer;
  const selectedOtherName = selectedOther?.full_name || (isSelectedBuyer ? 'Property Owner / Agent' : 'Prospective Buyer');
  const selectedOtherAvatar =
    selectedOther?.avatar_url ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150';

  const renderThreadItem = ({ item }: { item: Conversation }) => {
    const isBuyer = item.buyer_id === user.id;
    const other = isBuyer ? item.owner : item.buyer;
    const name = other?.full_name || (isBuyer ? 'Property Owner' : 'Inquirer');
    const avatar =
      other?.avatar_url ||
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150';
    const propThumb = item.properties?.property_media?.[0]?.url;

    const unreadCount = unreadCounts[item.id] || 0;

    const formattedTime = item.last_message_at
      ? new Date(item.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';

    return (
      <TouchableOpacity
        style={[styles.threadItem, unreadCount > 0 && styles.threadItemUnread]}
        onPress={() => handleOpenThread(item)}
        activeOpacity={0.7}
      >
        <View style={styles.avatarContainer}>
          <Image source={{ uri: propThumb || avatar }} style={styles.avatar} />
          {unreadCount > 0 ? (
            <View style={styles.unreadDot} />
          ) : (
            <View style={styles.onlineDot} />
          )}
        </View>

        <View style={styles.threadContent}>
          <View style={styles.threadHeader}>
            <Text style={[styles.agentName, unreadCount > 0 && styles.agentNameUnread]} numberOfLines={1}>
              {name}
            </Text>
            <Text style={[styles.timeText, unreadCount > 0 && styles.timeTextUnread]}>
              {formattedTime}
            </Text>
          </View>

          <View style={styles.propertyTag}>
            <Ionicons name="business-outline" size={11} color="#e11d48" style={{ marginRight: 3 }} />
            <Text style={styles.propertyTagText} numberOfLines={1}>
              {item.properties?.title || 'Property Inquiry'}
            </Text>
          </View>

          <View style={styles.previewRow}>
            <Text style={[styles.previewText, unreadCount > 0 && styles.previewTextUnread]} numberOfLines={1}>
              {item.last_message || 'Conversation started'}
            </Text>
            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Search Header */}
      <View style={styles.header}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color="#94a3b8" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search conversations..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, activeFilter === 'ALL' && styles.filterChipActive]}
          onPress={() => setActiveFilter('ALL')}
        >
          <Text style={[styles.filterChipText, activeFilter === 'ALL' && styles.filterChipTextActive]}>
            All Messages ({threads.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterChip, activeFilter === 'UNREAD' && styles.filterChipActive]}
          onPress={() => setActiveFilter('UNREAD')}
        >
          <Text style={[styles.filterChipText, activeFilter === 'UNREAD' && styles.filterChipTextActive]}>
            Unread ({unreadThreadsTotal})
          </Text>
        </TouchableOpacity>
      </View>

      {loadingThreads ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#e11d48" />
        </View>
      ) : (
        <FlatList
          data={filteredThreads}
          keyExtractor={(item) => item.id}
          renderItem={renderThreadItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#e11d48']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="chatbubbles-outline" size={40} color="#94a3b8" />
              </View>
              <Text style={styles.emptyTitle}>
                {activeFilter === 'UNREAD' ? 'No Unread Messages' : 'No Conversations Yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeFilter === 'UNREAD'
                  ? "You have caught up with all messages! When owners reply, they'll appear here."
                  : searchQuery
                  ? `No conversations matched "${searchQuery}".`
                  : "You don't have any active chats yet. Inquire on a property listing to chat with verified sellers in real-time!"}
              </Text>
            </View>
          }
        />
      )}

      {/* Conversation Thread Modal */}
      <Modal
        visible={chatModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setChatModalVisible(false)}
      >
        {selectedThread && (
          <SafeAreaView style={styles.modalContainer}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setChatModalVisible(false)}
              >
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>

              <View style={styles.modalHeaderCenter}>
                <Text style={styles.modalHeaderName}>{selectedOtherName}</Text>
                <Text style={styles.modalHeaderRole}>
                  {isSelectedBuyer ? 'Listing Owner / Agent' : 'Home Seeker'}
                </Text>
              </View>

              {selectedThread.property_id ? (
                <TouchableOpacity
                  style={styles.modalPropLink}
                  onPress={() => {
                    setChatModalVisible(false);
                    router.push(`/property/${selectedThread.property_id}`);
                  }}
                >
                  <Ionicons name="business-outline" size={20} color="#e11d48" />
                </TouchableOpacity>
              ) : (
                <View style={{ width: 32 }} />
              )}
            </View>

            {/* Property Banner in Chat */}
            {selectedThread.properties && (
              <TouchableOpacity
                style={styles.chatPropertyBanner}
                onPress={() => {
                  setChatModalVisible(false);
                  router.push(`/property/${selectedThread.property_id}`);
                }}
              >
                <Image
                  source={{
                    uri:
                      selectedThread.properties.property_media?.[0]?.url ||
                      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=150',
                  }}
                  style={styles.chatPropThumb}
                />
                <View style={styles.chatPropInfo}>
                  <Text style={styles.chatPropTitle} numberOfLines={1}>
                    {selectedThread.properties.title}
                  </Text>
                  <Text style={styles.chatPropSub}>Tap to view listing details</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
              </TouchableOpacity>
            )}

            {/* Messages ScrollView */}
            {loadingMessages ? (
              <View style={styles.center}>
                <ActivityIndicator size="small" color="#e11d48" />
              </View>
            ) : (
              <ScrollView
                ref={scrollViewRef}
                style={styles.chatMessagesContainer}
                contentContainerStyle={styles.chatMessagesContent}
              >
                <View style={styles.encryptionNotice}>
                  <Ionicons name="shield-checkmark-outline" size={12} color="#10b981" style={{ marginRight: 4 }} />
                  <Text style={styles.encryptionText}>End-to-end verified real-time inquiry</Text>
                </View>

                {messages.length === 0 ? (
                  <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                    <Text style={{ fontSize: 13, color: '#94a3b8' }}>
                      No messages yet. Send a message to start chatting!
                    </Text>
                  </View>
                ) : (
                  messages.map((msg, idx) => {
                    const isUser = msg.sender_id === user.id;
                    const attachments = getMessageAttachments(msg);
                    const hasText = Boolean(msg.text && msg.text.trim().length > 0);
                    const formattedTime = msg.created_at
                      ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : '';

                    return (
                      <View
                        key={`${msg.id || 'msg'}-${idx}`}
                        style={[
                          styles.messageBubbleWrapper,
                          isUser ? styles.userBubbleWrapper : styles.agentBubbleWrapper,
                        ]}
                      >
                        {!isUser && (
                          <Image source={{ uri: selectedOtherAvatar }} style={styles.smallAvatar} />
                        )}
                        <View
                          style={[
                            styles.messageBubble,
                            isUser ? styles.userBubble : styles.agentBubble,
                          ]}
                        >
                          {attachments.length > 0 && (
                            <ChatMediaBubble
                              attachments={attachments}
                              signedUrls={signedUrls}
                              isOutgoing={isUser}
                              caption={hasText ? msg.text : undefined}
                              accentColor="#e11d48"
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
                            <Text style={[styles.messageTimestamp, isUser ? styles.userTimestamp : styles.agentTimestamp]}>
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
                    );
                  })
                )}
              </ScrollView>
            )}

            {/* Input Bar */}
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
            >
              <StagedAttachmentsTray
                items={stagedAttachments}
                onRemove={(localId) =>
                  setStagedAttachments((prev) => prev.filter((item) => item.localId !== localId))
                }
                accentColor="#e11d48"
              />

              {isRecordingVoice ? (
                <VoiceNoteRecorderBar
                  onCancel={() => setIsRecordingVoice(false)}
                  onSendVoiceNote={handleSendVoiceNote}
                  accentColor="#e11d48"
                />
              ) : (
                <View style={styles.inputBar}>
                  <TouchableOpacity
                    style={styles.attachButton}
                    onPress={() => setAttachmentSheetVisible(true)}
                    disabled={processingMedia || sending}
                    activeOpacity={0.7}
                  >
                    {processingMedia ? (
                      <ActivityIndicator size="small" color="#e11d48" />
                    ) : (
                      <Ionicons name="add" size={24} color="#64748b" />
                    )}
                  </TouchableOpacity>

                  <TextInput
                    style={styles.chatInput}
                    placeholder="Type a message..."
                    placeholderTextColor="#94a3b8"
                    value={replyText}
                    onChangeText={setReplyText}
                    multiline
                  />

                  {!replyText.trim() && stagedAttachments.length === 0 ? (
                    <TouchableOpacity
                      style={styles.micButton}
                      onPress={() => setIsRecordingVoice(true)}
                      disabled={sending || processingMedia}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="mic-outline" size={20} color="#e11d48" />
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={[styles.sendButton, sending && styles.sendButtonDisabled]}
                      onPress={() => handleSendMessage()}
                      disabled={sending}
                    >
                      {sending ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Ionicons name="send" size={18} color="#ffffff" />
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </KeyboardAvoidingView>

            <ChatAttachmentSheet
              visible={attachmentSheetVisible}
              onClose={() => setAttachmentSheetVisible(false)}
              onPickCamera={handlePickCamera}
              onPickLibrary={handlePickLibrary}
              onPickDocument={handlePickDocument}
              accentColor="#e11d48"
            />

            <ChatImageLightboxModal
              visible={lightboxState.visible}
              images={lightboxState.images}
              initialIndex={lightboxState.initialIndex}
              onClose={() => setLightboxState((prev) => ({ ...prev, visible: false }))}
            />
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
});

const MessagesScreen = React.memo(function MessagesScreen() {
  return <LazyTabScreen component={MessagesScreenContent} respectTopInset={false} />;
}, () => true);

export default MessagesScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipActive: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  filterChipTextActive: {
    color: '#e11d48',
  },
  listContent: {
    paddingBottom: 30,
  },
  threadItem: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    backgroundColor: '#ffffff',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#e2e8f0',
  },
  onlineDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#10b981',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  threadContent: {
    flex: 1,
    justifyContent: 'center',
  },
  threadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  agentName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
    flex: 1,
    marginRight: 8,
  },
  timeText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
  },
  propertyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  propertyTagText: {
    fontSize: 12,
    color: '#e11d48',
    fontWeight: '600',
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewText: {
    fontSize: 13,
    color: '#64748b',
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#fff1f2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  signInButton: {
    backgroundColor: '#e11d48',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#e11d48',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  signInButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalHeaderCenter: {
    alignItems: 'center',
  },
  modalHeaderName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  modalHeaderRole: {
    fontSize: 12,
    color: '#64748b',
  },
  modalPropLink: {
    padding: 6,
    backgroundColor: '#fff1f2',
    borderRadius: 8,
  },
  chatPropertyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  chatPropThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
  },
  chatPropInfo: {
    flex: 1,
    marginLeft: 10,
  },
  chatPropTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  chatPropSub: {
    fontSize: 11,
    color: '#e11d48',
    fontWeight: '500',
  },
  chatMessagesContainer: {
    flex: 1,
  },
  chatMessagesContent: {
    padding: 16,
    gap: 12,
  },
  encryptionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    marginBottom: 8,
  },
  encryptionText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  messageBubbleWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 4,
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
  },
  messageBubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  userBubble: {
    backgroundColor: '#e11d48',
    borderBottomRightRadius: 4,
  },
  agentBubble: {
    backgroundColor: '#ffffff',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  userMessageText: {
    color: '#ffffff',
  },
  agentMessageText: {
    color: '#0f172a',
  },
  messageTimestamp: {
    fontSize: 10,
  },
  userTimestamp: {
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'right',
  },
  agentTimestamp: {
    color: '#94a3b8',
  },
  messageFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  ticksWrapper: {
    marginLeft: 4,
    alignSelf: 'center',
  },
  threadItemUnread: {
    backgroundColor: '#fffbfa',
  },
  unreadDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#e11d48',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  agentNameUnread: {
    fontWeight: '700',
    color: '#0f172a',
  },
  timeTextUnread: {
    color: '#e11d48',
    fontWeight: '700',
  },
  previewTextUnread: {
    fontWeight: '600',
    color: '#0f172a',
  },
  unreadBadge: {
    backgroundColor: '#e11d48',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginLeft: 8,
  },
  unreadBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 8,
  },
  attachButton: {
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
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 14,
    color: '#0f172a',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e11d48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
});
