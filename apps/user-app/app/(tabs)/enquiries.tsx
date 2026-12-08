import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, getUserEnquiries, getOrCreateConversation } from '@repo/api';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';
import { EnquiriesSkeleton } from '../../components/navigation/TabSkeletons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { ShadowTokens, ThemePalette } from '../../theme/tokens';
import { formatINRCompact } from '../../utils/currency';
import { openWarmChat } from '../../services/chatOverlayController';
import { triggerSelectionHaptic } from '../../utils/haptics';

interface EnquiryItem {
  id: string;
  property_id: string;
  user_id?: string;
  owner_id?: string;
  message: string;
  status: 'NEW' | 'READ' | 'RESPONDED' | 'CLOSED';
  created_at: string;
  properties?: {
    id: string;
    title: string;
    price: number;
    list_type?: 'SALE' | 'RENT';
    address?: string | null;
    property_media?: { url: string }[];
  } | null;
}

const STEP_LABELS = ['Submitted', 'Viewed', 'Confirmed', 'Completed'] as const;

const STATUS_TO_STEP_INDEX: Record<EnquiryItem['status'], number> = {
  NEW: 0,
  READ: 1,
  RESPONDED: 2,
  CLOSED: 3,
};

const MOCK_ENQUIRIES: EnquiryItem[] = [
  {
    id: 'enq-1',
    property_id: '1',
    message:
      'Hello, I would like to schedule a private viewing this Saturday around 4 PM. Could you also share the RERA registration & maintenance schedule?',
    status: 'RESPONDED',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    properties: {
      id: '1',
      title: 'Worli Sea Face Sky Penthouse',
      price: 145000000,
      list_type: 'SALE',
      address: 'Worli Sea Face, South Mumbai, MH',
      property_media: [{ url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750' }],
    },
  },
  {
    id: 'enq-2',
    property_id: '2',
    message:
      'Can you share the architectural floor plan PDF and confirm if 3 covered EV parking bays are included with the villa?',
    status: 'READ',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    properties: {
      id: '2',
      title: 'Indiranagar Architectural Pool Villa',
      price: 68000000,
      list_type: 'SALE',
      address: '100 Feet Road, Indiranagar, Bengaluru',
      property_media: [{ url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9' }],
    },
  },
  {
    id: 'enq-3',
    property_id: '3',
    message:
      'Looking for an 11-month corporate lease starting next month. Is the terrace conservatory private and pet-friendly?',
    status: 'NEW',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    properties: {
      id: '3',
      title: 'Bandra West Pali Hill Terrace Residence',
      price: 240000,
      list_type: 'RENT',
      address: 'Pali Hill, Bandra West, Mumbai',
      property_media: [{ url: 'https://images.unsplash.com/photo-1502672260266-1c1cd2cb3668' }],
    },
  },
  {
    id: 'enq-4',
    property_id: '4',
    message:
      'Thank you for arranging the walkthrough and legal title dossier! Our counsel is reviewing the MOU draft now.',
    status: 'CLOSED',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 120).toISOString(),
    properties: {
      id: '4',
      title: 'Assagao Heritage Courtyard Villa',
      price: 49500000,
      list_type: 'SALE',
      address: 'Assagao, North Goa',
      property_media: [{ url: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267' }],
    },
  },
];

type FilterTab = 'ALL' | 'NEW' | 'READ' | 'RESPONDED' | 'CLOSED';

const EnquiryStatusStepper = React.memo<{
  status: EnquiryItem['status'];
  colors: ThemePalette;
  styles: ReturnType<typeof createStyles>;
}>(function EnquiryStatusStepper({ status, colors, styles }) {
  const activeStep = STATUS_TO_STEP_INDEX[status] ?? 0;

  return (
    <View style={styles.stepperContainer}>
      <View style={styles.stepperTrackRow}>
        {STEP_LABELS.map((label, idx) => {
          const isReached = idx <= activeStep;
          const isCurrent = idx === activeStep;
          const hasNext = idx < STEP_LABELS.length - 1;
          const isLineCompleted = idx < activeStep;

          return (
            <React.Fragment key={label}>
              <View style={styles.stepperNodeCol}>
                <View
                  style={[
                    styles.stepperNode,
                    isReached ? styles.stepperNodeReached : styles.stepperNodePending,
                    isCurrent && styles.stepperNodeCurrent,
                  ]}
                >
                  {isReached ? (
                    <Ionicons name="checkmark" size={10} color={colors.brandForeground} />
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.stepperLabel,
                    isReached && styles.stepperLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </View>
              {hasNext && (
                <View
                  style={[
                    styles.stepperRail,
                    isLineCompleted ? styles.stepperRailCompleted : styles.stepperRailPending,
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
});

const EnquiriesScreenContent = React.memo(function EnquiriesScreenContent() {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const router = useRouter();
  const { user } = useAuth();
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<FilterTab>('ALL');
  const [openingChatId, setOpeningChatId] = useState<string | null>(null);

  const fetchEnquiries = useCallback(async () => {
    try {
      if (user?.email || user?.id) {
        const res = await getUserEnquiries(user.email || user.id);
        const data = Array.isArray(res) ? res : res?.data;
        if (data && data.length > 0) {
          setEnquiries(data as EnquiryItem[]);
          return;
        }
      }
      setEnquiries(MOCK_ENQUIRIES);
    } catch (error) {
      setEnquiries(MOCK_ENQUIRIES);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchEnquiries();
  };

  const handleOpenChat = useCallback(
    async (item: EnquiryItem) => {
      triggerSelectionHaptic();
      if (user?.id && item.owner_id) {
        setOpeningChatId(item.id);
        try {
          const res = await getOrCreateConversation(item.property_id, user.id, item.owner_id);
          if (res.success && res.data) {
            openWarmChat(res.data, user.id);
            return;
          }
        } catch {
          // Fall through to Messages tab
        } finally {
          setOpeningChatId(null);
        }
      }
      router.push('/(tabs)/messages');
    },
    [user?.id, router]
  );

  const getStatusBadge = (status: EnquiryItem['status']) => {
    switch (status) {
      case 'NEW':
        return {
          label: 'Submitted',
          bg: colors.brandSoft,
          text: colors.brandPrimary,
          border: colors.brandBorder,
          icon: 'paper-plane-outline' as const,
        };
      case 'READ':
        return {
          label: 'Advisor Viewed',
          bg: colors.luxurySoft,
          text: colors.luxuryAccent,
          border: colors.luxuryBorder,
          icon: 'eye-outline' as const,
        };
      case 'RESPONDED':
        return {
          label: 'Confirmed / Replied',
          bg: colors.successSoft,
          text: colors.success,
          border: colors.successBorder,
          icon: 'checkmark-circle-outline' as const,
        };
      case 'CLOSED':
        return {
          label: 'Completed',
          bg: colors.surfaceSubtle,
          text: colors.inkSecondary,
          border: colors.borderHairline,
          icon: 'archive-outline' as const,
        };
      default:
        return {
          label: status,
          bg: colors.surfaceSubtle,
          text: colors.inkSecondary,
          border: colors.borderHairline,
          icon: 'information-circle-outline' as const,
        };
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffHours / 24);

      if (diffHours < 1) return 'Just now';
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    } catch {
      return dateString;
    }
  };

  const filteredEnquiries = enquiries.filter((item) => {
    if (selectedFilter === 'ALL') return true;
    return item.status === selectedFilter;
  });

  const filterCounts = {
    ALL: enquiries.length,
    NEW: enquiries.filter((e) => e.status === 'NEW').length,
    READ: enquiries.filter((e) => e.status === 'READ').length,
    RESPONDED: enquiries.filter((e) => e.status === 'RESPONDED').length,
    CLOSED: enquiries.filter((e) => e.status === 'CLOSED').length,
  };

  const renderEnquiryCard = ({ item }: { item: EnquiryItem }) => {
    const badge = getStatusBadge(item.status);
    const propertyTitle = item.properties?.title || 'Selected Residence';
    const propertyAddress = item.properties?.address || 'Location on request';
    const propertyPrice = item.properties?.price
      ? formatINRCompact(item.properties.price, item.properties.list_type)
      : 'Price on request';
    const imageUrl =
      item.properties?.property_media?.[0]?.url ||
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750';
    const isOpeningChat = openingChatId === item.id;

    return (
      <View style={styles.card}>
        <TouchableOpacity
          style={styles.propertyHeader}
          activeOpacity={0.75}
          onPress={() => router.push(`/property/${item.property_id}`)}
        >
          <Image source={{ uri: imageUrl }} style={styles.propertyThumb} />
          <View style={styles.propertyHeaderInfo}>
            <Text style={styles.propertyTitle} numberOfLines={1}>
              {propertyTitle}
            </Text>
            <Text style={styles.propertyAddress} numberOfLines={1}>
              {propertyAddress}
            </Text>
            <Text style={styles.propertyPrice}>{propertyPrice}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
        </TouchableOpacity>

        <View style={styles.cardDivider} />

        <View style={styles.messageSection}>
          <View style={styles.messageHeaderRow}>
            <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
              <Ionicons name={badge.icon} size={13} color={badge.text} style={{ marginRight: 4 }} />
              <Text style={[styles.statusText, { color: badge.text }]}>{badge.label}</Text>
            </View>
            <Text style={styles.dateText}>{formatDate(item.created_at)}</Text>
          </View>

          <EnquiryStatusStepper status={item.status} colors={colors} styles={styles} />

          <View style={styles.quoteBox}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={16}
              color={colors.inkMuted}
              style={styles.quoteIcon}
            />
            <Text style={styles.messageBody}>{item.message}</Text>
          </View>

          {item.status === 'RESPONDED' && (
            <View style={styles.responseNotice}>
              <Ionicons
                name="notifications-outline"
                size={15}
                color={colors.success}
                style={{ marginRight: 6 }}
              />
              <Text style={styles.responseNoticeText}>
                Advisor sent a reply in your concierge thread.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.cardFooter}>
          <TouchableOpacity
            style={styles.viewPropButton}
            activeOpacity={0.8}
            onPress={() => router.push(`/property/${item.property_id}`)}
          >
            <Text style={styles.viewPropText}>View Property</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.chatButton}
            activeOpacity={0.85}
            disabled={isOpeningChat}
            onPress={() => handleOpenChat(item)}
          >
            {isOpeningChat ? (
              <ActivityIndicator size="small" color={colors.brandForeground} />
            ) : (
              <>
                <Ionicons
                  name="chatbubble-outline"
                  size={15}
                  color={colors.brandForeground}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.chatButtonText}>Open Chat</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderFilterChip = (key: FilterTab, label: string) => {
    const isSelected = selectedFilter === key;
    const count = filterCounts[key];
    return (
      <TouchableOpacity
        key={key}
        style={[styles.filterChip, isSelected && styles.filterChipActive]}
        activeOpacity={0.82}
        onPress={() => {
          triggerSelectionHaptic();
          setSelectedFilter(key);
        }}
      >
        <Text style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
          {label}
        </Text>
        {count > 0 && (
          <View style={[styles.chipCountBadge, isSelected && styles.chipCountBadgeActive]}>
            <Text style={[styles.chipCountText, isSelected && styles.chipCountTextActive]}>
              {count}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return <EnquiriesSkeleton />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.filterBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[
            { key: 'ALL' as FilterTab, label: 'All' },
            { key: 'NEW' as FilterTab, label: 'Submitted' },
            { key: 'READ' as FilterTab, label: 'Viewed' },
            { key: 'RESPONDED' as FilterTab, label: 'Confirmed' },
            { key: 'CLOSED' as FilterTab, label: 'Completed' },
          ]}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => renderFilterChip(item.key, item.label)}
          contentContainerStyle={styles.filterListContent}
        />
      </View>

      <FlatList
        data={filteredEnquiries}
        keyExtractor={(item) => item.id}
        renderItem={renderEnquiryCard}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brandPrimary}
            colors={[colors.brandPrimary]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="home-outline" size={40} color={colors.inkMuted} />
            </View>
            <Text style={styles.emptyTitle}>No Enquiries Found</Text>
            <Text style={styles.emptySubtitle}>
              {selectedFilter === 'ALL'
                ? "You haven't submitted any property enquiries yet. Browse homes to connect with verified advisors!"
                : `You don't have any enquiries with '${selectedFilter.toLowerCase()}' status.`}
            </Text>
            <TouchableOpacity
              style={styles.browseButton}
              activeOpacity={0.85}
              onPress={() => router.push('/(tabs)')}
            >
              <Text style={styles.browseButtonText}>Explore Homes</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </SafeAreaView>
  );
});

const EnquiriesScreen = React.memo(function EnquiriesScreen() {
  return (
    <LazyTabScreen
      component={EnquiriesScreenContent}
      respectTopInset={false}
      fallback={<EnquiriesSkeleton />}
    />
  );
}, () => true);

export default EnquiriesScreen;

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    filterBar: {
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderHairline,
      paddingVertical: 10,
    },
    filterListContent: {
      paddingHorizontal: 16,
      gap: 8,
    },
    filterChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 20,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    filterChipActive: {
      backgroundColor: colors.inkPrimary,
      borderColor: colors.inkPrimary,
    },
    filterChipText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    filterChipTextActive: {
      color: colors.canvas,
      fontWeight: '700',
    },
    chipCountBadge: {
      marginLeft: 6,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 10,
      backgroundColor: colors.borderHairline,
    },
    chipCountBadgeActive: {
      backgroundColor: colors.brandPrimary,
    },
    chipCountText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.inkSecondary,
    },
    chipCountTextActive: {
      color: colors.brandForeground,
    },
    listContent: {
      padding: 16,
      paddingBottom: 40,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      ...shadows.card,
      overflow: 'hidden',
    },
    propertyHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
    },
    propertyThumb: {
      width: 56,
      height: 56,
      borderRadius: 10,
      backgroundColor: colors.surfaceSubtle,
    },
    propertyHeaderInfo: {
      flex: 1,
      marginLeft: 12,
      marginRight: 8,
    },
    propertyTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 2,
    },
    propertyAddress: {
      fontSize: 12,
      color: colors.inkSecondary,
      marginBottom: 4,
    },
    propertyPrice: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    cardDivider: {
      height: 1,
      backgroundColor: colors.borderHairline,
    },
    messageSection: {
      padding: 14,
    },
    messageHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 12,
      borderWidth: 1,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '600',
    },
    dateText: {
      fontSize: 12,
      color: colors.inkMuted,
      fontWeight: '500',
    },
    stepperContainer: {
      marginBottom: 12,
      paddingVertical: 4,
    },
    stepperTrackRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    stepperNodeCol: {
      alignItems: 'center',
      width: 62,
    },
    stepperNode: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      marginBottom: 4,
    },
    stepperNodeReached: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandPrimary,
    },
    stepperNodePending: {
      backgroundColor: colors.surfaceSubtle,
      borderColor: colors.borderHairline,
    },
    stepperNodeCurrent: {
      shadowColor: isDark ? '#000000' : colors.brandPrimary,
      shadowOpacity: 0.28,
      shadowRadius: 4,
      elevation: 2,
    },
    stepperLabel: {
      fontSize: 10.5,
      fontWeight: '500',
      color: colors.inkMuted,
      textAlign: 'center',
    },
    stepperLabelActive: {
      color: colors.inkPrimary,
      fontWeight: '700',
    },
    stepperRail: {
      flex: 1,
      height: 2,
      marginTop: 8,
      marginHorizontal: -10,
      borderRadius: 1,
    },
    stepperRailCompleted: {
      backgroundColor: colors.brandPrimary,
    },
    stepperRailPending: {
      backgroundColor: colors.borderHairline,
    },
    quoteBox: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 10,
      padding: 12,
      borderLeftWidth: 3,
      borderLeftColor: colors.brandPrimary,
      flexDirection: 'row',
    },
    quoteIcon: {
      marginRight: 8,
      marginTop: 2,
    },
    messageBody: {
      flex: 1,
      fontSize: 13,
      color: colors.inkSecondary,
      lineHeight: 19,
    },
    responseNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.successSoft,
      borderWidth: 1,
      borderColor: colors.successBorder,
      padding: 8,
      borderRadius: 8,
      marginTop: 10,
    },
    responseNoticeText: {
      fontSize: 12,
      color: colors.success,
      fontWeight: '600',
    },
    cardFooter: {
      flexDirection: 'row',
      borderTopWidth: 1,
      borderTopColor: colors.borderHairline,
      padding: 12,
      gap: 10,
      backgroundColor: colors.canvas,
    },
    viewPropButton: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    viewPropText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkPrimary,
    },
    chatButton: {
      flex: 1.2,
      flexDirection: 'row',
      paddingVertical: 10,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.brandPrimary,
    },
    chatButtonText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.brandForeground,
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
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 8,
    },
    emptySubtitle: {
      fontSize: 14,
      color: colors.inkSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 24,
    },
    browseButton: {
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 10,
    },
    browseButtonText: {
      color: colors.brandForeground,
      fontSize: 14,
      fontWeight: '700',
    },
  });
