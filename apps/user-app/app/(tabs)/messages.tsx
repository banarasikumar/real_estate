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
  Platform,
  RefreshControl,
  FlatList,
  ScrollView,
  StatusBar,
  type ListRenderItemInfo,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  cancelAnimation,
  interpolateColor,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useAuth,
  useInboxStore,
  getInboxBootstrap,
  applyInboxBootstrap,
  acquireUserChatRealtime,
  getOrCreateConversation,
  getUserEnquiries,
  markConversationMessagesAsRead,
  markAllThreadsReadInStore,
  formatTime12h,
  formatDayMonth,
  stripWhatsAppFormatting,
  type Conversation,
} from '@repo/api';
import { useNotification } from '../../context/NotificationContext';
import { MessagesSkeleton } from '../../components/navigation/TabSkeletons';
import {
  FloatingCollapsibleHeader,
  HEADER_EXPANDED_HEIGHT,
} from '../../components/ui/FloatingCollapsibleHeader';
import { TactilePressable } from '../../components/ui/TactilePressable';
import { AuthSheetModal } from '../../components/auth/AuthSheetModal';
import {
  hydrateUserChatFromDisk,
  notifyChatPrefsChange,
  subscribeChatPrefsChange,
} from '../../services/chatThreadCache';
import {
  openWarmChat,
  warmChatCanvas,
} from '../../services/chatOverlayController';
import {
  deriveEnquiryStatusBadge,
  mergePendingEnquiriesWithThreads,
  parseTourRequestPreview,
  type EnquiryStatusBadgeTone,
  type InboxEnquiryRecord,
  type InboxThreadItem,
} from '../../utils/inboxEnquiryUtils';
import {
  getBlockedUserIds,
  getHiddenThreadIds,
  unblockUserId,
  unhideThreadId,
} from '../../utils/localPersistence';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { formatINRCompact } from '../../utils/currency';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
import { jumpToTabSync } from '../../utils/navigation';

type FilterType = 'ALL' | 'UNREAD' | 'TOURS';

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
  isTourMessage: boolean;
} {
  const tourParsed = parseTourRequestPreview(lastMessage);
  if (tourParsed) {
    return {
      icon: 'calendar-outline',
      text: tourParsed.summary,
      isTourMessage: true,
    };
  }

  const raw = stripWhatsAppFormatting(lastMessage || '').trim();
  if (!raw) {
    return { icon: null, text: 'Conversation started', isTourMessage: false };
  }

  const lower = raw.toLowerCase();
  const cleaned = stripEmojiGlyphs(raw);

  if (raw.includes('📷') || lower.startsWith('photo') || /\b\d+\s+photos?\b/.test(lower)) {
    return { icon: 'camera-outline', text: cleaned || 'Photo', isTourMessage: false };
  }
  if (raw.includes('🎤') || lower.includes('voice note') || lower.includes('audio')) {
    return { icon: 'mic-outline', text: cleaned || 'Voice note', isTourMessage: false };
  }
  if (
    raw.includes('📄') ||
    raw.includes('📎') ||
    lower.includes('document') ||
    lower.endsWith('.pdf')
  ) {
    return { icon: 'document-text-outline', text: cleaned || 'Document', isTourMessage: false };
  }

  return { icon: null, text: cleaned || raw, isTourMessage: false };
}

function getStatusPillToneColors(tone: EnquiryStatusBadgeTone, colors: ThemePalette) {
  switch (tone) {
    case 'success':
      return {
        bg: colors.successSoft,
        border: colors.successBorder,
        text: colors.success,
      };
    case 'luxury':
      return {
        bg: colors.luxurySoft,
        border: colors.luxuryBorder,
        text: colors.luxuryAccent,
      };
    case 'brand':
      return {
        bg: colors.brandSoft,
        border: colors.brandBorder,
        text: colors.brandPrimary,
      };
    case 'neutral':
    default:
      return {
        bg: colors.surfaceSubtle,
        border: colors.borderHairline,
        text: colors.inkMuted,
      };
  }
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
  item: InboxThreadItem;
  currentUserId: string;
  unreadCount: number;
  enquiryMeta?: InboxEnquiryRecord | null;
  onOpenThread: (item: InboxThreadItem) => void;
  colors: ThemePalette;
  isDark: boolean;
  styles: ReturnType<typeof createStyles>;
}

