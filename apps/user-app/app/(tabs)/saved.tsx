import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Share,
  StatusBar,
  useWindowDimensions,
  type ListRenderItemInfo,
} from 'react-native';
import Animated, {
  Easing,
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
import { COLORS, RADII, SHADOWS, SPRINGS } from '../../theme/tokens';
import { formatINRFull, formatINRPerSqft } from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { jumpToTabSync, openPropertyInstant } from '../../utils/navigation';

const AnimatedFlatList = Animated.FlatList;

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
  RECENT: 'Recent',
  PRICE_ASC: 'Price: Low',
  PRICE_DESC: 'Price: High',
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

  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>(() =>
    savedSearchesStore.getSearches()
  );
  const [editingSearchId, setEditingSearchId] = useState<string | null>(null);

  const homesListRef = useRef<any>(null);
  const searchesListRef = useRef<any>(null);
  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollY = useSharedValue(0);

  useEffect(() => {
    return () => {
      cancelAnimation(scrollY);
      cancelAnimation(undoTranslateY);
      cancelAnimation(undoOpacity);
      if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current);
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
    const targetRef = activeTab === 'homes' ? homesListRef : searchesListRef;
    targetRef.current?.scrollToOffset?.({ offset: 0, animated: true });
  }, [activeTab]);

  const handleTabSwitch = useCallback(
    (nextKey: string) => {
      const nextTab = nextKey as MainTab;
      if (nextTab === activeTab) return;
      setActiveTab(nextTab);
      scrollY.value = withTiming(0, { duration: 150, easing: Easing.out(Easing.cubic) });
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
      setUndoToast({ property });

      undoTranslateY.value = 120;
      undoOpacity.value = 0;
      undoTranslateY.value = withSpring(0, SPRINGS.snappy);
      undoOpacity.value = withTiming(1, { duration: 180 });

      undoTimeoutRef.current = setTimeout(() => {
        undoTranslateY.value = withTiming(120, { duration: 220 });
        undoOpacity.value = withTiming(0, { duration: 180 });
        setTimeout(() => setUndoToast(null), 230);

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

    undoTranslateY.value = withTiming(120, { duration: 180 });
    undoOpacity.value = withTiming(0, { duration: 150 });
    setTimeout(() => setUndoToast(null), 190);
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
        label: 'Saved Homes',
        icon: 'heart',
        count: savedHomes.length,
      },
      {
        key: 'searches',
        label: 'Saved Searches',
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
          color={COLORS.inkPrimary}
          style={{ marginRight: 5 }}
        />
        <Text style={styles.mapHeaderText}>Map</Text>
      </TactilePressable>
    ),
    [handleGoToMap]
  );

  const listControlsHeader = useMemo(
    () => (
      <View style={styles.controlsHeader}>
        <AnimatedSegmentedControl
          options={segmentedOptions}
          selectedKey={activeTab}
          onSelect={handleTabSwitch}
        />

        {activeTab === 'homes' && (
          <View style={styles.subFilterRow}>
            <View style={styles.subFilterLeft}>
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
            </View>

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
                color={COLORS.inkSecondary}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.sortPillText}>{SORT_LABELS[sortMode]}</Text>
            </TactilePressable>
          </View>
        )}
      </View>
    ),
    [
      segmentedOptions,
      activeTab,
      handleTabSwitch,
      savedHomes.length,
      homeSubFilter,
      handleCycleSort,
      sortMode,
    ]
  );

  const renderHomeCard = useCallback(
    ({ item }: ListRenderItemInfo<SavedPropertyItem>) => {
      const photos = extractCardPhotos(item, 5);
      const isRent = item.list_type === 'RENT';
      const priceFormatted = formatINRFull(item.price, item.list_type);
      const pricePerSqft = formatINRPerSqft(item.price, item.area_sqft, item.list_type);

      const badge = item.statusBadge;
      const badgeBg =
        badge?.type === 'price_drop'
          ? 'rgba(225, 29, 72, 0.92)'
          : badge?.type === 'new'
            ? 'rgba(5, 150, 105, 0.92)'
            : 'rgba(217, 119, 6, 0.92)';

      return (
        <View style={[styles.luxuryCard, { width: cardWidth }]}>
          <SwipeableCardPhotoCarousel
            photos={photos}
            width={cardWidth - 2}
            height={220}
            borderRadius={0}
            onPressPhoto={() => handleOpenProperty(item)}
            dotsBottomOffset={10}
            topLeftOverlay={
              <View style={styles.cardBadgeStack}>
                <View style={styles.typeGlassBadge}>
                  <Text style={styles.typeGlassText}>
                    {isRent ? 'For Rent' : 'For Sale'}
                  </Text>
                </View>

                {badge && (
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
                    <Text style={styles.statusGlassText}>
                      {badge.label}
                      {badge.sublabel ? ` ${badge.sublabel}` : ''}
                    </Text>
                  </View>
                )}
              </View>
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
            accessibilityLabel={`${item.title}, ${priceFormatted}`}
            style={styles.cardBody}
          >
            <View style={styles.priceRow}>
              <Text style={styles.priceMain}>{priceFormatted}</Text>
              <View style={styles.priceRightMeta}>
                {pricePerSqft ? (
                  <Text style={styles.rateMuted}>{pricePerSqft}</Text>
                ) : null}
                {item.prop_type ? (
                  <View style={styles.propTypeBadge}>
                    <Text style={styles.propTypeText}>
                      {item.prop_type.replace('_', ' ')}
                    </Text>
                  </View>
                ) : null}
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
                  color={COLORS.inkMuted}
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.addressText} numberOfLines={1}>
                  {item.address}
                </Text>
              </View>
            ) : null}

            <View style={styles.specsChipsRow}>
              {item.bedrooms ? (
                <View style={styles.specChip}>
                  <Ionicons
                    name="bed-outline"
                    size={13}
                    color={COLORS.inkSecondary}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.specChipText}>{item.bedrooms} Beds</Text>
                </View>
              ) : null}

              {item.bathrooms ? (
                <View style={styles.specChip}>
                  <Ionicons
                    name="water-outline"
                    size={13}
                    color={COLORS.inkSecondary}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.specChipText}>{item.bathrooms} Baths</Text>
                </View>
              ) : null}

              {item.area_sqft ? (
                <View style={styles.specChip}>
                  <Ionicons
                    name="scan-outline"
                    size={13}
                    color={COLORS.inkSecondary}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.specChipText}>
                    {item.area_sqft.toLocaleString('en-IN')} sqft
                  </Text>
                </View>
              ) : null}
            </View>
          </TactilePressable>
        </View>
      );
    },
    [cardWidth, handleOpenProperty, handleShareProperty, handleRemoveHome]
  );

  const renderSearchCard = useCallback(
    ({ item }: ListRenderItemInfo<SavedSearchItem>) => {
      const hasPolygon = Boolean(item.polygon && item.polygon.length > 0);
      const filterObj = item.filters || {};
      const freq = item.notification_frequency || 'INSTANT';

      return (
        <View style={[styles.searchCard, { width: cardWidth }]}>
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
                color={hasPolygon ? COLORS.brandRose : COLORS.inkPrimary}
              />
            </View>

            <View style={styles.searchTitleWrap}>
              <Text style={styles.searchName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.searchDate}>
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
              <Ionicons name="ellipsis-horizontal" size={18} color={COLORS.inkMuted} />
            </TactilePressable>
          </View>

          <View style={styles.searchPillsRow}>
            {hasPolygon && (
              <View style={styles.boundaryPill}>
                <Svg width={13} height={13} viewBox="0 0 24 24" style={{ marginRight: 4 }}>
                  <Polygon
                    points="4,6 18,3 21,17 12,21 3,15"
                    fill="rgba(225, 29, 72, 0.16)"
                    stroke={COLORS.brandRose}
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
                  color={COLORS.inkSecondary}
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
                  color={COLORS.inkSecondary}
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
                  color={COLORS.inkSecondary}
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
                  color={COLORS.inkSecondary}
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
                    color={COLORS.emerald}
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
                  color={freq === 'NEVER' ? COLORS.inkSubtle : COLORS.brandRose}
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
                color="#ffffff"
                style={{ marginRight: 5 }}
              />
              <Text style={styles.runMapButtonText}>Run on Map</Text>
            </TactilePressable>
          </View>
        </View>
      );
    },
    [cardWidth, handleRunSearchOnMap]
  );

  if (loading) {
    return <SavedSkeleton />;
  }

  const headerSubtitleText =
    activeTab === 'homes'
      ? `${savedHomes.length} luxury ${savedHomes.length === 1 ? 'residence' : 'residences'} favorited`
      : `${savedSearches.length} active boundary ${savedSearches.length === 1 ? 'alert' : 'alerts'}`;

  const listContentPadding = {
    paddingTop: insets.top + HEADER_EXPANDED_HEIGHT + 4,
    paddingBottom: Math.max(insets.bottom, 16) + 84,
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <FloatingCollapsibleHeader
        scrollY={scrollY}
        title="Saved"
        subtitle={headerSubtitleText}
        rightAction={mapPill}
        onPressCollapsed={handleScrollToTop}
      />

      {activeTab === 'homes' ? (
        <AnimatedFlatList
          ref={homesListRef}
          data={filteredAndSortedHomes}
          keyExtractor={(item: any) => item.id}
          renderItem={renderHomeCard as any}
          ListHeaderComponent={listControlsHeader}
          contentContainerStyle={[styles.listContent, listContentPadding]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={scrollHandler}
          removeClippedSubviews={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.brandRose}
              colors={[COLORS.brandRose]}
              progressViewOffset={insets.top + HEADER_EXPANDED_HEIGHT + 4}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyStateCard}>
              <View style={styles.emptyIconBubble}>
                <Ionicons name="heart-outline" size={32} color={COLORS.brandRose} />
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
                  color="#ffffff"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.emptyActionText}>Explore Homes on Map</Text>
              </TactilePressable>
            </View>
          }
        />
      ) : (
        <AnimatedFlatList
          ref={searchesListRef}
          data={savedSearches}
          keyExtractor={(item: any) => item.id}
          renderItem={renderSearchCard as any}
          ListHeaderComponent={listControlsHeader}
          contentContainerStyle={[styles.listContent, listContentPadding]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={scrollHandler}
          removeClippedSubviews={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.brandRose}
              colors={[COLORS.brandRose]}
              progressViewOffset={insets.top + HEADER_EXPANDED_HEIGHT + 4}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyStateCard}>
              <View style={styles.emptyIconBubble}>
                <Ionicons name="notifications-off-outline" size={32} color={COLORS.brandRose} />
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
                  color="#ffffff"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.emptyActionText}>Draw & Save on Map</Text>
              </TactilePressable>
            </View>
          }
        />
      )}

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

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  mapHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.floating,
    shadowOpacity: 0.05,
    elevation: 2,
  },
  mapHeaderText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.inkPrimary,
  },

  controlsHeader: {
    width: '100%',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  subFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 8,
  },
  subFilterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  subFilterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  subFilterPillActive: {
    backgroundColor: COLORS.inkPrimary,
    borderColor: COLORS.inkPrimary,
  },
  subFilterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.inkSecondary,
  },
  subFilterPillTextActive: {
    color: '#ffffff',
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  sortPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSecondary,
  },

  listContent: {
    alignItems: 'center',
  },

  // Saved Home Card
  luxuryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.feedCard,
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
    overflow: 'hidden',
    marginBottom: 16,
    ...SHADOWS.card,
  },
  cardBadgeStack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  typeGlassBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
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
    backgroundColor: 'rgba(15, 23, 42, 0.46)',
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
    gap: 8,
  },
  priceMain: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.inkPrimary,
    letterSpacing: -0.45,
  },
  priceRightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rateMuted: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  propTypeBadge: {
    backgroundColor: COLORS.brandRoseSoft,
    borderWidth: 1,
    borderColor: COLORS.brandRoseBorder,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  propTypeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.brandRose,
    letterSpacing: 0.3,
  },
  propertyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.inkPrimary,
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  addressText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.inkMuted,
  },
  specsChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  specChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  specChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSecondary,
  },

  // Saved Search Card
  searchCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
    padding: 16,
    marginBottom: 14,
    ...SHADOWS.card,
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
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  searchIconWrapBoundary: {
    backgroundColor: COLORS.brandRoseSoft,
  },
  searchTitleWrap: {
    flex: 1,
    marginRight: 8,
  },
  searchName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.inkPrimary,
    marginBottom: 2,
  },
  searchDate: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.inkMuted,
  },
  searchEditBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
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
    backgroundColor: COLORS.brandRoseSoft,
    borderWidth: 1,
    borderColor: COLORS.brandRoseBorder,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 8,
  },
  boundaryPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.brandRoseDark,
  },
  criteriaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 8,
  },
  criteriaPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkSecondary,
  },
  searchStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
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
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: RADII.pill,
  },
  matchGlowText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.emerald,
  },
  freqIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  freqText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  runMapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inkPrimary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.pill,
  },
  runMapButtonText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },

  // Empty State
  emptyStateCard: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.feedCard,
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
    padding: 28,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  emptyIconBubble: {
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
    marginBottom: 20,
  },
  emptyActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inkPrimary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADII.pill,
  },
  emptyActionText: {
    color: '#ffffff',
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
    backgroundColor: COLORS.inkPrimary,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...SHADOWS.hero,
    zIndex: 40,
  },
  undoTextWrap: {
    flex: 1,
    marginRight: 12,
  },
  undoTitle: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '600',
  },
  undoButton: {
    backgroundColor: COLORS.brandRose,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  undoButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
});
