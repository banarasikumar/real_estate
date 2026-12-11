import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  Alert,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatDayMonth, type AppNotification, type NotificationType } from '@repo/api';
import { useNotification } from '../../context/NotificationContext';
import { jumpToTabSync } from '../../utils/navigation';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { ShadowTokens, ThemePalette } from '../../theme/tokens';
import { formatINRCompact } from '../../utils/currency';

type FilterType = 'ALL' | 'MATCHES' | 'PRICE_DROPS' | 'TOURS_ENQUIRIES' | 'SYSTEM';
type TimeGroup = 'Today' | 'Yesterday' | 'Earlier This Week' | 'Older';

interface FilterOption {
  id: FilterType;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

const FILTER_OPTIONS: FilterOption[] = [
  { id: 'ALL', label: 'All' },
  { id: 'MATCHES', label: 'Matches', icon: 'sparkles' },
  { id: 'PRICE_DROPS', label: 'Price Drops', icon: 'trending-down' },
  { id: 'TOURS_ENQUIRIES', label: 'Tours & Enquiries', icon: 'home' },
  { id: 'SYSTEM', label: 'System', icon: 'notifications' },
];

function getCategoryConfig(type: NotificationType, colors: ThemePalette) {
  switch (type) {
    case 'NEW_MATCH':
      return {
        label: 'New Match',
        icon: 'sparkles' as const,
        bgColor: colors.brandSoft,
        iconColor: colors.brandPrimary,
        badgeBg: colors.brandSoft,
        badgeText: colors.brandPrimary,
      };
    case 'PRICE_DROP':
      return {
        label: 'Price Drop',
        icon: 'trending-down' as const,
        bgColor: colors.dangerSoft,
        iconColor: colors.danger,
        badgeBg: colors.dangerSoft,
        badgeText: colors.danger,
      };
    case 'TOUR_REQUEST':
      return {
        label: 'Tour Confirmed',
        icon: 'calendar' as const,
        bgColor: colors.luxurySoft,
        iconColor: colors.luxuryAccent,
        badgeBg: colors.luxurySoft,
        badgeText: colors.luxuryAccent,
      };
    case 'MESSAGE':
      return {
        label: 'Direct Message',
        icon: 'chatbubble-ellipses' as const,
        bgColor: colors.brandSoft,
        iconColor: colors.brandPrimary,
        badgeBg: colors.brandSoft,
        badgeText: colors.brandPrimary,
      };
    case 'SYSTEM':
    default:
      return {
        label: 'System Alert',
        icon: 'notifications' as const,
        bgColor: colors.surfaceSubtle,
        iconColor: colors.inkSecondary,
        badgeBg: colors.surfaceSubtle,
        badgeText: colors.inkSecondary,
      };
  }
}

function getRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const diffMs = Date.now() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDayMonth(dateString);
}

function getTimeGroup(dateString: string): TimeGroup {
  const date = new Date(dateString);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
  const startOfWeek = new Date(startOfToday.getTime() - 6 * 86400000);

  if (date >= startOfToday) return 'Today';
  if (date >= startOfYesterday) return 'Yesterday';
  if (date >= startOfWeek) return 'Earlier This Week';
  return 'Older';
}

export interface AlertsFeedSectionProps {
  embedded?: boolean;
  topInsetPadding?: number;
  bottomInsetPadding?: number;
  headerSlot?: React.ReactNode;
  scrollViewRef?: any;
  onScroll?: any;
}

