import React, { useEffect, useState, useCallback, useMemo, useRef, type ComponentRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Share,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Polygon } from 'react-native-svg';
import { useAuth, getSavedProperties, toggleSavedProperty } from '@repo/api';
import { savedSearchesStore, type SavedSearchItem } from '../../services/savedSearchesStore';
import { MobileSaveSearchModal } from '../../components/MobileSaveSearchModal';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';
import { SavedSkeleton } from '../../components/navigation/TabSkeletons';
import {
  FloatingCollapsibleHeader,
  HEADER_EXPANDED_HEIGHT,
} from '../../components/ui/FloatingCollapsibleHeader';
import {
  AnimatedSegmentedControl,
  type SegmentedOption,
} from '../../components/ui/AnimatedSegmentedControl';
import { TactilePressable } from '../../components/ui/TactilePressable';
import { SpringHeartButton } from '../../components/ui/SpringHeartButton';
import {
  SwipeableCardPhotoCarousel,
  extractCardPhotos,
} from '../../components/ui/SwipeableCardPhotoCarousel';
import { RADII, SPRINGS, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  formatINRCompact,
  formatINRFull,
  formatINRPerSqft,
} from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { jumpToTabSync, openPropertyInstant } from '../../utils/navigation';

interface SavedPropertyItem {
  id: string;
  title: string;
  price: number;
  prop_type?: string;
  list_type?: string;
  bedrooms?: number;
  bathrooms?: number;
  area_sqft?: number;
  address?: string;
  city?: string;
  property_media?: { url: string }[];
  statusBadge?: {
    type: 'price_drop' | 'new' | 'contract';
    label: string;
    sublabel?: string;
  };
}

