import React, {
  startTransition,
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
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useAuth,
  getUserConversations,
  getConversationMessagesPage,
  getMessageAttachments,
  getSignedChatAttachmentUrls,
  collectChatAttachmentPaths,
  formatMessagePreview,
  subscribeToUserConversations,
  markConversationMessagesAsRead,
  getConversationUnreadCounts,
  type Conversation,
  type ChatMessage,
} from '@repo/api';
import { useNotification } from '../../context/NotificationContext';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';
import { MessagesSkeleton } from '../../components/navigation/TabSkeletons';
import {
  FloatingCollapsibleHeader,
  HEADER_EXPANDED_HEIGHT,
} from '../../components/ui/FloatingCollapsibleHeader';
import { TactilePressable } from '../../components/ui/TactilePressable';
import { AuthSheetModal } from '../../components/auth/AuthSheetModal';
import {
  getCachedThreadPreview,
  getChatMessages,
  getChatSignedUrls,
  mergeLatestThreadMessages,
  primeChatMessages,
  primeChatSignedUrls,
  subscribeChatPrefsChange,
  updateCachedThreadPreview,
} from '../../services/chatThreadCache';
import {
  getBlockedUserIds,
  getHiddenThreadIds,
  getPersistedConversations,
  savePersistedConversations,
  unblockUserId,
  unhideThreadId,
} from '../../utils/localPersistence';
import { COLORS, RADII, SHADOWS } from '../../theme/tokens';
import { formatINRCompact } from '../../utils/currency';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
import { formatTime12h, formatDayMonth } from '../../utils/fastDateFormat';
import { perfMark, perfStart } from '../../utils/perfTrace';
import { jumpToTabSync, openChatInstant } from '../../utils/navigation';

type FilterType = 'ALL' | 'UNREAD';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=180&q=80';
const DEFAULT_PROP_THUMB =
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=240&q=80';

const INBOX_SAFETY_TIPS = [
  {
    icon: 'shield-checkmark-outline' as const,
    title: 'Verify Before Paying',
    desc: 'Never send token advances or deposits before visiting the residence and verifying title / RERA records.',
  },
  {
    icon: 'lock-closed-outline' as const,
    title: 'Protect Personal Details',
    desc: 'Avoid sharing Aadhaar, PAN copies, bank details, or OTPs over chat prior to formal agreement signing.',
  },
  {
    icon: 'document-text-outline' as const,
    title: 'Keep Terms In-App',
    desc: 'Keep quotes, floor plans, and scheduled tour confirmations documented inside this thread.',
  },
] as const;