export const AlertsFeedSection: React.FC<AlertsFeedSectionProps> = ({
  embedded = false,
  topInsetPadding = 0,
  bottomInsetPadding = 40,
  headerSlot,
  scrollViewRef,
  onScroll,
}) => {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const router = useRouter();
  const navigation = useNavigation();
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,
    clearAllNotifications,
    restoreDemoNotifications,
    refreshNotifications,
    isLoadingNotifications,
  } = useNotification();

  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshNotifications();
    setRefreshing(false);
  }, [refreshNotifications]);

  const filterCounts = useMemo(() => {
    const counts: Record<FilterType, number> = {
      ALL: notifications.length,
      MATCHES: 0,
      PRICE_DROPS: 0,
      TOURS_ENQUIRIES: 0,
      SYSTEM: 0,
    };

    for (const notif of notifications) {
      if (notif.type === 'NEW_MATCH') counts.MATCHES++;
      else if (notif.type === 'PRICE_DROP') counts.PRICE_DROPS++;
      else if (notif.type === 'TOUR_REQUEST' || notif.type === 'MESSAGE')
        counts.TOURS_ENQUIRIES++;
      else if (notif.type === 'SYSTEM') counts.SYSTEM++;
    }

    return counts;
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notif) => {
      if (activeFilter === 'ALL') return true;
      if (activeFilter === 'MATCHES') return notif.type === 'NEW_MATCH';
      if (activeFilter === 'PRICE_DROPS') return notif.type === 'PRICE_DROP';
      if (activeFilter === 'TOURS_ENQUIRIES')
        return notif.type === 'TOUR_REQUEST' || notif.type === 'MESSAGE';
      if (activeFilter === 'SYSTEM') return notif.type === 'SYSTEM';
      return true;
    });
  }, [notifications, activeFilter]);

  const groupedNotifications = useMemo(() => {
    const groupOrder: TimeGroup[] = ['Today', 'Yesterday', 'Earlier This Week', 'Older'];
    const buckets: Record<TimeGroup, AppNotification[]> = {
      Today: [],
      Yesterday: [],
      'Earlier This Week': [],
      Older: [],
    };

    for (const notif of filteredNotifications) {
      const g = getTimeGroup(notif.created_at);
      buckets[g].push(notif);
    }

    return groupOrder
      .filter((g) => buckets[g].length > 0)
      .map((g) => ({
        group: g,
        items: buckets[g],
      }));
  }, [filteredNotifications]);

  const handlePressNotification = async (notification: AppNotification) => {
    if (!notification.is_read) {
      await markNotificationAsRead(notification.id);
    }

    const propId = notification.property_id || notification.property?.id;
    if (propId) {
      router.push(`/property/${propId}` as any);
      return;
    }

    if (notification.type === 'NEW_MATCH' || notification.saved_search_id) {
      jumpToTabSync(navigation, router, 'foryou');
      return;
    }

    if (notification.type === 'TOUR_REQUEST' || notification.type === 'MESSAGE') {
      jumpToTabSync(navigation, router, 'messages');
      return;
    }

    jumpToTabSync(navigation, router, 'index');
  };

  const handleConfirmClearAll = () => {
    Alert.alert(
      'Clear All Notifications',
      'Are you sure you want to dismiss all notifications? You can restore sample luxury notifications anytime.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => clearAllNotifications(),
        },
      ]
    );
  };

  return (
    <Animated.ScrollView
      ref={scrollViewRef}
      style={styles.scrollArea}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={{
        paddingTop: topInsetPadding,
        paddingBottom: bottomInsetPadding,
      }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing || isLoadingNotifications}
          onRefresh={onRefresh}
          tintColor={colors.brandPrimary}
          colors={[colors.brandPrimary]}
          progressViewOffset={topInsetPadding}
        />
      }
    >
      {headerSlot}

      {/* Inline Actions Bar when Embedded in Inbox */}
      {embedded && notifications.length > 0 ? (
        <View style={styles.embeddedActionsBar}>
          <Text style={styles.embeddedCountLabel}>
            {unreadNotificationsCount > 0
              ? `${unreadNotificationsCount} unread alerts`
              : 'All alerts read'}
          </Text>
          <View style={styles.embeddedActionsRight}>
            {unreadNotificationsCount > 0 ? (
              <TouchableOpacity
                style={styles.markAllButton}
                onPress={() => markAllNotificationsAsRead()}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="checkmark-done"
                  size={15}
                  color={colors.brandPrimary}
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.markAllText}>Mark Read</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.clearAllButton}
              onPress={handleConfirmClearAll}
              activeOpacity={0.75}
              accessibilityLabel="Clear all notifications"
            >
              <Ionicons name="trash-outline" size={17} color={colors.inkSecondary} />
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Filter Pills */}
      <View style={[styles.filterBarContainer, embedded && styles.filterBarEmbedded]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollContent}
        >
          {FILTER_OPTIONS.map((opt) => {
            const isActive = activeFilter === opt.id;
            const count = filterCounts[opt.id];

            return (
              <TouchableOpacity
                key={opt.id}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setActiveFilter(opt.id)}
                activeOpacity={0.82}
              >
                {opt.icon && (
                  <Ionicons
                    name={opt.icon}
                    size={13}
                    color={isActive ? colors.canvas : colors.inkSecondary}
                    style={{ marginRight: 5 }}
                  />
                )}
                <Text style={[styles.filterPillText, isActive && styles.filterPillTextActive]}>
                  {opt.label}
                </Text>
                {count > 0 && (
                  <View
                    style={[styles.filterCountBadge, isActive && styles.filterCountBadgeActive]}
                  >
                    <Text
                      style={[
                        styles.filterCountBadgeText,
                        isActive && styles.filterCountBadgeTextActive,
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.feedContent}>
        {notifications.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <View style={styles.celebrateGlowRing}>
              <View style={styles.celebrateIconCircle}>
                <Ionicons name="checkmark-done" size={44} color={colors.success} />
              </View>
            </View>
            <Text style={styles.emptyTitle}>You&apos;re All Caught Up</Text>
            <Text style={styles.emptySubtitle}>
              No new alerts or price drops right now. Explore luxury residences across Mumbai,
              Bengaluru, Delhi NCR, and Goa.
            </Text>
            <TouchableOpacity
              style={styles.explorePrimaryButton}
              onPress={() => jumpToTabSync(navigation, router, 'index')}
              activeOpacity={0.88}
            >
              <Ionicons
                name="compass-outline"
                size={19}
                color={colors.brandForeground}
                style={{ marginRight: 8 }}
              />
              <Text style={styles.explorePrimaryText}>Explore Homes</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.restoreSecondaryButton}
              onPress={restoreDemoNotifications}
              activeOpacity={0.8}
            >
              <Ionicons
                name="refresh"
                size={15}
                color={colors.inkSecondary}
                style={{ marginRight: 6 }}
              />
              <Text style={styles.restoreSecondaryText}>Reset Demo Notifications</Text>
            </TouchableOpacity>
          </View>
        ) : filteredNotifications.length === 0 ? (
          <View style={styles.filterEmptyContainer}>
            <View style={styles.filterEmptyIconWrap}>
              <Ionicons name="sparkles-outline" size={36} color={colors.inkMuted} />
            </View>
            <Text style={styles.filterEmptyTitle}>No Notifications in This Filter</Text>
            <Text style={styles.filterEmptySubtitle}>
              You have no active alerts matching this criteria right now.
            </Text>
            <TouchableOpacity
              style={styles.viewAllFilterButton}
              onPress={() => setActiveFilter('ALL')}
              activeOpacity={0.85}
            >
              <Text style={styles.viewAllFilterText}>View All Notifications</Text>
            </TouchableOpacity>
          </View>
        ) : (
          groupedNotifications.map((section) => (
            <View key={section.group} style={styles.groupSection}>
              <View style={styles.groupHeaderRow}>
                <Text style={styles.groupHeaderTitle}>{section.group}</Text>
                <View style={styles.groupCountPill}>
                  <Text style={styles.groupCountText}>{section.items.length}</Text>
                </View>
              </View>

              <View style={styles.cardList}>
                {section.items.map((notification) => {
                  const cfg = getCategoryConfig(notification.type, colors);
                  const isUnread = !notification.is_read;
                  const property = notification.property;
                  const propertyImage =
                    property?.property_media?.[0]?.url ||
                    (property as any)?.imageUrl ||
                    (property as any)?.thumbnailUrl;

                  return (
                    <TouchableOpacity
                      key={notification.id}
                      style={[styles.cardContainer, isUnread && styles.cardContainerUnread]}
                      onPress={() => handlePressNotification(notification)}
                      activeOpacity={0.92}
                    >
                      <View style={styles.cardHeaderRow}>
                        <View style={[styles.squircleIcon, { backgroundColor: cfg.bgColor }]}>
                          <Ionicons name={cfg.icon} size={20} color={cfg.iconColor} />
                        </View>

                        <View style={styles.cardHeaderTextCol}>
                          <View style={styles.cardTagRow}>
                            <View style={[styles.categoryBadge, { backgroundColor: cfg.badgeBg }]}>
                              <Text style={[styles.categoryBadgeText, { color: cfg.badgeText }]}>
                                {cfg.label}
                              </Text>
                            </View>
                            <Text style={styles.timeAgoText}>
                              {getRelativeTime(notification.created_at)}
                            </Text>
                            {isUnread && (
                              <View style={styles.unreadPipContainer}>
                                <View style={styles.unreadPip} />
                              </View>
                            )}
                          </View>

                          <Text
                            style={[
                              styles.notificationTitle,
                              isUnread && styles.notificationTitleUnread,
                            ]}
                            numberOfLines={2}
                          >
                            {notification.title}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={styles.cardDismissButton}
                          onPress={() => deleteNotification(notification.id)}
                          activeOpacity={0.7}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="close" size={16} color={colors.inkMuted} />
                        </TouchableOpacity>
                      </View>

                      {notification.body ? (
                        <Text style={styles.notificationBody} numberOfLines={3}>
                          {notification.body}
                        </Text>
                      ) : null}

                      {property && (
                        <View style={styles.propertyPreviewCard}>
                          {propertyImage ? (
                            <Image
                              source={{ uri: propertyImage }}
                              style={styles.propertyPreviewImage}
                              fadeDuration={0}
                            />
                          ) : (
                            <View
                              style={[
                                styles.propertyPreviewImage,
                                styles.propertyImageFallback,
                              ]}
                            >
                              <Ionicons name="home" size={22} color={colors.inkMuted} />
                            </View>
                          )}

                          <View style={styles.propertyPreviewDetails}>
                            <Text style={styles.propertyPreviewTitle} numberOfLines={1}>
                              {property.title}
                            </Text>
                            <View style={styles.propertyPriceRow}>
                              <Text style={styles.propertyPreviewPrice}>
                                {formatINRCompact(property.price, property.list_type)}
                              </Text>
                              {property.address && (
                                <Text style={styles.propertyPreviewAddress} numberOfLines={1}>
                                  {' · ' +
                                    (property.address.split(',')[1] || property.address).trim()}
                                </Text>
                              )}
                            </View>
                          </View>

                          <View style={styles.viewHomeAction}>
                            <Text style={styles.viewHomeActionText}>View Home</Text>
                            <Ionicons
                              name="chevron-forward"
                              size={13}
                              color={colors.brandPrimary}
                            />
                          </View>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </View>
    </Animated.ScrollView>
  );
};

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    scrollArea: {
      flex: 1,
    },
    embeddedActionsBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginBottom: 8,
    },
    embeddedCountLabel: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkMuted,
    },
    embeddedActionsRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    markAllButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      paddingHorizontal: 10,
      paddingVertical: 5.5,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    markAllText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.brandPrimary,
    },
    clearAllButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: 'center',
      alignItems: 'center',
    },
    filterBarContainer: {
      backgroundColor: colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
    },
    filterBarEmbedded: {
      backgroundColor: 'transparent',
      borderBottomWidth: 0,
    },
    filterScrollContent: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      flexDirection: 'row',
      gap: 8,
    },
    filterPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceSubtle,
      paddingVertical: 7,
      paddingHorizontal: 13,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    filterPillActive: {
      backgroundColor: colors.inkPrimary,
      borderColor: colors.inkPrimary,
      ...shadows.floating,
      shadowOpacity: isDark ? 0.25 : 0.12,
      shadowRadius: 4,
      elevation: 2,
    },
    filterPillText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    filterPillTextActive: {
      color: colors.canvas,
      fontWeight: '700',
    },
    filterCountBadge: {
      backgroundColor: colors.borderHairline,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 10,
      marginLeft: 6,
    },
    filterCountBadgeActive: {
      backgroundColor: colors.brandPrimary,
    },
    filterCountBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.inkSecondary,
    },
    filterCountBadgeTextActive: {
      color: colors.brandForeground,
    },
    feedContent: {
      paddingHorizontal: 16,
      paddingTop: 10,
      width: '100%',
      maxWidth: 640,
      alignSelf: 'center',
    },
    groupSection: {
      marginBottom: 20,
    },
    groupHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
      paddingHorizontal: 4,
    },
    groupHeaderTitle: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.inkMuted,
      letterSpacing: 0.8,
      textTransform: 'uppercase',
    },
    groupCountPill: {
      backgroundColor: colors.surfaceSubtle,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 10,
    },
    groupCountText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.inkSecondary,
    },
    cardList: {
      gap: 12,
    },
    cardContainer: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      ...shadows.card,
    },
    cardContainerUnread: {
      borderColor: colors.brandBorder,
      backgroundColor: colors.surface,
      ...shadows.floating,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    squircleIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    cardHeaderTextCol: {
      flex: 1,
      paddingRight: 4,
    },
    cardTagRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 4,
    },
    categoryBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
      marginRight: 8,
    },
    categoryBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    timeAgoText: {
      fontSize: 11,
      color: colors.inkMuted,
      fontWeight: '500',
    },
    unreadPipContainer: {
      marginLeft: 8,
    },
    unreadPip: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.brandPrimary,
    },
    cardDismissButton: {
      padding: 4,
    },
    notificationTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.inkSecondary,
      lineHeight: 20,
    },
    notificationTitleUnread: {
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    notificationBody: {
      fontSize: 13,
      color: colors.inkMuted,
      lineHeight: 18,
      marginTop: 8,
      paddingLeft: 56,
    },
    propertyPreviewCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 14,
      padding: 8,
      marginTop: 10,
      marginLeft: 56,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    propertyPreviewImage: {
      width: 48,
      height: 48,
      borderRadius: 10,
      backgroundColor: colors.borderHairline,
    },
    propertyImageFallback: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    propertyPreviewDetails: {
      flex: 1,
      marginLeft: 10,
      marginRight: 6,
    },
    propertyPreviewTitle: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkPrimary,
      marginBottom: 2,
    },
    propertyPriceRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    propertyPreviewPrice: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    propertyPreviewAddress: {
      fontSize: 11,
      color: colors.inkMuted,
      flexShrink: 1,
    },
    viewHomeAction: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 6,
    },
    viewHomeActionText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.brandPrimary,
      marginRight: 2,
    },
    emptyStateContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 56,
      paddingHorizontal: 28,
    },
    celebrateGlowRing: {
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: colors.brandSoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    celebrateIconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
    },
    emptyTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 8,
      textAlign: 'center',
    },
    emptySubtitle: {
      fontSize: 14,
      color: colors.inkSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 28,
    },
    explorePrimaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandPrimary,
      paddingVertical: 13,
      paddingHorizontal: 26,
      borderRadius: 24,
      marginBottom: 14,
      ...shadows.floating,
    },
    explorePrimaryText: {
      color: colors.brandForeground,
      fontSize: 15,
      fontWeight: '700',
    },
    restoreSecondaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 16,
    },
    restoreSecondaryText: {
      fontSize: 13,
      color: colors.inkSecondary,
      fontWeight: '600',
    },
    filterEmptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 48,
      paddingHorizontal: 32,
    },
    filterEmptyIconWrap: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 16,
    },
    filterEmptyTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 6,
      textAlign: 'center',
    },
    filterEmptySubtitle: {
      fontSize: 13,
      color: colors.inkSecondary,
      textAlign: 'center',
      lineHeight: 18,
      marginBottom: 20,
    },
    viewAllFilterButton: {
      backgroundColor: colors.surface,
      paddingVertical: 10,
      paddingHorizontal: 18,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    viewAllFilterText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkPrimary,
    },
  });