const LUXURY_SAVED_HOMES: SavedPropertyItem[] = [
  {
    id: 'mum-2',
    title: 'Lodha Park · 3 BHK Horizon Suite',
    price: 32000000,
    prop_type: 'APARTMENT',
    list_type: 'SALE',
    bedrooms: 3,
    bathrooms: 3,
    area_sqft: 1850,
    address: 'Lodha Park, Worli, Mumbai',
    city: 'Mumbai',
    property_media: [
      { url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900&q=85' },
    ],
    statusBadge: {
      type: 'price_drop',
      label: 'Price Reduced',
      sublabel: '-₹15 L',
    },
  },
  {
    id: 'blr-1',
    title: 'Prestige Golfshire Designer Villa',
    price: 48000000,
    prop_type: 'VILLA',
    list_type: 'SALE',
    bedrooms: 4,
    bathrooms: 5,
    area_sqft: 4500,
    address: 'Nandi Hills Road, Devanahalli, Bangalore',
    city: 'Bangalore',
    property_media: [
      { url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900&q=85' },
    ],
    statusBadge: {
      type: 'new',
      label: 'New to Market',
    },
  },
  {
    id: 'goa-1',
    title: 'Assagao Heritage Sanctuary Villa',
    price: 150000,
    prop_type: 'VILLA',
    list_type: 'RENT',
    bedrooms: 4,
    bathrooms: 4,
    area_sqft: 3800,
    address: 'Badem Road, Assagao, North Goa',
    city: 'Goa',
    property_media: [
      { url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900&q=85' },
    ],
    statusBadge: {
      type: 'contract',
      label: 'Under Contract',
    },
  },
];

type MainTab = 'homes' | 'searches';
type FilterType = 'ALL' | 'SALE' | 'RENT';
type SortMode = 'RECENT' | 'PRICE_ASC' | 'PRICE_DESC';

const SORT_LABELS: Record<SortMode, string> = {
  RECENT: 'Sort: Recent',
  PRICE_ASC: 'Sort: Low',
  PRICE_DESC: 'Sort: High',
};

function formatSavedTime(dateStr?: string): string {
  if (!dateStr) return 'Saved recently';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return 'Saved just now';
  if (diffHours < 24) return `Saved ${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Saved yesterday';
  if (diffDays < 30) return `Saved ${diffDays}d ago`;
  return `Saved ${new Date(dateStr).toLocaleDateString('en-IN')}`;
}

function formatPriceRangeLabel(range?: string): string {
  switch (range) {
    case 'above_3cr':
      return '₹3 Cr+';
    case '1cr_3cr':
      return '₹1–3 Cr';
    case 'under_1cr':
      return 'Under ₹1 Cr';
    default:
      return 'Price Filtered';
  }
}

const SavedPortalScreenContent = React.memo(function SavedPortalScreenContent() {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<MainTab>('homes');
  const [homeSubFilter, setHomeSubFilter] = useState<FilterType>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('RECENT');

  const [savedHomes, setSavedHomes] = useState<SavedPropertyItem[]>(LUXURY_SAVED_HOMES);
  const [loading, setLoading] = useState<boolean>(Boolean(user?.id));
  const [refreshing, setRefreshing] = useState(false);

  const [undoToast, setUndoToast] = useState<{ property: SavedPropertyItem } | null>(null);
  const undoTranslateY = useSharedValue(120);
  const undoOpacity = useSharedValue(0);
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>(() =>
    savedSearchesStore.getSearches()
  );
  const [editingSearchId, setEditingSearchId] = useState<string | null>(null);

  const scrollViewRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollY = useSharedValue(0);

  useEffect(() => {
    return () => {
      cancelAnimation(scrollY);
      cancelAnimation(undoTranslateY);
      cancelAnimation(undoOpacity);
      if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current);
      if (undoDismissTimerRef.current) clearTimeout(undoDismissTimerRef.current);
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
    };
  }, [scrollY, undoTranslateY, undoOpacity]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const undoBannerStyle = useAnimatedStyle(() => ({
    opacity: undoOpacity.value,
    transform: [{ translateY: undoTranslateY.value }],
  }));

  useEffect(() => {
    const unsubscribe = savedSearchesStore.subscribe((searches) => {
      setSavedSearches(searches);
    });
    savedSearchesStore.syncWithRemote(user?.id);
    return () => unsubscribe();
  }, [user?.id]);

  const fetchHomes = useCallback(async () => {
    try {
      if (user?.id) {
        const data = await getSavedProperties(user.id);
        if (data && data.length > 0) {
          const enhanced = data.map((item: any, idx: number) => ({
            ...item,
            statusBadge:
              item.statusBadge ||
              (idx === 0
                ? { type: 'price_drop', label: 'Price Reduced', sublabel: '-₹5 L' }
                : idx === 1
                  ? { type: 'new', label: 'New Listing' }
                  : undefined),
          }));
          setSavedHomes(enhanced as SavedPropertyItem[]);
          return;
        }
      }
      setSavedHomes(LUXURY_SAVED_HOMES);
    } catch (error) {
      console.warn('[Saved] Error fetching saved properties:', error);
      setSavedHomes(LUXURY_SAVED_HOMES);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchHomes();
  }, [fetchHomes]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchHomes();
    savedSearchesStore.syncWithRemote(user?.id);
  }, [fetchHomes, user?.id]);

  const handleOpenProperty = useCallback(
    (item: SavedPropertyItem) => {
      if (!item?.id || navLockRef.current) return;
      navLockRef.current = true;
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
      navLockTimerRef.current = setTimeout(() => {
        navLockRef.current = false;
        navLockTimerRef.current = null;
      }, 450);

      openPropertyInstant(navigation, router, item);
    },
    [navigation, router]
  );

  const handleGoToMap = useCallback(() => {
    triggerSelectionHaptic();
    jumpToTabSync(navigation, router, 'index');
  }, [navigation, router]);

  const handleScrollToTop = useCallback(() => {
    triggerSelectionHaptic();
    (scrollViewRef.current as any)?.scrollTo?.({ y: 0, animated: true });
  }, []);

  const handleTabSwitch = useCallback(
    (nextKey: string) => {
      const nextTab = nextKey as MainTab;
      if (nextTab === activeTab) return;
      setActiveTab(nextTab);
      if (scrollY.value > 0) {
        (scrollViewRef.current as any)?.scrollTo?.({ y: 0, animated: true });
      }
    },
    [activeTab, scrollY]
  );

  const handleCycleSort = useCallback(() => {
    triggerSelectionHaptic();
    setSortMode((prev) =>
      prev === 'RECENT' ? 'PRICE_ASC' : prev === 'PRICE_ASC' ? 'PRICE_DESC' : 'RECENT'
    );
  }, []);

  const handleRemoveHome = useCallback(
    (property: SavedPropertyItem) => {
      setSavedHomes((prev) => prev.filter((p) => p.id !== property.id));

      if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current);
      if (undoDismissTimerRef.current) clearTimeout(undoDismissTimerRef.current);
      setUndoToast({ property });

      undoTranslateY.value = 120;
      undoOpacity.value = 0;
      undoTranslateY.value = withSpring(0, SPRINGS.snappy);
      undoOpacity.value = withTiming(1, { duration: 180 });

      undoTimeoutRef.current = setTimeout(() => {
        undoTranslateY.value = withTiming(120, { duration: 220 });
        undoOpacity.value = withTiming(0, { duration: 180 });
        undoDismissTimerRef.current = setTimeout(() => setUndoToast(null), 230);

        if (user?.id) {
          toggleSavedProperty(user.id, property.id).catch(console.warn);
        }
      }, 4500);
    },
    [undoTranslateY, undoOpacity, user?.id]
  );

  const handleUndoRemove = useCallback(() => {
    if (!undoToast) return;
    triggerSelectionHaptic();
    const restored = undoToast.property;
    setSavedHomes((prev) =>
      prev.some((p) => p.id === restored.id) ? prev : [restored, ...prev]
    );

    if (undoTimeoutRef.current) {
      clearTimeout(undoTimeoutRef.current);
      undoTimeoutRef.current = null;
    }
    if (undoDismissTimerRef.current) {
      clearTimeout(undoDismissTimerRef.current);
      undoDismissTimerRef.current = null;
    }

    undoTranslateY.value = withTiming(120, { duration: 180 });
    undoOpacity.value = withTiming(0, { duration: 150 });
    undoDismissTimerRef.current = setTimeout(() => setUndoToast(null), 190);
  }, [undoToast, undoTranslateY, undoOpacity]);

  const handleShareProperty = useCallback(async (item: SavedPropertyItem) => {
    triggerSelectionHaptic();
    try {
      const priceStr = formatINRFull(item.price, item.list_type);
      await Share.share({
        title: item.title,
        message: `Check out this residence: ${item.title} (${priceStr}) at ${item.address || 'prime location'}.`,
        url: item.property_media?.[0]?.url,
      });
    } catch (e) {
      console.warn('[Saved] Share error:', e);
    }
  }, []);

  const handleRunSearchOnMap = useCallback(
    (search: SavedSearchItem) => {
      triggerSelectionHaptic();
      savedSearchesStore.triggerRunOnMap(search);
      jumpToTabSync(navigation, router, 'index');
    },
    [navigation, router]
  );

  const filteredAndSortedHomes = useMemo(() => {
    const filtered = savedHomes.filter((item) => {
      if (homeSubFilter === 'ALL') return true;
      return item.list_type === homeSubFilter;
    });

    if (sortMode === 'PRICE_ASC') {
      return [...filtered].sort((a, b) => (a.price || 0) - (b.price || 0));
    }
    if (sortMode === 'PRICE_DESC') {
      return [...filtered].sort((a, b) => (b.price || 0) - (a.price || 0));
    }
    return filtered;
  }, [savedHomes, homeSubFilter, sortMode]);

  const cardWidth = Math.min(Math.max(windowWidth - 32, 280), 600);

  const segmentedOptions: readonly SegmentedOption[] = useMemo(
    () => [
      {
        key: 'homes',
        label: 'Homes',
        icon: 'heart',
        count: savedHomes.length,
      },
      {
        key: 'searches',
        label: 'Searches',
        icon: 'notifications',
        count: savedSearches.length,
      },
    ],
    [savedHomes.length, savedSearches.length]
  );

  const mapPill = useMemo(
    () => (
      <TactilePressable
        onPress={handleGoToMap}
        scaleTo={0.95}
        accessibilityLabel="Explore on Map"
        style={styles.mapHeaderPill}
      >
        <Ionicons
          name="map-outline"
          size={14}
          color={colors.inkPrimary}
          style={{ marginRight: 5 }}
        />
        <Text style={styles.mapHeaderText}>Map</Text>
      </TactilePressable>
    ),
    [handleGoToMap, styles, colors.inkPrimary]
  );

  const renderHomeCard = (item: SavedPropertyItem) => {
    const photos = extractCardPhotos(item, 5);
    const isRent = item.list_type === 'RENT';
    const compactPrice = formatINRCompact(item.price, item.list_type);
    const pricePerSqft = formatINRPerSqft(item.price, item.area_sqft, item.list_type);

    const badge = item.statusBadge;
    const badgeBg =
      badge?.type === 'price_drop'
        ? 'rgba(185, 28, 28, 0.92)'
        : badge?.type === 'new'
          ? 'rgba(13, 110, 122, 0.92)'
          : 'rgba(148, 101, 38, 0.92)';

    const scanParts: string[] = [];
    if (item.bedrooms) scanParts.push(`${item.bedrooms} bd`);
    if (item.bathrooms) scanParts.push(`${item.bathrooms} ba`);
    if (item.area_sqft) scanParts.push(`${item.area_sqft.toLocaleString('en-IN')} sqft`);
    if (pricePerSqft) scanParts.push(pricePerSqft);
    const scanLine = scanParts.join(' · ');

    const rightTagLabel = isRent
      ? 'FOR RENT'
      : item.prop_type
        ? item.prop_type.replace('_', ' ')
        : 'FOR SALE';

    return (
      <View key={item.id} style={[styles.luxuryCard, { width: cardWidth }]}>
        <SwipeableCardPhotoCarousel
          photos={photos}
          width={cardWidth - 2}
          height={216}
          borderRadius={0}
          onPressPhoto={() => handleOpenProperty(item)}
          dotsBottomOffset={10}
          topLeftOverlay={
            badge ? (
              <View style={[styles.statusGlassBadge, { backgroundColor: badgeBg }]}>
                <Ionicons
                  name={
                    badge.type === 'price_drop'
                      ? 'trending-down'
                      : badge.type === 'new'
                        ? 'sparkles'
                        : 'time-outline'
                  }
                  size={11.5}
                  color="#ffffff"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.statusGlassText} numberOfLines={1}>
                  {badge.label}
                  {badge.sublabel ? ` ${badge.sublabel}` : ''}
                </Text>
              </View>
            ) : (
              <View style={styles.typeGlassBadge}>
                <Text style={styles.typeGlassText}>
                  {isRent ? 'For Rent' : 'For Sale'}
                </Text>
              </View>
            )
          }
          topRightOverlay={
            <View style={styles.cardTopActions}>
              <TouchableOpacity
                style={styles.shareCircleBtn}
                onPress={() => handleShareProperty(item)}
                activeOpacity={0.82}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Share ${item.title}`}
              >
                <Ionicons name="share-outline" size={16} color="#ffffff" />
              </TouchableOpacity>

              <SpringHeartButton
                isSaved={true}
                onToggle={() => handleRemoveHome(item)}
                variant="glass"
                size={36}
                accessibilityLabel={`Remove ${item.title} from saved`}
              />
            </View>
          }
        />

        <TactilePressable
          swipeSafe
          scaleTo={0.985}
          opacityTo={0.94}
          onPress={() => handleOpenProperty(item)}
          accessibilityLabel={`${item.title}, ${compactPrice}`}
          style={styles.cardBody}
        >
          <View style={styles.priceRow}>
            <Text style={styles.priceMain} numberOfLines={1}>
              {compactPrice}
            </Text>
            <View style={styles.propTypeBadge}>
              <Text style={styles.propTypeText}>{rightTagLabel}</Text>
            </View>
          </View>

          <Text style={styles.propertyTitle} numberOfLines={1}>
            {item.title}
          </Text>

          {item.address ? (
            <View style={styles.addressRow}>
              <Ionicons
                name="location-sharp"
                size={13}
                color={colors.inkMuted}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.addressText} numberOfLines={1}>
                {item.address}
              </Text>
            </View>
          ) : null}

          {scanLine ? (
            <Text style={styles.scanLineText} numberOfLines={1}>
              {scanLine}
            </Text>
          ) : null}
        </TactilePressable>
      </View>
    );
  };

  const renderSearchCard = (item: SavedSearchItem) => {
    const hasPolygon = Boolean(item.polygon && item.polygon.length > 0);
    const filterObj = item.filters || {};
    const freq = item.notification_frequency || 'INSTANT';

    return (
      <View key={item.id} style={styles.searchCard}>
        <View style={styles.searchCardHeader}>
          <View
            style={[
              styles.searchIconWrap,
              hasPolygon && styles.searchIconWrapBoundary,
            ]}
          >
            <Ionicons
              name={hasPolygon ? 'shapes-outline' : 'search'}
              size={18}
              color={hasPolygon ? colors.brandPrimary : colors.inkPrimary}
            />
          </View>

          <View style={styles.searchTitleWrap}>
            <Text style={styles.searchName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.searchDate} numberOfLines={1}>
              {item.query ? `${item.query} · ` : ''}
              {formatSavedTime(item.created_at)}
            </Text>
          </View>

          <TactilePressable
            onPress={() => setEditingSearchId(item.id)}
            hitSlop={8}
            accessibilityLabel={`Edit ${item.name}`}
            style={styles.searchEditBtn}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.inkMuted} />
          </TactilePressable>
        </View>

        <View style={styles.searchPillsRow}>
          {hasPolygon && (
            <View style={styles.boundaryPill}>
              <Svg width={13} height={13} viewBox="0 0 24 24" style={{ marginRight: 4 }}>
                <Polygon
                  points="4,6 18,3 21,17 12,21 3,15"
                  fill={isDark ? 'rgba(56, 186, 200, 0.20)' : 'rgba(13, 110, 122, 0.15)'}
                  stroke={colors.brandPrimary}
                  strokeWidth="2"
                />
              </Svg>
              <Text style={styles.boundaryPillText}>
                Drawn Boundary · {item.polygon!.length} pts
              </Text>
            </View>
          )}

          {filterObj.list_type ? (
            <View style={styles.criteriaPill}>
              <Ionicons
                name="pricetag-outline"
                size={12}
                color={colors.inkSecondary}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.criteriaPillText}>
                {filterObj.list_type === 'RENT' ? 'For Rent' : 'For Sale'}
              </Text>
            </View>
          ) : null}

          {filterObj.prop_type ? (
            <View style={styles.criteriaPill}>
              <Ionicons
                name="business-outline"
                size={12}
                color={colors.inkSecondary}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.criteriaPillText}>{filterObj.prop_type}</Text>
            </View>
          ) : null}

          {filterObj.bedrooms ? (
            <View style={styles.criteriaPill}>
              <Ionicons
                name="bed-outline"
                size={12}
                color={colors.inkSecondary}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.criteriaPillText}>{filterObj.bedrooms}+ Beds</Text>
            </View>
          ) : null}

          {filterObj.priceRange ? (
            <View style={styles.criteriaPill}>
              <Ionicons
                name="cash-outline"
                size={12}
                color={colors.inkSecondary}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.criteriaPillText}>
                {formatPriceRangeLabel(filterObj.priceRange)}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.searchStatusBar}>
          <View style={styles.statusLeftCol}>
            {item.match_count && item.match_count > 0 ? (
              <View style={styles.matchGlowBadge}>
                <Ionicons
                  name="sparkles"
                  size={12}
                  color={colors.brandPrimary}
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.matchGlowText}>
                  {item.match_count} new
                </Text>
              </View>
            ) : null}

            <View style={styles.freqIndicator}>
              <Ionicons
                name={
                  freq === 'DAILY'
                    ? 'calendar-outline'
                    : freq === 'NEVER'
                      ? 'notifications-off-outline'
                      : 'flash'
                }
                size={12.5}
                color={freq === 'NEVER' ? colors.inkSubtle : colors.brandPrimary}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.freqText}>
                {freq === 'DAILY'
                  ? 'Daily Digest'
                  : freq === 'NEVER'
                    ? 'Alerts Muted'
                    : 'Instant Alerts'}
              </Text>
            </View>
          </View>

          <TactilePressable
            haptic="none"
            scaleTo={0.96}
            onPress={() => handleRunSearchOnMap(item)}
            accessibilityLabel={`Run ${item.name} on map`}
            style={styles.runMapButton}
          >
            <Ionicons
              name="map-outline"
              size={14}
              color={colors.brandForeground}
              style={{ marginRight: 5 }}
            />
            <Text style={styles.runMapButtonText}>Run on Map</Text>
          </TactilePressable>
        </View>
      </View>
    );
  };

  if (loading) {
    return <SavedSkeleton />;
  }

  const headerSubtitleText =
    activeTab === 'homes'
      ? `${savedHomes.length} luxury ${savedHomes.length === 1 ? 'residence' : 'residences'} favorited`
      : `${savedSearches.length} active boundary ${savedSearches.length === 1 ? 'alert' : 'alerts'}`;

  return (
    <View style={styles.root}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <FloatingCollapsibleHeader
        scrollY={scrollY}
        title="Saved"
        subtitle={headerSubtitleText}
        rightAction={mapPill}
        onPressCollapsed={handleScrollToTop}
      />

      <Animated.ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + HEADER_EXPANDED_HEIGHT + 4,
            paddingBottom: Math.max(insets.bottom, 16) + 84,
          },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={scrollHandler}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brandPrimary}
            colors={[colors.brandPrimary]}
            progressViewOffset={insets.top + HEADER_EXPANDED_HEIGHT + 4}
          />
        }
      >
        <View style={styles.contentColumn}>
          {/* Persistent Full-Width Segmented Control */}
          <View style={styles.segmentedWrap}>
            <AnimatedSegmentedControl
              options={segmentedOptions}
              selectedKey={activeTab}
              onSelect={handleTabSwitch}
            />
          </View>

          {/* Horizontally Scrollable Filter + Sort Strip */}
          {activeTab === 'homes' && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterStrip}
              contentContainerStyle={styles.filterStripContent}
            >
              {(
                [
                  { id: 'ALL', label: `All (${savedHomes.length})` },
                  { id: 'SALE', label: 'For Sale' },
                  { id: 'RENT', label: 'For Rent' },
                ] as const
              ).map((filter) => {
                const isSelected = homeSubFilter === filter.id;
                return (
                  <TactilePressable
                    key={filter.id}
                    scaleTo={0.96}
                    onPress={() => setHomeSubFilter(filter.id)}
                    style={[
                      styles.subFilterPill,
                      isSelected && styles.subFilterPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.subFilterPillText,
                        isSelected && styles.subFilterPillTextActive,
                      ]}
                    >
                      {filter.label}
                    </Text>
                  </TactilePressable>
                );
              })}

              <View style={styles.filterDivider} />

              <TactilePressable
                haptic="none"
                scaleTo={0.96}
                onPress={handleCycleSort}
                accessibilityLabel={`Sort saved homes, currently ${SORT_LABELS[sortMode]}`}
                style={styles.sortPill}
              >
                <Ionicons
                  name="swap-vertical-outline"
                  size={13}
                  color={colors.inkSecondary}
                  style={{ marginRight: 5 }}
                />
                <Text style={styles.sortPillText}>{SORT_LABELS[sortMode]}</Text>
              </TactilePressable>
            </ScrollView>
          )}

          {/* Active Tab Content */}
          {activeTab === 'homes' ? (
            filteredAndSortedHomes.length > 0 ? (
              <View style={styles.cardsList}>
                {filteredAndSortedHomes.map(renderHomeCard)}
              </View>
            ) : (
              <View style={styles.emptyStateCard}>
                <View style={styles.emptyIconBubble}>
                  <Ionicons name="heart-outline" size={32} color={colors.heartActive} />
                </View>
                <Text style={styles.emptyTitle}>No Saved Homes Yet</Text>
                <Text style={styles.emptySubtitle}>
                  Tap the heart on any residence while exploring the map to track price drops
                  and instant availability.
                </Text>
                <TactilePressable
                  onPress={handleGoToMap}
                  style={styles.emptyActionButton}
                >
                  <Ionicons
                    name="compass-outline"
                    size={17}
                    color={colors.brandForeground}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.emptyActionText}>Explore Homes on Map</Text>
                </TactilePressable>
              </View>
            )
          ) : savedSearches.length > 0 ? (
            <View style={styles.cardsList}>
              {savedSearches.map(renderSearchCard)}
            </View>
          ) : (
            <View style={styles.emptyStateCard}>
              <View style={styles.emptyIconBubble}>
                <Ionicons name="notifications-off-outline" size={32} color={colors.brandPrimary} />
              </View>
              <Text style={styles.emptyTitle}>No Saved Searches</Text>
              <Text style={styles.emptySubtitle}>
                Draw a custom boundary or set your filters on the map, then tap Save Search
                for instant alerts.
              </Text>
              <TactilePressable
                onPress={handleGoToMap}
                style={styles.emptyActionButton}
              >
                <Ionicons
                  name="shapes-outline"
                  size={17}
                  color={colors.brandForeground}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.emptyActionText}>Draw & Save on Map</Text>
              </TactilePressable>
            </View>
          )}
        </View>
      </Animated.ScrollView>

      {/* Reanimated Floating Obsidian Undo Banner */}
      {undoToast && (
        <Animated.View
          style={[
            styles.undoBanner,
            { bottom: Math.max(insets.bottom, 12) + 12 },
            undoBannerStyle,
          ]}
        >
          <View style={styles.undoTextWrap}>
            <Text style={styles.undoTitle} numberOfLines={1}>
              Removed &ldquo;{undoToast.property.title}&rdquo;
            </Text>
          </View>
          <TouchableOpacity
            style={styles.undoButton}
            onPress={handleUndoRemove}
            activeOpacity={0.85}
          >
            <Text style={styles.undoButtonText}>Undo</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Edit Saved Search Modal */}
      {editingSearchId && (
        <MobileSaveSearchModal
          visible={!!editingSearchId}
          onClose={() => setEditingSearchId(null)}
          existingSearchId={editingSearchId}
          onSaved={() => {
            setEditingSearchId(null);
          }}
          onDeleted={() => {
            setEditingSearchId(null);
          }}
        />
      )}
    </View>
  );
});