const ResidenceCard = React.memo(function ResidenceCard({
  item,
  currentUserId,
  unreadCount,
  enquiryMeta,
  onOpenThread,
  colors,
  isDark,
  styles,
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
  const resolvedEnquiry = enquiryMeta || item.__syntheticEnquiry || null;
  const hasTourContext =
    mediaMeta.isTourMessage || Boolean(parseTourRequestPreview(resolvedEnquiry?.message));
  const statusBadge = deriveEnquiryStatusBadge({
    enquiry: resolvedEnquiry,
    hasTourContext,
    hasUnreadReply: isUnread,
  });
  const statusTone = statusBadge ? getStatusPillToneColors(statusBadge.tone, colors) : null;
  const pressHighlight = useSharedValue(0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    return () => {
      cancelAnimation(pressHighlight);
      cancelAnimation(pressScale);
    };
  }, [pressHighlight, pressScale]);

  const handlePress = useCallback(() => {
    onOpenThread(item);
  }, [onOpenThread, item]);

  const tapGesture = useMemo(
    () =>
      Gesture.Tap()
        .maxDuration(60000)
        .maxDeltaX(12)
        .maxDeltaY(12)
        .shouldCancelWhenOutside(true)
        .onBegin(() => {
          'worklet';
          cancelAnimation(pressHighlight);
          cancelAnimation(pressScale);
          pressHighlight.value = withDelay(
            55,
            withTiming(1, { duration: 40, easing: Easing.out(Easing.quad) })
          );
          pressScale.value = withDelay(
            55,
            withTiming(0.985, { duration: 45, easing: Easing.out(Easing.quad) })
          );
        })
        .onEnd((_event, success) => {
          'worklet';
          if (success) {
            cancelAnimation(pressHighlight);
            cancelAnimation(pressScale);
            pressHighlight.value = withSequence(
              withTiming(1, { duration: 25, easing: Easing.out(Easing.quad) }),
              withDelay(95, withTiming(0, { duration: 150, easing: Easing.out(Easing.cubic) }))
            );
            pressScale.value = withSequence(
              withTiming(0.985, { duration: 30, easing: Easing.out(Easing.quad) }),
              withTiming(1, { duration: 110, easing: Easing.out(Easing.cubic) })
            );
            runOnJS(handlePress)();
          }
        })
        .onFinalize((_event, success) => {
          'worklet';
          if (!success) {
            cancelAnimation(pressHighlight);
            cancelAnimation(pressScale);
            if (pressHighlight.value > 0.01) {
              pressHighlight.value = withTiming(0, {
                duration: 80,
                easing: Easing.out(Easing.cubic),
              });
            } else {
              pressHighlight.value = 0;
            }
            if (pressScale.value < 0.999) {
              pressScale.value = withTiming(1, {
                duration: 80,
                easing: Easing.out(Easing.cubic),
              });
            } else {
              pressScale.value = 1;
            }
          }
        }),
    [pressHighlight, pressScale, handlePress]
  );

  const restingBorder = isUnread ? colors.brandBorder : colors.borderHairline;
  const pressedBorder = isUnread ? colors.brandBorder : colors.inkSubtle;
  const restingBg = colors.surface;
  const pressedBg = colors.surfaceSubtle;

  const cardPressAnimStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      pressHighlight.value,
      [0, 1],
      [restingBg, pressedBg]
    ),
    borderColor: interpolateColor(
      pressHighlight.value,
      [0, 1],
      [restingBorder, pressedBorder]
    ),
    transform: [{ scale: pressScale.value }],
  }), [restingBorder, pressedBorder, restingBg, pressedBg, isDark]);

  return (
    <View style={styles.threadCardSlot}>
      <GestureDetector gesture={tapGesture}>
        <Animated.View
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Conversation about ${propTitle} with ${name}`}
          style={[
            styles.residenceCard,
            isUnread && styles.residenceCardUnread,
            cardPressAnimStyle,
          ]}
        >
      <Image
        source={{ uri: propThumb }}
        fadeDuration={0}
        resizeMethod="resize"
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
            resizeMethod="resize"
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

          {/* Line 3: Message Preview + Enquiry / Tour Status + Unread Pill */}
          <View style={styles.previewRow}>
            <View style={styles.previewTextCluster}>
              {mediaMeta.icon ? (
                <Ionicons
                  name={mediaMeta.icon}
                  size={13.5}
                  color={
                    mediaMeta.isTourMessage
                      ? colors.luxuryAccent
                      : isUnread
                        ? colors.inkPrimary
                        : colors.inkMuted
                  }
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

            {statusBadge && statusTone ? (
              <View
                style={[
                  styles.enquiryStatusPill,
                  { backgroundColor: statusTone.bg, borderColor: statusTone.border },
                ]}
              >
                <Text style={[styles.enquiryStatusText, { color: statusTone.text }]}>
                  {statusBadge.label}
                </Text>
              </View>
            ) : null}

            {isUnread && (
              <View style={styles.unreadPill}>
                <Text style={styles.unreadPillText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            )}
          </View>
      </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
});

const MessagesScreenContent = React.memo(function MessagesScreenContent() {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { refreshCounts, unreadNotificationsCount } = useNotification();

  const [enquiries, setEnquiries] = useState<InboxEnquiryRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const { conversations: threads, unreadCounts, bootstrapped } = useInboxStore(user?.id);
  const [refreshing, setRefreshing] = useState(false);

  const loadingThreads = Boolean(user?.id && !bootstrapped && threads.length === 0);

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
  const inboxListRef = useRef<FlatList>(null);

  const chatsScrollY = useSharedValue(0);

  const syncLocalPrefs = useCallback(() => {
    const nextHidden = getHiddenThreadIds();
    const nextBlocked = getBlockedUserIds();
    setHiddenIds((prev) => (arraysEqual(prev, nextHidden) ? prev : nextHidden));
    setBlockedIds((prev) => (arraysEqual(prev, nextBlocked) ? prev : nextBlocked));
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimation(chatsScrollY);
    };
  }, [chatsScrollY]);

  const chatsScrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      chatsScrollY.value = event.contentOffset.y;
    },
  });

  const loadConversations = useCallback(async () => {
    if (!user?.id) {
      setEnquiries([]);
      setRefreshing(false);
      return;
    }

    try {
      const [bootstrap, enquiriesRes] = await Promise.all([
        getInboxBootstrap(user.id, 30),
        getUserEnquiries(user.email || user.id).catch(() => ({ success: false, data: [] })),
      ]);
      applyInboxBootstrap(user.id, bootstrap);
      const rawEnquiries = Array.isArray(enquiriesRes) ? enquiriesRes : enquiriesRes?.data;
      if (Array.isArray(rawEnquiries)) {
        setEnquiries(rawEnquiries as InboxEnquiryRecord[]);
      }
    } catch (err) {
      console.error('[Messages] Error bootstrapping inbox:', err);
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    warmChatCanvas();
    if (user?.id) {
      hydrateUserChatFromDisk(user.id);
      void loadConversations();
    }

    const unsubPrefs = subscribeChatPrefsChange(() => {
      syncLocalPrefs();
    });

    if (user?.id) {
      const unsubRealtime = acquireUserChatRealtime(user.id);
      return () => {
        unsubRealtime();
        unsubPrefs();
      };
    }
    return () => unsubPrefs();
  }, [loadConversations, syncLocalPrefs, user?.id]);

  useFocusEffect(
    useCallback(() => {
      syncLocalPrefs();
    }, [syncLocalPrefs])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    syncLocalPrefs();
    loadConversations();
  }, [loadConversations, syncLocalPrefs]);

  const handleScrollToTop = useCallback(() => {
    triggerSelectionHaptic();
    (inboxListRef.current as any)?.scrollToOffset?.({ offset: 0, animated: true });
    (inboxScrollRef.current as any)?.scrollTo?.({ y: 0, animated: true });
  }, []);

  const latestEnquiryByProperty = useMemo(() => {
    const map = new Map<string, InboxEnquiryRecord>();
    for (const enq of enquiries) {
      if (enq?.property_id && !map.has(enq.property_id)) {
        map.set(enq.property_id, enq);
      }
    }
    return map;
  }, [enquiries]);

  const visibleThreads = useMemo<InboxThreadItem[]>(() => {
    if (!user?.id) return [];
    const merged = mergePendingEnquiriesWithThreads(threads, enquiries, user.id);
    return merged.filter((thread) => {
      if (hiddenIds.includes(thread.id)) return false;
      const isBuyer = thread.buyer_id === user.id;
      const otherId = isBuyer ? thread.owner?.id || thread.owner_id : thread.buyer?.id || thread.buyer_id;
      if (otherId && blockedIds.includes(otherId)) return false;
      return true;
    });
  }, [threads, enquiries, hiddenIds, blockedIds, user?.id]);

  const isTourThread = useCallback(
    (thread: InboxThreadItem) => {
      if (parseTourRequestPreview(thread.last_message)?.isTour) return true;
      const matched = latestEnquiryByProperty.get(thread.property_id);
      return Boolean(parseTourRequestPreview(matched?.message)?.isTour);
    },
    [latestEnquiryByProperty]
  );

  const unreadThreadsTotal = useMemo(
    () => visibleThreads.filter((t) => (unreadCounts[t.id] || 0) > 0).length,
    [visibleThreads, unreadCounts]
  );

  const toursThreadsTotal = useMemo(
    () => visibleThreads.filter((t) => isTourThread(t)).length,
    [visibleThreads, isTourThread]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleThreads.filter((thread) => {
      const unreadCount = unreadCounts[thread.id] || 0;
      if (activeFilter === 'UNREAD' && unreadCount === 0) {
        return false;
      }
      if (activeFilter === 'TOURS' && !isTourThread(thread)) {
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
  }, [visibleThreads, unreadCounts, activeFilter, isTourThread, searchQuery, user?.id]);

  const handleMarkAllRead = useCallback(async () => {
    if (!user?.id) return;
    triggerSuccessHaptic();
    const unreadList = visibleThreads.filter((t) => (unreadCounts[t.id] || 0) > 0);
    if (unreadList.length === 0) return;

    markAllThreadsReadInStore(
      user.id,
      unreadList.map((t) => t.id)
    );
    await Promise.all(
      unreadList.map((t) => markConversationMessagesAsRead(t.id, user.id).catch(() => undefined))
    );
    refreshCounts();
  }, [user?.id, visibleThreads, unreadCounts, refreshCounts]);

  const handleOpenAuth = useCallback((mode: 'login' | 'signup') => {
    triggerSelectionHaptic();
    setAuthModalMode(mode);
    setAuthModalVisible(true);
  }, []);

  const handleOpenThread = useCallback(
    async (item: InboxThreadItem) => {
      if (item.__syntheticEnquiry) {
        triggerSelectionHaptic();
        if (user?.id && item.owner_id) {
          try {
            const res = await getOrCreateConversation(
              item.property_id,
              user.id,
              item.owner_id,
              item.last_message || undefined
            );
            if (res.success && res.data) {
              openWarmChat(res.data, user.id);
              void loadConversations();
              return;
            }
          } catch {
            // Fall through to property listing
          }
        }
        router.push(`/property/${item.property_id}` as any);
        return;
      }

      if (openWarmChat(item, user?.id)) {
        triggerSelectionHaptic();
      }
    },
    [user?.id, router, loadConversations]
  );

  const threadKeyExtractor = useCallback((item: InboxThreadItem) => item.id, []);

  const renderThreadCard = useCallback(
    ({ item }: ListRenderItemInfo<InboxThreadItem>) => (
      <ResidenceCard
        item={item}
        currentUserId={user?.id || ''}
        unreadCount={unreadCounts[item.id] || 0}
        enquiryMeta={latestEnquiryByProperty.get(item.property_id) || item.__syntheticEnquiry}
        onOpenThread={handleOpenThread}
        colors={colors}
        isDark={isDark}
        styles={styles}
      />
    ),
    [user?.id, unreadCounts, latestEnquiryByProperty, handleOpenThread, colors, isDark, styles]
  );

  const inboxEyebrow = !user
    ? 'DIRECT ADVISOR CONCIERGE'
    : unreadThreadsTotal > 0
      ? `${unreadThreadsTotal} UNREAD ${unreadThreadsTotal === 1 ? 'CONVERSATION' : 'CONVERSATIONS'}`
      : `${visibleThreads.length} ACTIVE ${visibleThreads.length === 1 ? 'CONVERSATION' : 'CONVERSATIONS'}`;

  const inboxContentContainerStyle = useMemo(
    () => [
      styles.scrollContent,
      {
        paddingTop: insets.top + HEADER_EXPANDED_HEIGHT + 4,
        paddingBottom: Math.max(insets.bottom, 16) + 92,
        paddingHorizontal: 16,
      },
    ],
    [insets.top, insets.bottom, styles.scrollContent]
  );

  if (user && loadingThreads) {
    return <MessagesSkeleton />;
  }

  const manageCount = hiddenIds.length + blockedIds.length;

  return (
    <View style={styles.root}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <FloatingCollapsibleHeader
        scrollY={chatsScrollY}
        eyebrow={inboxEyebrow}
        title="Messages"
        onPressCollapsed={handleScrollToTop}
        rightAction={
          <TouchableOpacity
            style={styles.headerBellBtn}
            activeOpacity={0.78}
            onPress={() => {
              triggerSelectionHaptic();
              router.push('/notifications' as any);
            }}
            accessibilityRole="button"
            accessibilityLabel={
              unreadNotificationsCount > 0
                ? `Notifications, ${unreadNotificationsCount} unread`
                : 'Notifications'
            }
          >
            <Ionicons name="notifications-outline" size={19} color={colors.inkPrimary} />
            {unreadNotificationsCount > 0 && (
              <View style={styles.headerBellBadge}>
                <Text style={styles.headerBellBadgeText}>
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        }
      />

      {!user ? (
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
              onScroll={chatsScrollHandler}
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
                    colors={['#138998', '#0D6E7A', '#09555F']}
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
                        color="#D4F3F6"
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
                      color={colors.brandPrimary}
                    />
                  </View>
                  <Text style={styles.guestFeatureText}>
                    Verified property owners & dedicated advisors
                  </Text>
                </View>

                <View style={styles.guestFeatureRow}>
                  <View style={[styles.guestFeatureIcon, styles.guestFeatureIconRose]}>
                    <Ionicons name="images-outline" size={17} color={colors.brandPrimary} />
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
                      color={colors.inkPrimary}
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
                  color={colors.brandForeground}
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
      ) : (
        <Animated.FlatList
          ref={inboxListRef}
          data={filteredThreads}
          keyExtractor={threadKeyExtractor}
          renderItem={renderThreadCard}
          style={styles.scrollView}
          contentContainerStyle={inboxContentContainerStyle}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          removeClippedSubviews={false}
          windowSize={9}
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={16}
          scrollEventThrottle={16}
          onScroll={chatsScrollHandler}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.brandPrimary}
              colors={[colors.brandPrimary]}
              progressViewOffset={insets.top + HEADER_EXPANDED_HEIGHT + 4}
            />
          }
          ListHeaderComponent={
            <View style={styles.contentColumn}>
              {/* Search Pill + Overflow Options Button */}
              <View style={styles.searchActionRow}>
                <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
                  <Ionicons
                    name="search-outline"
                    size={17}
                    color={searchFocused ? colors.inkPrimary : colors.inkMuted}
                    style={{ marginRight: 8 }}
                  />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search residences, owners, or messages..."
                    placeholderTextColor={colors.inkSubtle}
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
                      <Ionicons name="close-circle" size={17} color={colors.inkSubtle} />
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.searchMenuBtn}
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setInboxMenuView('menu');
                    setInboxMenuVisible(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Message options"
                >
                  <Ionicons name="ellipsis-vertical" size={18} color={colors.inkPrimary} />
                  {manageCount > 0 && <View style={styles.searchMenuDot} />}
                </TouchableOpacity>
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

              <TouchableOpacity
                activeOpacity={0.78}
                onPress={() => {
                  if (activeFilter !== 'TOURS') {
                    triggerSelectionHaptic();
                    setActiveFilter('TOURS');
                  }
                }}
                style={[styles.filterPill, activeFilter === 'TOURS' && styles.filterPillActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: activeFilter === 'TOURS' }}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    activeFilter === 'TOURS' && styles.filterPillTextActive,
                  ]}
                >
                  {toursThreadsTotal > 0 ? `Tours · ${toursThreadsTotal}` : 'Tours'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.contentColumn}>
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name={
                    activeFilter === 'UNREAD'
                      ? 'checkmark-done-outline'
                      : activeFilter === 'TOURS'
                        ? 'calendar-outline'
                        : 'chatbubbles-outline'
                  }
                  size={30}
                  color={colors.brandPrimary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {activeFilter === 'UNREAD'
                  ? 'All Caught Up'
                  : activeFilter === 'TOURS'
                    ? 'No Tour Requests Yet'
                    : searchQuery.trim()
                      ? 'No Matches Found'
                      : 'No Conversations Yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeFilter === 'UNREAD'
                  ? 'Every advisor message has been read. New replies will appear right here.'
                  : activeFilter === 'TOURS'
                    ? 'Tap Schedule Tour on any listing to coordinate in-person or video viewings directly in chat.'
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
                    color={colors.brandForeground}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.emptyCtaText}>Explore Residences</Text>
                </TactilePressable>
              ) : null}
            </View>
          </View>
        }
      />
      )}

      <AuthSheetModal
        visible={authModalVisible}
        initialMode={authModalMode}
        onClose={() => setAuthModalVisible(false)}
      />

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
                tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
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
                  <View style={[styles.menuIconCircle, { backgroundColor: colors.brandSoft }]}>
                    <Ionicons name="checkmark-done" size={18} color={colors.brandPrimary} />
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
                  <View style={[styles.menuIconCircle, { backgroundColor: colors.surfaceSubtle }]}>
                    <Ionicons name="eye-off-outline" size={18} color={colors.inkSecondary} />
                  </View>
                  <Text style={styles.menuRowText}>Hidden & Blocked Chats</Text>
                  {manageCount > 0 && (
                    <View style={styles.menuCountBadge}>
                      <Text style={styles.menuCountText}>{manageCount}</Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={16} color={colors.inkSubtle} />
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
                  <View style={[styles.menuIconCircle, { backgroundColor: colors.luxurySoft }]}>
                    <Ionicons name="shield-checkmark-outline" size={18} color={colors.luxuryAccent} />
                  </View>
                  <Text style={styles.menuRowText}>Safety Guidelines</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.inkSubtle} />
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
                    <Ionicons name="arrow-back" size={18} color={colors.inkPrimary} />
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
                            color={colors.inkMuted}
                          />
                          <Text style={styles.manageRowLabel} numberOfLines={1}>
                            {label}
                          </Text>
                          <TouchableOpacity
                            style={styles.restoreBtn}
                            onPress={() => {
                              triggerSuccessHaptic();
                              unhideThreadId(hid);
                              notifyChatPrefsChange();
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
                        <Ionicons name="ban-outline" size={16} color={colors.danger} />
                        <Text style={styles.manageRowLabel} numberOfLines={1}>
                          Blocked Contact ({bid.slice(0, 6)}…)
                        </Text>
                        <TouchableOpacity
                          style={styles.restoreBtn}
                          onPress={() => {
                            triggerSuccessHaptic();
                            unblockUserId(bid);
                            notifyChatPrefsChange();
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
                    <Ionicons name="arrow-back" size={18} color={colors.inkPrimary} />
                  </TouchableOpacity>
                  <Text style={styles.subTitle}>Safety Guidelines</Text>
                  <View style={{ width: 34 }} />
                </View>

                <View style={styles.safetyTipsStack}>
                  {INBOX_SAFETY_TIPS.map((tip) => (
                    <View key={tip.title} style={styles.safetyTipRow}>
                      <View style={styles.safetyTipIcon}>
                        <Ionicons name={tip.icon} size={16} color={colors.luxuryAccent} />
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
    return <MessagesScreenContent />;
  },
  () => true
);

export default MessagesScreen;

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.canvas,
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
    headerBellBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      ...shadows.floating,
      shadowOpacity: isDark ? 0.25 : 0.05,
      elevation: 2,
    },
    headerBellBadge: {
      position: 'absolute',
      top: -3,
      right: -3,
      minWidth: 17,
      height: 17,
      borderRadius: 8.5,
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 4,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.canvas,
    },
    headerBellBadgeText: {
      fontSize: 9.5,
      fontWeight: '800',
      color: colors.brandForeground,
    },

    // Search Pill + Options Row
    searchActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    searchMenuBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      ...shadows.floating,
      shadowOpacity: isDark ? 0.22 : 0.03,
      shadowRadius: 6,
      elevation: 1,
    },
    searchMenuDot: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: colors.brandPrimary,
    },
    searchBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 14,
      height: 42,
      ...shadows.floating,
      shadowOpacity: isDark ? 0.22 : 0.03,
      shadowRadius: 6,
      elevation: 1,
    },
    searchBoxFocused: {
      borderColor: colors.inkPrimary,
    },
    searchInput: {
      flex: 1,
      fontSize: 14.5,
      fontWeight: '400',
      color: colors.inkPrimary,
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
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterPillActive: {
      backgroundColor: colors.inkPrimary,
      borderColor: colors.inkPrimary,
    },
    filterPillText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    filterPillTextActive: {
      color: colors.canvas,
      fontWeight: '700',
    },

    // Elevated Residence Cards
    threadCardSlot: {
      width: '100%',
      maxWidth: 640,
      alignSelf: 'center',
      marginBottom: 12,
    },
    threadsStack: {
      width: '100%',
      gap: 12,
    },
    residenceCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 13,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    residenceCardUnread: {
      borderColor: colors.brandBorder,
    },
    residenceThumb: {
      width: 64,
      height: 64,
      borderRadius: 15,
      backgroundColor: colors.surfaceSubtle,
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
      color: colors.inkPrimary,
      letterSpacing: -0.15,
    },
    residenceTitleUnread: {
      fontWeight: '700',
    },
    timeText: {
      fontSize: 11.5,
      fontWeight: '500',
      color: colors.inkSubtle,
    },
    timeTextUnread: {
      color: colors.brandPrimary,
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
      backgroundColor: colors.surfaceSubtle,
    },
    personNameText: {
      flexShrink: 1,
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    roleBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1.5,
      borderRadius: 6,
    },
    roleBadgeOwner: {
      backgroundColor: colors.brandSoft,
    },
    roleBadgeBuyer: {
      backgroundColor: colors.surfaceSubtle,
    },
    roleBadgeText: {
      fontSize: 10,
      fontWeight: '700',
    },
    roleBadgeOwnerText: {
      color: colors.brandPrimary,
    },
    roleBadgeBuyerText: {
      color: colors.inkMuted,
    },
    priceBadge: {
      backgroundColor: colors.brandSoft,
      paddingHorizontal: 6,
      paddingVertical: 1.5,
      borderRadius: 6,
    },
    priceBadgeText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: colors.brandPrimary,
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
      color: colors.inkMuted,
    },
    previewTextUnread: {
      fontWeight: '600',
      color: colors.inkPrimary,
    },
    unreadPill: {
      backgroundColor: colors.brandPrimary,
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      paddingHorizontal: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    unreadPillText: {
      color: colors.brandForeground,
      fontSize: 11,
      fontWeight: '700',
    },

    // Guest Concierge Showcase
    guestShowcaseCard: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: RADII.hero,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      padding: 20,
      ...shadows.card,
    },
    previewStage: {
      backgroundColor: colors.canvas,
      borderRadius: 18,
      padding: 14,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.borderHairline,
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
      backgroundColor: colors.surfaceSubtle,
    },
    previewIncomingBubble: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderBottomLeftRadius: 4,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    previewIncomingText: {
      fontSize: 12.5,
      lineHeight: 17,
      color: colors.inkPrimary,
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
      color: colors.inkPrimary,
      letterSpacing: -0.4,
      marginBottom: 6,
    },
    guestSubtitle: {
      fontSize: 13.5,
      color: colors.inkMuted,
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
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    guestFeatureIconRose: {
      backgroundColor: colors.brandSoft,
    },
    guestFeatureText: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    guestPrimaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.pill,
      height: 50,
      ...shadows.floating,
    },
    guestPrimaryBtnText: {
      color: colors.brandForeground,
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
      color: colors.inkMuted,
      fontWeight: '500',
    },
    guestSecondaryHighlight: {
      color: colors.inkPrimary,
      fontWeight: '700',
    },

    // Empty Inbox Card
    emptyCard: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: RADII.feedCard,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      padding: 28,
      alignItems: 'center',
    },
    emptyIconCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.brandSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 6,
    },
    emptySubtitle: {
      fontSize: 13.5,
      color: colors.inkMuted,
      textAlign: 'center',
      lineHeight: 20,
    },
    emptyCtaBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: RADII.pill,
      marginTop: 18,
    },
    emptyCtaText: {
      color: colors.brandForeground,
      fontSize: 13.5,
      fontWeight: '700',
    },

    // Inbox Options Modal
    menuBackdrop: {
      flex: 1,
      backgroundColor: isDark ? 'rgba(0, 0, 0, 0.56)' : 'rgba(22, 26, 27, 0.34)',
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
      borderColor: colors.borderHairline,
      ...shadows.hero,
    },
    menuGlassVeil: {
      backgroundColor:
        Platform.OS === 'ios'
          ? isDark
            ? 'rgba(24, 22, 20, 0.84)'
            : 'rgba(255, 255, 255, 0.84)'
          : colors.surface,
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
      backgroundColor: colors.borderHairline,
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
      color: colors.inkPrimary,
    },
    menuCountBadge: {
      backgroundColor: colors.brandSoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
    },
    menuCountText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    menuDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderHairline,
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
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    subTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    manageEmptyText: {
      fontSize: 13.5,
      color: colors.inkMuted,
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
      borderBottomColor: colors.borderHairline,
    },
    manageRowLabel: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: '600',
      color: colors.inkPrimary,
    },
    restoreBtn: {
      backgroundColor: colors.brandSoft,
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 12,
    },
    restoreBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandPrimary,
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
      backgroundColor: colors.luxurySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    safetyTipTextCol: {
      flex: 1,
    },
    safetyTipTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    safetyTipDesc: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.inkMuted,
      marginTop: 2,
    },
    safetyCloseBtn: {
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.pill,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    safetyCloseText: {
      color: colors.brandForeground,
      fontSize: 14,
      fontWeight: '700',
    },
    enquiryStatusPill: {
      borderRadius: 9,
      paddingHorizontal: 7,
      paddingVertical: 2.5,
      borderWidth: 1,
    },
    enquiryStatusText: {
      fontSize: 10.5,
      fontWeight: '700',
    },
  });