function stripEmojiGlyphs(input: string): string {
  return input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatInboxTime12h(dateStr?: string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);

  if (date >= startOfToday) {
    return formatTime12h(dateStr);
  }
  if (date >= startOfYesterday) return 'Yesterday';
  return formatDayMonth(dateStr);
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

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function unreadMapsEqual(
  a: Record<string, number>,
  b: Record<string, number>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

interface ResidenceCardProps {
  item: Conversation;
  currentUserId: string;
  unreadCount: number;
  onOpenThread: (item: Conversation) => void;
}

const ResidenceCard = React.memo(function ResidenceCard({
  item,
  currentUserId,
  unreadCount,
  onOpenThread,
}: ResidenceCardProps) {
  const isBuyer = item.buyer_id === currentUserId;
  const other = isBuyer ? item.owner : item.buyer;
  const name = other?.full_name || (isBuyer ? 'Property Advisor' : 'Home Seeker');
  const roleLabel = isBuyer ? 'Owner' : 'Buyer';
  const advisorAvatar = other?.avatar_url || DEFAULT_AVATAR;
  const propTitle = item.properties?.title || name;
  const propThumb = item.properties?.property_media?.[0]?.url || DEFAULT_PROP_THUMB;
  const propPriceVal = (item.properties as any)?.price;
  const propPriceText =
    typeof propPriceVal === 'number' && propPriceVal > 0
      ? formatINRCompact(propPriceVal)
      : null;

  const isUnread = unreadCount > 0;
  const formattedTime = formatInboxTime12h(item.last_message_at);
  const mediaMeta = getMediaPreviewMeta(item.last_message);
  const handlePress = useCallback(() => {
    onOpenThread(item);
  }, [onOpenThread, item]);

  return (
    <Pressable
      onPress={handlePress}
      android_ripple={{ color: 'rgba(15, 23, 42, 0.05)' }}
      accessibilityRole="button"
      accessibilityLabel={`Conversation about ${propTitle} with ${name}`}
      style={({ pressed }) => [
        styles.residenceCard,
        isUnread && styles.residenceCardUnread,
        pressed && styles.residenceCardPressed,
      ]}
    >
      <Image
        source={{ uri: propThumb }}
        fadeDuration={0}
        style={styles.residenceThumb}
      />

      <View style={styles.residenceBody}>
        {/* Line 1: Property Title + 12h Time */}
        <View style={styles.residenceTopRow}>
          <Text
            style={[styles.residenceTitle, isUnread && styles.residenceTitleUnread]}
            numberOfLines={1}
          >
            {propTitle}
          </Text>
          <Text style={[styles.timeText, isUnread && styles.timeTextUnread]}>
            {formattedTime}
          </Text>
        </View>

        {/* Line 2: Inline Person Avatar + Person Name + Role Badge + Price Pill */}
        <View style={styles.personMetaRow}>
          <Image
            source={{ uri: advisorAvatar }}
            fadeDuration={0}
            style={styles.inlinePersonAvatar}
          />
          <Text style={styles.personNameText} numberOfLines={1}>
            {name}
          </Text>
          <View style={[styles.roleBadge, isBuyer ? styles.roleBadgeOwner : styles.roleBadgeBuyer]}>
            <Text
              style={[
                styles.roleBadgeText,
                isBuyer ? styles.roleBadgeOwnerText : styles.roleBadgeBuyerText,
              ]}
            >
              {roleLabel}
            </Text>
          </View>
          {propPriceText ? (
            <View style={styles.priceBadge}>
              <Text style={styles.priceBadgeText}>{propPriceText}</Text>
            </View>
          ) : null}
        </View>

        {/* Line 3: Message Preview + Unread Pill */}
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
    </Pressable>
  );
});

const MessagesScreenContent = React.memo(function MessagesScreenContent() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { refreshCounts } = useNotification();

  const initialPersistedThreads = useMemo(
    () => getPersistedConversations(user?.id),
    [user?.id]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [threads, setThreads] = useState<Conversation[]>(() => initialPersistedThreads);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [loadingThreads, setLoadingThreads] = useState<boolean>(
    () => Boolean(user?.id) && initialPersistedThreads.length === 0
  );
  const [refreshing, setRefreshing] = useState(false);

  // Local visibility / block filters persisted via FileSystem
  const [hiddenIds, setHiddenIds] = useState<string[]>(() => getHiddenThreadIds());
  const [blockedIds, setBlockedIds] = useState<string[]>(() => getBlockedUserIds());

  // Inbox Options Modal (`menu` | `manage` | `safety`)
  const [inboxMenuVisible, setInboxMenuVisible] = useState(false);
  const [inboxMenuView, setInboxMenuView] = useState<'menu' | 'manage' | 'safety'>('menu');

  // Auth modal for signed-out concierge showcase
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');

  const inboxScrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const prefetchedIdsRef = useRef<Set<string>>(new Set());
  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unreadClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollY = useSharedValue(0);

  const syncLocalPrefs = useCallback(() => {
    const nextHidden = getHiddenThreadIds();
    const nextBlocked = getBlockedUserIds();
    setHiddenIds((prev) => (arraysEqual(prev, nextHidden) ? prev : nextHidden));
    setBlockedIds((prev) => (arraysEqual(prev, nextBlocked) ? prev : nextBlocked));
  }, []);

  const mergeCachedPreviews = useCallback(() => {
    setThreads((prev) => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next = prev.map((t) => {
        const cached = getCachedThreadPreview(t.id);
        if (!cached) return t;
        const currMsg = (t.last_message || '').trim();
        const currMs = t.last_message_at ? new Date(t.last_message_at).getTime() : 0;
        const nextMs = cached.last_message_at
          ? new Date(cached.last_message_at).getTime()
          : 0;
        const shouldUpdate =
          !currMsg ||
          currMsg === 'Inquiry initiated' ||
          (Number.isFinite(nextMs) && nextMs > currMs) ||
          (Number.isFinite(nextMs) && nextMs === currMs && cached.last_message !== currMsg);
        if (
          shouldUpdate &&
          (cached.last_message !== t.last_message ||
            cached.last_message_at !== t.last_message_at)
        ) {
          changed = true;
          return {
            ...t,
            last_message: cached.last_message,
            last_message_at: cached.last_message_at,
          };
        }
        return t;
      });
      if (!changed) return prev;
      return next.sort((a, b) => {
        const ta = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
        const tb = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
        return tb - ta;
      });
    });
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimation(scrollY);
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
      if (unreadClearTimerRef.current) clearTimeout(unreadClearTimerRef.current);
    };
  }, [scrollY]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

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
      const nextThreads = (convsData || []).map((t) => {
        const cached = getCachedThreadPreview(t.id);
        if (!cached) return t;
        const currMsg = (t.last_message || '').trim();
        const currMs = t.last_message_at ? new Date(t.last_message_at).getTime() : 0;
        const nextMs = cached.last_message_at
          ? new Date(cached.last_message_at).getTime()
          : 0;
        if (
          !currMsg ||
          currMsg === 'Inquiry initiated' ||
          (Number.isFinite(nextMs) && nextMs >= currMs)
        ) {
          return {
            ...t,
            last_message: cached.last_message,
            last_message_at: cached.last_message_at,
          };
        }
        return t;
      });
      nextThreads.sort((a, b) => {
        const ta = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
        const tb = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
        return tb - ta;
      });
      setThreads(nextThreads);
      savePersistedConversations(user.id, nextThreads);
      const nextUnreads = unreadsData || {};
      setUnreadCounts((prev) => (unreadMapsEqual(prev, nextUnreads) ? prev : nextUnreads));
    } catch (err) {
      console.error('[Messages] Error loading conversations:', err);
    } finally {
      setLoadingThreads(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user?.id) {
      const persisted = getPersistedConversations(user.id);
      if (persisted.length > 0) {
        setThreads((prev) => (prev.length > 0 ? prev : persisted));
        setLoadingThreads(false);
      }
    }
    loadConversations();
    const unsubPrefs = subscribeChatPrefsChange(() => {
      syncLocalPrefs();
      mergeCachedPreviews();
      if (user?.id) {
        getConversationUnreadCounts(user.id)
          .then((counts) => {
            const next = counts || {};
            setUnreadCounts((prev) => (unreadMapsEqual(prev, next) ? prev : next));
          })
          .catch(() => undefined);
      }
    });

    if (user?.id) {
      const unsub = subscribeToUserConversations(user.id, () => {
        loadConversations();
      });
      return () => {
        unsub();
        unsubPrefs();
      };
    }
    return () => unsubPrefs();
  }, [loadConversations, syncLocalPrefs, mergeCachedPreviews, user?.id]);

  useFocusEffect(
    useCallback(() => {
      syncLocalPrefs();
      mergeCachedPreviews();
      if (!user?.id) return;
      let active = true;
      const timer = setTimeout(() => {
        getConversationUnreadCounts(user.id)
          .then((counts) => {
            if (!active) return;
            const next = counts || {};
            setUnreadCounts((prev) => (unreadMapsEqual(prev, next) ? prev : next));
          })
          .catch(() => undefined);
      }, 280);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [syncLocalPrefs, mergeCachedPreviews, user?.id])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    syncLocalPrefs();
    loadConversations();
  }, [loadConversations, syncLocalPrefs]);

  const handleScrollToTop = useCallback(() => {
    triggerSelectionHaptic();
    (inboxScrollRef.current as any)?.scrollTo?.({ y: 0, animated: true });
  }, []);

  const visibleThreads = useMemo(() => {
    if (!user?.id) return [];
    return threads.filter((thread) => {
      if (hiddenIds.includes(thread.id)) return false;
      const isBuyer = thread.buyer_id === user.id;
      const otherId = isBuyer ? thread.owner?.id || thread.owner_id : thread.buyer?.id || thread.buyer_id;
      if (otherId && blockedIds.includes(otherId)) return false;
      return true;
    });
  }, [threads, hiddenIds, blockedIds, user?.id]);

  const unreadThreadsTotal = useMemo(
    () => visibleThreads.filter((t) => (unreadCounts[t.id] || 0) > 0).length,
    [visibleThreads, unreadCounts]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleThreads.filter((thread) => {
      const unreadCount = unreadCounts[thread.id] || 0;
      if (activeFilter === 'UNREAD' && unreadCount === 0) {
        return false;
      }

      if (!q) return true;

      const isBuyer = thread.buyer_id === user?.id;
      const otherName = isBuyer
        ? thread.owner?.full_name || 'Property Advisor'
        : thread.buyer?.full_name || 'Home Seeker';
      const propTitle = thread.properties?.title || '';
      const lastMsg = thread.last_message || '';

      return (
        otherName.toLowerCase().includes(q) ||
        propTitle.toLowerCase().includes(q) ||
        lastMsg.toLowerCase().includes(q)
      );
    });
  }, [visibleThreads, unreadCounts, activeFilter, searchQuery, user?.id]);

  const handleMarkAllRead = useCallback(async () => {
    if (!user?.id) return;
    triggerSuccessHaptic();
    const unreadList = visibleThreads.filter((t) => (unreadCounts[t.id] || 0) > 0);
    if (unreadList.length === 0) return;

    await Promise.all(
      unreadList.map((t) => markConversationMessagesAsRead(t.id, user.id).catch(() => undefined))
    );
    setUnreadCounts((prev) => {
      const next = { ...prev };
      unreadList.forEach((t) => {
        next[t.id] = 0;
      });
      return next;
    });
    refreshCounts();
  }, [user?.id, visibleThreads, unreadCounts, refreshCounts]);

  const handleOpenAuth = useCallback((mode: 'login' | 'signup') => {
    triggerSelectionHaptic();
    setAuthModalMode(mode);
    setAuthModalVisible(true);
  }, []);

  const handleOpenThread = useCallback(
    (item: Conversation) => {
      if (navLockRef.current) return;
      navLockRef.current = true;
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
      navLockTimerRef.current = setTimeout(() => {
        navLockRef.current = false;
        navLockTimerRef.current = null;
      }, 420);

      perfStart('open chat');
      openChatInstant(navigation, router, item);
      perfMark('push dispatched');
      triggerSelectionHaptic();

      if (unreadClearTimerRef.current) clearTimeout(unreadClearTimerRef.current);
      unreadClearTimerRef.current = setTimeout(() => {
        unreadClearTimerRef.current = null;
        startTransition(() => {
          setUnreadCounts((prev) =>
            (prev[item.id] || 0) > 0 ? { ...prev, [item.id]: 0 } : prev
          );
        });
      }, 220);
    },
    [navigation, router]
  );

  // Quiet Top-10 Parallel Batched Prefetch (latest 25 msgs + signed media URLs)
  useEffect(() => {
    if (!user?.id || loadingThreads || visibleThreads.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      const targets = visibleThreads
        .slice(0, 10)
        .filter((conv) => Boolean(conv.id) && !prefetchedIdsRef.current.has(conv.id));

      if (targets.length === 0) return;

      const BATCH_SIZE = 4;
      for (let offset = 0; offset < targets.length; offset += BATCH_SIZE) {
        if (cancelled) return;
        const batch = targets.slice(offset, offset + BATCH_SIZE);
        let anyPreviewUpdated = false;

        await Promise.allSettled(
          batch.map(async (conv) => {
            prefetchedIdsRef.current.add(conv.id);
            const page = await getConversationMessagesPage(conv.id, { limit: 25 });
            if (cancelled) return;

            const unique = Array.from(new Map((page.messages || []).map((m) => [m.id, m])).values());
            const mapped: ChatMessage[] = unique.map((m) => ({
              ...m,
              status: m.status || (m.delivered_at ? ('delivered' as const) : ('sent' as const)),
            }));
            const existingCached = getChatMessages(conv.id);
            const merged = existingCached
              ? mergeLatestThreadMessages(existingCached, mapped)
              : mapped;

            primeChatMessages(conv.id, merged, page.hasMore);

            if (merged.length > 0) {
              const latest = merged[merged.length - 1];
              const preview = formatMessagePreview(
                latest.text || '',
                getMessageAttachments(latest)
              );
              if (preview) {
                updateCachedThreadPreview(conv.id, preview, latest.created_at);
                anyPreviewUpdated = true;
              }

              const existingUrls = getChatSignedUrls(conv.id) || {};
              const recentPaths = collectChatAttachmentPaths(merged.slice(-10)).filter(
                (p) => !existingUrls[p]
              );
              if (recentPaths.length > 0) {
                const signedMap = await getSignedChatAttachmentUrls(recentPaths);
                if (!cancelled && Object.keys(signedMap).length > 0) {
                  primeChatSignedUrls(conv.id, signedMap);
                }
              }
            }
          })
        );

        if (!cancelled && anyPreviewUpdated) {
          mergeCachedPreviews();
        }
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [user?.id, loadingThreads, visibleThreads, mergeCachedPreviews]);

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
                    colors={['#fb7185', '#e11d48', '#be123c']}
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

  const inboxSubtitle =
    unreadThreadsTotal > 0
      ? `${unreadThreadsTotal} unread ${unreadThreadsTotal === 1 ? 'conversation' : 'conversations'}`
      : `${visibleThreads.length} active ${visibleThreads.length === 1 ? 'conversation' : 'conversations'}`;

  const manageCount = hiddenIds.length + blockedIds.length;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <FloatingCollapsibleHeader
        scrollY={scrollY}
        title="Messages"
        subtitle={inboxSubtitle}
        onPressCollapsed={handleScrollToTop}
        rightAction={
          <TouchableOpacity
            style={styles.headerMenuBtn}
            activeOpacity={0.78}
            onPress={() => {
              triggerSelectionHaptic();
              setInboxMenuView('menu');
              setInboxMenuVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Messages options"
          >
            <Ionicons name="ellipsis-vertical" size={18} color={COLORS.inkPrimary} />
            {manageCount > 0 && <View style={styles.headerMenuDot} />}
          </TouchableOpacity>
        }
      />

      <Animated.ScrollView
        ref={inboxScrollRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + HEADER_EXPANDED_HEIGHT + 4,
            paddingBottom: Math.max(insets.bottom, 16) + 92,
            paddingHorizontal: 16,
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
          {/* Slim Search Pill */}
          <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
            <Ionicons
              name="search-outline"
              size={17}
              color={searchFocused ? COLORS.inkPrimary : COLORS.inkMuted}
              style={{ marginRight: 8 }}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search residences, owners, or messages..."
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

          {/* Elevated Residence Cards List */}
          {filteredThreads.length > 0 ? (
            <View style={styles.threadsStack}>
              {filteredThreads.map((item) => (
                <ResidenceCard
                  key={item.id}
                  item={item}
                  currentUserId={user.id}
                  unreadCount={unreadCounts[item.id] || 0}
                  onOpenThread={handleOpenThread}
                />
              ))}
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

      {/* Inbox Options & Hidden/Blocked Modal */}
      <Modal
        visible={inboxMenuVisible}
        transparent
        animationType="fade"
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
        onRequestClose={() => setInboxMenuVisible(false)}
      >
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setInboxMenuVisible(false)}
        >
          <Pressable
            style={styles.menuSheetCard}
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
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.menuGlassVeil]} />

            {inboxMenuView === 'menu' ? (
              <View style={styles.menuBody}>
                <View style={styles.menuHandle} />

                <TouchableOpacity
                  style={styles.menuRow}
                  activeOpacity={0.75}
                  onPress={() => {
                    setInboxMenuVisible(false);
                    handleMarkAllRead();
                  }}
                >
                  <View style={[styles.menuIconCircle, { backgroundColor: '#ecfdf5' }]}>
                    <Ionicons name="checkmark-done" size={18} color={COLORS.emerald} />
                  </View>
                  <Text style={styles.menuRowText}>Mark all as read</Text>
                </TouchableOpacity>

                <View style={styles.menuDivider} />

                <TouchableOpacity
                  style={styles.menuRow}
                  activeOpacity={0.75}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setInboxMenuView('manage');
                  }}
                >
                  <View style={[styles.menuIconCircle, { backgroundColor: '#f1f5f9' }]}>
                    <Ionicons name="eye-off-outline" size={18} color={COLORS.inkSecondary} />
                  </View>
                  <Text style={styles.menuRowText}>Hidden & Blocked Chats</Text>
                  {manageCount > 0 && (
                    <View style={styles.menuCountBadge}>
                      <Text style={styles.menuCountText}>{manageCount}</Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={16} color={COLORS.inkSubtle} />
                </TouchableOpacity>

                <View style={styles.menuDivider} />

                <TouchableOpacity
                  style={styles.menuRow}
                  activeOpacity={0.75}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setInboxMenuView('safety');
                  }}
                >
                  <View style={[styles.menuIconCircle, { backgroundColor: '#fffbeb' }]}>
                    <Ionicons name="shield-checkmark-outline" size={18} color="#d97706" />
                  </View>
                  <Text style={styles.menuRowText}>Safety Guidelines</Text>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.inkSubtle} />
                </TouchableOpacity>
              </View>
            ) : inboxMenuView === 'manage' ? (
              <View style={styles.menuBody}>
                <View style={styles.subHeader}>
                  <TouchableOpacity
                    style={styles.subBackBtn}
                    activeOpacity={0.75}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setInboxMenuView('menu');
                    }}
                  >
                    <Ionicons name="arrow-back" size={18} color={COLORS.inkPrimary} />
                  </TouchableOpacity>
                  <Text style={styles.subTitle}>Hidden & Blocked</Text>
                  <View style={{ width: 34 }} />
                </View>

                {manageCount === 0 ? (
                  <Text style={styles.manageEmptyText}>
                    No hidden conversations or blocked users right now.
                  </Text>
                ) : (
                  <ScrollView style={styles.manageScroll} showsVerticalScrollIndicator={false}>
                    {hiddenIds.map((hid) => {
                      const t = threads.find((item) => item.id === hid);
                      const label = t?.properties?.title || 'Hidden conversation';
                      return (
                        <View key={hid} style={styles.manageRow}>
                          <Ionicons
                            name="chatbubble-outline"
                            size={16}
                            color={COLORS.inkMuted}
                          />
                          <Text style={styles.manageRowLabel} numberOfLines={1}>
                            {label}
                          </Text>
                          <TouchableOpacity
                            style={styles.restoreBtn}
                            onPress={() => {
                              triggerSuccessHaptic();
                              unhideThreadId(hid);
                              syncLocalPrefs();
                            }}
                          >
                            <Text style={styles.restoreBtnText}>Restore</Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}

                    {blockedIds.map((bid) => (
                      <View key={bid} style={styles.manageRow}>
                        <Ionicons name="ban-outline" size={16} color="#be123c" />
                        <Text style={styles.manageRowLabel} numberOfLines={1}>
                          Blocked Contact ({bid.slice(0, 6)}…)
                        </Text>
                        <TouchableOpacity
                          style={styles.restoreBtn}
                          onPress={() => {
                            triggerSuccessHaptic();
                            unblockUserId(bid);
                            syncLocalPrefs();
                          }}
                        >
                          <Text style={styles.restoreBtnText}>Unblock</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                )}
              </View>
            ) : (
              <View style={styles.menuBody}>
                <View style={styles.subHeader}>
                  <TouchableOpacity
                    style={styles.subBackBtn}
                    activeOpacity={0.75}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setInboxMenuView('menu');
                    }}
                  >
                    <Ionicons name="arrow-back" size={18} color={COLORS.inkPrimary} />
                  </TouchableOpacity>
                  <Text style={styles.subTitle}>Safety Guidelines</Text>
                  <View style={{ width: 34 }} />
                </View>

                <View style={styles.safetyTipsStack}>
                  {INBOX_SAFETY_TIPS.map((tip) => (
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
                  style={styles.safetyCloseBtn}
                  activeOpacity={0.85}
                  onPress={() => setInboxMenuVisible(false)}
                >
                  <Text style={styles.safetyCloseText}>Got it</Text>
                </TouchableOpacity>
              </View>
            )}
          </Pressable>
        </Pressable>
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
    backgroundColor: '#faf9f7',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  contentColumn: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },

  // Header ⋮ Menu Button
  headerMenuBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.055)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerMenuDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.brandRose,
  },

  // Slim Search Pill & Filter Pills
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    paddingHorizontal: 14,
    height: 42,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  searchBoxFocused: {
    borderColor: COLORS.inkPrimary,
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
    marginTop: 12,
    marginBottom: 14,
  },
  filterPill: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: COLORS.inkPrimary,
    borderColor: COLORS.inkPrimary,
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

  // Elevated Airbnb Residence Cards
  threadsStack: {
    width: '100%',
    gap: 12,
  },
  residenceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.045,
    shadowRadius: 12,
    elevation: 2,
  },
  residenceCardUnread: {
    borderColor: COLORS.brandRoseBorder,
  },
  residenceCardPressed: {
    backgroundColor: '#f8fafc',
    transform: [{ scale: 0.99 }],
  },
  residenceThumb: {
    width: 64,
    height: 64,
    borderRadius: 15,
    backgroundColor: COLORS.surfaceSubtle,
  },
  residenceBody: {
    flex: 1,
    marginLeft: 13,
    justifyContent: 'center',
  },
  residenceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  residenceTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: COLORS.inkPrimary,
    letterSpacing: -0.15,
  },
  residenceTitleUnread: {
    fontWeight: '700',
  },
  timeText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.inkSubtle,
  },
  timeTextUnread: {
    color: COLORS.brandRose,
    fontWeight: '600',
  },
  personMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  inlinePersonAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceSubtle,
  },
  personNameText: {
    flexShrink: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.inkSecondary,
  },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  roleBadgeOwner: {
    backgroundColor: '#ecfdf5',
  },
  roleBadgeBuyer: {
    backgroundColor: '#f1f5f9',
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  roleBadgeOwnerText: {
    color: COLORS.emerald,
  },
  roleBadgeBuyerText: {
    color: COLORS.inkMuted,
  },
  priceBadge: {
    backgroundColor: '#fff1f2',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  priceBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.brandRose,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 5,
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

  // Inbox Options Modal
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.32)',
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingBottom: Platform.OS === 'ios' ? 28 : 18,
  },
  menuSheetCard: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.90)' : 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 14,
  },
  menuGlassVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.84)' : 'rgba(255, 255, 255, 0.98)',
  },
  menuBody: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
  },
  menuHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 12,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  menuIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRowText: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.inkPrimary,
  },
  menuCountBadge: {
    backgroundColor: COLORS.brandRoseSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  menuCountText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.brandRose,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.borderSubtle,
    marginLeft: 48,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  subBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.inkPrimary,
  },
  manageEmptyText: {
    fontSize: 13.5,
    color: COLORS.inkMuted,
    textAlign: 'center',
    paddingVertical: 22,
  },
  manageScroll: {
    maxHeight: 260,
  },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.borderSubtle,
  },
  manageRowLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.inkPrimary,
  },
  restoreBtn: {
    backgroundColor: COLORS.brandRoseSoft,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 12,
  },
  restoreBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandRose,
  },
  safetyTipsStack: {
    gap: 12,
    marginBottom: 16,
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
  safetyCloseBtn: {
    backgroundColor: COLORS.inkPrimary,
    borderRadius: RADII.pill,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyCloseText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