const SavedPortalScreen = React.memo(
  function SavedPortalScreen() {
    return (
      <LazyTabScreen
        component={SavedPortalScreenContent}
        respectTopInset={true}
        fallback={<SavedSkeleton />}
      />
    );
  },
  () => true
);

export default SavedPortalScreen;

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
      maxWidth: 600,
      alignSelf: 'center',
    },
    mapHeaderPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      ...shadows.floating,
      shadowOpacity: isDark ? 0.25 : 0.05,
      elevation: 2,
    },
    mapHeaderText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },

    segmentedWrap: {
      width: '100%',
      marginBottom: 12,
    },
    filterStrip: {
      marginBottom: 16,
    },
    filterStripContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 2,
    },
    subFilterPill: {
      paddingHorizontal: 13,
      paddingVertical: 7,
      borderRadius: RADII.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    subFilterPillActive: {
      backgroundColor: colors.inkPrimary,
      borderColor: colors.inkPrimary,
    },
    subFilterPillText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    subFilterPillTextActive: {
      color: colors.canvas,
    },
    filterDivider: {
      width: 1,
      height: 18,
      backgroundColor: colors.borderHairline,
      marginHorizontal: 2,
    },
    sortPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    sortPillText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },

    cardsList: {
      width: '100%',
      gap: 16,
    },

    // Saved Home Card
    luxuryCard: {
      backgroundColor: colors.surface,
      borderRadius: RADII.feedCard,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      ...shadows.card,
    },
    typeGlassBadge: {
      backgroundColor: 'rgba(18, 17, 16, 0.72)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    typeGlassText: {
      color: '#ffffff',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.2,
    },
    statusGlassBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      maxWidth: 196,
    },
    statusGlassText: {
      color: '#ffffff',
      fontSize: 11,
      fontWeight: '700',
    },
    cardTopActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    shareCircleBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: 'rgba(18, 17, 16, 0.56)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.28)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardBody: {
      padding: 16,
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
      gap: 10,
    },
    priceMain: {
      fontSize: 21,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.45,
      flexShrink: 1,
    },
    propTypeBadge: {
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: 6,
    },
    propTypeText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.brandPrimary,
      letterSpacing: 0.3,
    },
    propertyTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.inkPrimary,
      letterSpacing: -0.2,
      marginBottom: 4,
    },
    addressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    addressText: {
      flex: 1,
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.inkMuted,
    },
    scanLineText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },

    // Saved Search Card
    searchCard: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: RADII.card,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      padding: 16,
      ...shadows.card,
    },
    searchCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    searchIconWrap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    searchIconWrapBoundary: {
      backgroundColor: colors.brandSoft,
    },
    searchTitleWrap: {
      flex: 1,
      marginRight: 8,
    },
    searchName: {
      fontSize: 15.5,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 2,
    },
    searchDate: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
    },
    searchEditBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.canvas,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchPillsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
      marginBottom: 14,
    },
    boundaryPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 9,
      paddingVertical: 4.5,
      borderRadius: 8,
    },
    boundaryPillText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    criteriaPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.canvas,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 9,
      paddingVertical: 4.5,
      borderRadius: 8,
    },
    criteriaPillText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    searchStatusBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderHairline,
      gap: 10,
    },
    statusLeftCol: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 10,
      flex: 1,
    },
    matchGlowBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 8,
      paddingVertical: 3.5,
      borderRadius: RADII.pill,
    },
    matchGlowText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    freqIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    freqText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.inkMuted,
    },
    runMapButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: RADII.pill,
    },
    runMapButtonText: {
      color: colors.brandForeground,
      fontSize: 12.5,
      fontWeight: '700',
    },

    // Empty State
    emptyStateCard: {
      width: '100%',
      marginTop: 8,
      backgroundColor: colors.surface,
      borderRadius: RADII.feedCard,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      padding: 28,
      alignItems: 'center',
      ...shadows.card,
    },
    emptyIconBubble: {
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
      marginBottom: 20,
    },
    emptyActionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: RADII.pill,
    },
    emptyActionText: {
      color: colors.brandForeground,
      fontSize: 13.5,
      fontWeight: '700',
    },

    // Floating Undo Banner
    undoBanner: {
      position: 'absolute',
      left: 16,
      right: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.executiveBg,
      borderWidth: 1,
      borderColor: isDark ? colors.borderHairline : '#2A393F',
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 12,
      ...shadows.hero,
      zIndex: 40,
    },
    undoTextWrap: {
      flex: 1,
      marginRight: 12,
    },
    undoTitle: {
      color: colors.executiveText,
      fontSize: 13.5,
      fontWeight: '600',
    },
    undoButton: {
      backgroundColor: colors.executiveAccent,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    undoButtonText: {
      color: '#0B1618',
      fontSize: 13,
      fontWeight: '700',
    },
  });
