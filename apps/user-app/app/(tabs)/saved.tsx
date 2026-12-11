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
  Alert,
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
import { useNavigation, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, getSavedProperties, toggleSavedProperty } from '@repo/api';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';
import { SavedSkeleton } from '../../components/navigation/TabSkeletons';
import {
  FloatingCollapsibleHeader,
  HEADER_EXPANDED_HEIGHT,
} from '../../components/ui/FloatingCollapsibleHeader';
import { TactilePressable } from '../../components/ui/TactilePressable';
import { SpringHeartButton } from '../../components/ui/SpringHeartButton';
import {
  SwipeableCardPhotoCarousel,
  extractCardPhotos,
} from '../../components/ui/SwipeableCardPhotoCarousel';
import {
  AssignCollectionModal,
  CollectionsStrip,
  CreateCollectionModal,
} from '../../components/saved/CollectionsStrip';
import { SavedCompareSheetModal } from '../../components/saved/SavedCompareSheetModal';
import {
  refreshSavedCollections,
  useSavedCollections,
} from '../../services/savedCollectionsStore';
import { ALL_DEMO_PROPERTIES } from '../../data/mockProperties';
import {
  clearRecentlyViewedProperties,
  getAppCurrencyPreference,
  getRecentlyViewedProperties,
  type RecentlyViewedProperty,
} from '../../utils/localPersistence';
import { RADII, SPRINGS, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  formatINRCompact,
  formatINRFull,
  formatINRPerSqft,
  formatPerSqftInCurrency,
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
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
  [key: string]: any;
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

type SavedViewMode = 'homes' | 'recent';
type FilterType = 'ALL' | 'SALE' | 'RENT';
type SortMode = 'RECENT' | 'PRICE_ASC' | 'PRICE_DESC';

const SORT_LABELS: Record<SortMode, string> = {
  RECENT: 'Sort: Recent',
  PRICE_ASC: 'Sort: Low',
  PRICE_DESC: 'Sort: High',
};

const MAX_COMPARE_ITEMS = 4;

const SavedPortalScreenContent = React.memo(function SavedPortalScreenContent() {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { user } = useAuth();

  const [activeView, setActiveView] = useState<SavedViewMode>('homes');
  const [homeSubFilter, setHomeSubFilter] = useState<FilterType>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('RECENT');
  const [currency, setCurrency] = useState<DisplayCurrency>(() => getAppCurrencyPreference());

  const [savedHomes, setSavedHomes] = useState<SavedPropertyItem[]>(LUXURY_SAVED_HOMES);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedProperty[]>(() =>
    getRecentlyViewedProperties()
  );
  const [loading, setLoading] = useState<boolean>(Boolean(user?.id));
  const [refreshing, setRefreshing] = useState(false);

  // Collections State
  const collections = useSavedCollections(user?.id);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [createColVisible, setCreateColVisible] = useState(false);
  const [assignTarget, setAssignTarget] = useState<{
    id: string;
    title?: string;
  } | null>(null);

  // Multi-Home Compare Mode State
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareSheetVisible, setCompareSheetVisible] = useState(false);

  // Undo Remove State
  const [undoToast, setUndoToast] = useState<{ property: SavedPropertyItem } | null>(null);
  const undoTranslateY = useSharedValue(120);
  const undoOpacity = useSharedValue(0);
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useFocusEffect(
    useCallback(() => {
      setRecentlyViewed(getRecentlyViewedProperties());
      setCurrency(getAppCurrencyPreference());
      if (user?.id) {
        void refreshSavedCollections(user.id);
      }
    }, [user?.id])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setRecentlyViewed(getRecentlyViewedProperties());
    setCurrency(getAppCurrencyPreference());
    void fetchHomes();
    if (user?.id) {
      void refreshSavedCollections(user.id, true);
    }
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

  const handleSelectCollection = useCallback((colId: string | null) => {
    setSelectedCollectionId(colId);
    setActiveView('homes');
    setCompareMode(false);
    setCompareIds([]);
  }, []);

  const handleSelectRecent = useCallback(() => {
    setActiveView('recent');
    setCompareMode(false);
    setCompareIds([]);
  }, []);

  const handleCycleSort = useCallback(() => {
    triggerSelectionHaptic();
    setSortMode((prev) =>
      prev === 'RECENT' ? 'PRICE_ASC' : prev === 'PRICE_ASC' ? 'PRICE_DESC' : 'RECENT'
    );
  }, []);

  const handleToggleCompareMode = useCallback(() => {
    triggerSelectionHaptic();
    setCompareMode((prev) => {
      if (prev) setCompareIds([]);
      return !prev;
    });
  }, []);

  const handleToggleCompareItem = useCallback((propertyId: string) => {
    const id = String(propertyId);
    triggerSelectionHaptic();
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_COMPARE_ITEMS) {
        Alert.alert(
          'Compare Limit',
          `You can compare up to ${MAX_COMPARE_ITEMS} residences side by side.`
        );
        return prev;
      }
      return [...prev, id];
    });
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

  const handleToggleSaveFromRecent = useCallback(
    (recentItem: SavedPropertyItem) => {
      const isAlreadySaved = savedHomes.some((h) => String(h.id) === String(recentItem.id));
      if (isAlreadySaved) {
        handleRemoveHome(recentItem);
        return;
      }

      triggerSuccessHaptic();
      setSavedHomes((prev) => [recentItem, ...prev]);
      if (user?.id) {
        toggleSavedProperty(user.id, recentItem.id).catch(console.warn);
      }
    },
    [savedHomes, handleRemoveHome, user?.id]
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

  const handleClearRecent = useCallback(() => {
    Alert.alert(
      'Clear Recently Viewed',
      'Remove all recently viewed residences from this device?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            clearRecentlyViewedProperties();
            setRecentlyViewed([]);
            triggerSuccessHaptic();
          },
        },
      ]
    );
  }, []);

  const enrichedRecentItems: SavedPropertyItem[] = useMemo(() => {
    return recentlyViewed.map((entry) => {
      const demoMatch = ALL_DEMO_PROPERTIES.find((p) => p.id === entry.id);
      return {
        ...(demoMatch || {}),
        ...entry,
        property_media:
          demoMatch?.property_media && demoMatch.property_media.length > 0
            ? demoMatch.property_media
            : entry.imageUrl
              ? [{ url: entry.imageUrl }]
              : [],
      };
    });
  }, [recentlyViewed]);

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === selectedCollectionId) || null,
    [collections, selectedCollectionId]
  );

  useEffect(() => {
    if (selectedCollectionId && !activeCollection) {
      setSelectedCollectionId(null);
    }
  }, [selectedCollectionId, activeCollection]);

  const filteredAndSortedHomes = useMemo(() => {
    const filtered = savedHomes.filter((item) => {
      if (activeCollection && !activeCollection.property_ids.includes(String(item.id))) {
        return false;
      }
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
  }, [savedHomes, activeCollection, homeSubFilter, sortMode]);

  const savedIdSet = useMemo(
    () => new Set(savedHomes.map((h) => String(h.id))),
    [savedHomes]
  );

  const collectionNamesByProp = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const col of collections) {
      for (const pid of col.property_ids) {
        const list = map.get(pid) || [];
        list.push(col.name);
        map.set(pid, list);
      }
    }
    return map;
  }, [collections]);

  const selectedCompareItems = useMemo(() => {
    const byId = new Map<string, SavedPropertyItem>();
    for (const item of enrichedRecentItems) byId.set(String(item.id), item);
    for (const item of savedHomes) byId.set(String(item.id), item);
    return compareIds.map((id) => byId.get(id)).filter(Boolean) as SavedPropertyItem[];
  }, [compareIds, savedHomes, enrichedRecentItems]);

  const cardWidth = Math.min(Math.max(windowWidth - 32, 280), 600);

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

  const renderPropertyCard = (
    item: SavedPropertyItem,
    source: 'saved' | 'recent'
  ) => {
    const photos = extractCardPhotos(item, 5);
    const isRent = item.list_type === 'RENT';
    const compactPrice =
      currency === 'INR'
        ? formatINRCompact(item.price, item.list_type)
        : formatPriceInCurrency(item.price, currency, item.list_type, true);
    const pricePerSqft =
      currency === 'INR'
        ? formatINRPerSqft(item.price, item.area_sqft, item.list_type)
        : formatPerSqftInCurrency(item.price, item.area_sqft, currency, item.list_type);

    const isSaved = savedIdSet.has(String(item.id));
    const compareIdx = compareIds.indexOf(String(item.id));
    const isCompareSelected = compareIdx !== -1;
    const assignedNames = collectionNamesByProp.get(String(item.id)) || [];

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
    if (item.area_sqft) scanParts.push(`${Number(item.area_sqft).toLocaleString('en-IN')} sqft`);
    if (pricePerSqft) scanParts.push(pricePerSqft);
    const scanLine = scanParts.join(' · ');

    const rightTagLabel = isRent
      ? 'FOR RENT'
      : item.prop_type
        ? String(item.prop_type).replace('_', ' ')
        : 'FOR SALE';

    const handleCardTap = () => {
      if (compareMode) {
        handleToggleCompareItem(String(item.id));
      } else {
        handleOpenProperty(item);
      }
    };

    return (
      <View
        key={`${source}-${item.id}`}
        style={[
          styles.luxuryCard,
          { width: cardWidth },
          compareMode && isCompareSelected && styles.luxuryCardSelected,
        ]}
      >
        <SwipeableCardPhotoCarousel
          photos={photos}
          width={cardWidth - 2}
          height={210}
          borderRadius={0}
          onPressPhoto={handleCardTap}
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
            compareMode ? (
              <TouchableOpacity
                onPress={() => handleToggleCompareItem(String(item.id))}
                activeOpacity={0.85}
                style={[
                  styles.compareSelectBadge,
                  isCompareSelected && styles.compareSelectBadgeActive,
                ]}
              >
                {isCompareSelected ? (
                  <Text style={styles.compareSelectNumber}>{compareIdx + 1}</Text>
                ) : (
                  <Ionicons name="add" size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.cardTopActions}>
                {source === 'saved' ? (
                  <TouchableOpacity
                    style={[
                      styles.shareCircleBtn,
                      assignedNames.length > 0 && styles.collectionCircleActive,
                    ]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setAssignTarget({ id: String(item.id), title: item.title });
                    }}
                    activeOpacity={0.82}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Organize ${item.title} in collections`}
                  >
                    <Ionicons
                      name={assignedNames.length > 0 ? 'folder' : 'folder-outline'}
                      size={16}
                      color="#ffffff"
                    />
                  </TouchableOpacity>
                ) : null}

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
                  isSaved={isSaved}
                  onToggle={() =>
                    source === 'saved'
                      ? handleRemoveHome(item)
                      : handleToggleSaveFromRecent(item)
                  }
                  variant="glass"
                  size={36}
                  accessibilityLabel={
                    isSaved
                      ? `Remove ${item.title} from saved`
                      : `Save ${item.title}`
                  }
                />
              </View>
            )
          }
        />

        <TactilePressable
          swipeSafe
          scaleTo={0.985}
          opacityTo={0.94}
          onPress={handleCardTap}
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

          {item.address || item.city ? (
            <View style={styles.addressRow}>
              <Ionicons
                name="location-sharp"
                size={13}
                color={colors.inkMuted}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.addressText} numberOfLines={1}>
                {item.address || item.city}
              </Text>
            </View>
          ) : null}

          {scanLine ? (
            <Text style={styles.scanLineText} numberOfLines={1}>
              {scanLine}
            </Text>
          ) : null}

          {source === 'saved' && assignedNames.length > 0 ? (
            <View style={styles.assignedCollectionsRow}>
              <Ionicons
                name="folder-outline"
                size={12}
                color={colors.brandPrimary}
                style={{ marginRight: 5 }}
              />
              <Text style={styles.assignedCollectionsText} numberOfLines={1}>
                {assignedNames.join(' · ')}
              </Text>
            </View>
          ) : null}
        </TactilePressable>
      </View>
    );
  };

  if (loading) {
    return <SavedSkeleton />;
  }

  const headerEyebrowText =
    activeView === 'homes'
      ? activeCollection
        ? `${activeCollection.name.toUpperCase()} · ${filteredAndSortedHomes.length} ${
            filteredAndSortedHomes.length === 1 ? 'HOME' : 'HOMES'
          }`
        : `${savedHomes.length} LUXURY ${savedHomes.length === 1 ? 'RESIDENCE' : 'RESIDENCES'}`
      : `${recentlyViewed.length} RECENTLY INSPECTED`;

  return (
    <View style={styles.root}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <FloatingCollapsibleHeader
        scrollY={scrollY}
        eyebrow={headerEyebrowText}
        title="Saved"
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
            paddingBottom: (compareMode ? 88 : 28) + Math.max(insets.bottom, 16),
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
          {/* Collections & Recent Strip */}
          <CollectionsStrip
            userId={user?.id}
            collections={collections}
            selectedCollectionId={selectedCollectionId}
            totalSavedCount={savedHomes.length}
            recentCount={recentlyViewed.length}
            isRecentSelected={activeView === 'recent'}
            onSelectCollection={handleSelectCollection}
            onSelectRecent={handleSelectRecent}
            onPressCreate={() => setCreateColVisible(true)}
          />

          {activeView === 'homes' ? (
            <>
              {/* Sub-Filter + Sort + Compare Toolbar */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.filterStrip}
                contentContainerStyle={styles.filterStripContent}
              >
                {(
                  [
                    { id: 'ALL', label: `All (${savedHomes.length})` },
                    { id: 'SALE', label: 'Sale' },
                    { id: 'RENT', label: 'Rent' },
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

                <TactilePressable
                  scaleTo={0.96}
                  onPress={handleToggleCompareMode}
                  accessibilityLabel="Toggle side-by-side compare selection"
                  style={[styles.sortPill, compareMode && styles.comparePillActive]}
                >
                  <Ionicons
                    name="git-compare-outline"
                    size={13}
                    color={compareMode ? colors.brandForeground : colors.inkSecondary}
                    style={{ marginRight: 5 }}
                  />
                  <Text
                    style={[
                      styles.sortPillText,
                      compareMode && styles.comparePillTextActive,
                    ]}
                  >
                    {compareMode ? 'Cancel' : 'Compare'}
                  </Text>
                </TactilePressable>
              </ScrollView>

              {filteredAndSortedHomes.length > 0 ? (
                <View style={styles.cardsList}>
                  {filteredAndSortedHomes.map((item) => renderPropertyCard(item, 'saved'))}
                </View>
              ) : (
                <View style={styles.emptyStateCard}>
                  <View style={styles.emptyIconBubble}>
                    <Ionicons
                      name={activeCollection ? 'folder-open-outline' : 'heart-outline'}
                      size={32}
                      color={activeCollection ? colors.brandPrimary : colors.heartActive}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>
                    {activeCollection
                      ? `Nothing in "${activeCollection.name}" yet`
                      : 'No Saved Homes Yet'}
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    {activeCollection
                      ? 'Tap the folder icon on any saved residence to add it to this collection.'
                      : 'Tap the heart on any residence while exploring to track price drops and organize collections.'}
                  </Text>
                  <TactilePressable
                    onPress={() =>
                      activeCollection ? setSelectedCollectionId(null) : handleGoToMap()
                    }
                    style={styles.emptyActionButton}
                  >
                    <Ionicons
                      name={activeCollection ? 'layers-outline' : 'compass-outline'}
                      size={17}
                      color={colors.brandForeground}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={styles.emptyActionText}>
                      {activeCollection ? 'Show All Saved Homes' : 'Explore Homes on Map'}
                    </Text>
                  </TactilePressable>
                </View>
              )}
            </>
          ) : (
            <>
              {/* Recently Viewed Toolbar */}
              {enrichedRecentItems.length > 0 ? (
                <View style={styles.recentToolbar}>
                  <Text style={styles.recentToolbarLabel}>
                    Tap ♥ to shortlist or Compare side-by-side
                  </Text>
                  <View style={styles.recentToolbarActions}>
                    <TactilePressable
                      scaleTo={0.96}
                      onPress={handleToggleCompareMode}
                      style={[styles.sortPill, compareMode && styles.comparePillActive]}
                    >
                      <Ionicons
                        name="git-compare-outline"
                        size={13}
                        color={compareMode ? colors.brandForeground : colors.inkSecondary}
                        style={{ marginRight: 4 }}
                      />
                      <Text
                        style={[
                          styles.sortPillText,
                          compareMode && styles.comparePillTextActive,
                        ]}
                      >
                        {compareMode ? 'Cancel' : 'Compare'}
                      </Text>
                    </TactilePressable>

                    <TouchableOpacity
                      onPress={handleClearRecent}
                      style={styles.clearRecentBtn}
                    >
                      <Text style={styles.clearRecentText}>Clear</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              {enrichedRecentItems.length > 0 ? (
                <View style={styles.cardsList}>
                  {enrichedRecentItems.map((item) => renderPropertyCard(item, 'recent'))}
                </View>
              ) : (
                <View style={styles.emptyStateCard}>
                  <View style={styles.emptyIconBubble}>
                    <Ionicons name="time-outline" size={32} color={colors.brandPrimary} />
                  </View>
                  <Text style={styles.emptyTitle}>No Recently Viewed Homes</Text>
                  <Text style={styles.emptySubtitle}>
                    Every residence you inspect on Explore or For You appears here so you can
                    compare specs or save it anytime.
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
                    <Text style={styles.emptyActionText}>Browse Residences</Text>
                  </TactilePressable>
                </View>
              )}
            </>
          )}
        </View>
      </Animated.ScrollView>

      {/* Sticky Compare Floating Action Dock */}
      {compareMode ? (
        <View
          style={[
            styles.compareDock,
            { bottom: Math.max(insets.bottom, 12) + 8 },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.compareDockTitle}>
              {compareIds.length === 0
                ? 'Select 2–4 homes to compare'
                : `${compareIds.length} of ${MAX_COMPARE_ITEMS} selected`}
            </Text>
            <Text style={styles.compareDockSub}>
              {compareIds.length < 2
                ? 'Tap cards to add them to comparison'
                : 'Ready for side-by-side matrix'}
            </Text>
          </View>

          <TouchableOpacity
            disabled={compareIds.length < 2}
            onPress={() => {
              triggerSelectionHaptic();
              setCompareSheetVisible(true);
            }}
            style={[
              styles.compareActionBtn,
              compareIds.length < 2 && { opacity: 0.45 },
            ]}
          >
            <Text style={styles.compareActionText}>Compare →</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Reanimated Floating Obsidian Undo Banner */}
      {undoToast && !compareMode && (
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

      {/* Modals */}
      <CreateCollectionModal
        visible={createColVisible}
        userId={user?.id}
        onCreated={(col) => {
          setSelectedCollectionId(col.id);
          setActiveView('homes');
          setCompareMode(false);
          setCompareIds([]);
        }}
        onClose={() => setCreateColVisible(false)}
      />

      <AssignCollectionModal
        visible={Boolean(assignTarget)}
        userId={user?.id}
        propertyId={assignTarget?.id ?? null}
        propertyTitle={assignTarget?.title}
        collections={collections}
        onPressCreateNew={() => setCreateColVisible(true)}
        onClose={() => setAssignTarget(null)}
      />

      <SavedCompareSheetModal
        visible={compareSheetVisible}
        items={selectedCompareItems}
        currency={currency}
        onRemoveItem={(id) =>
          setCompareIds((prev) => prev.filter((item) => item !== id))
        }
        onOpenProperty={handleOpenProperty}
        onClose={() => setCompareSheetVisible(false)}
      />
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
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    sortPillText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    comparePillActive: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandPrimary,
    },
    comparePillTextActive: {
      color: colors.brandForeground,
      fontWeight: '700',
    },
    recentToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
      gap: 8,
    },
    recentToolbarLabel: {
      flex: 1,
      fontSize: 12,
      color: colors.inkMuted,
      fontWeight: '500',
    },
    recentToolbarActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    clearRecentBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    clearRecentText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.inkSecondary,
    },
    cardsList: {
      width: '100%',
      gap: 16,
    },
    luxuryCard: {
      backgroundColor: colors.surface,
      borderRadius: RADII.feedCard,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      ...shadows.card,
    },
    luxuryCardSelected: {
      borderColor: colors.brandPrimary,
      borderWidth: 2,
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
    collectionCircleActive: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandPrimary,
    },
    compareSelectBadge: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: 'rgba(18, 17, 16, 0.65)',
      borderWidth: 1.5,
      borderColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    compareSelectBadgeActive: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandForeground,
    },
    compareSelectNumber: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.brandForeground,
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
    assignedCollectionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.borderHairline,
    },
    assignedCollectionsText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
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
    compareDock: {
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
      gap: 12,
      ...shadows.hero,
      zIndex: 42,
    },
    compareDockTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.executiveText,
    },
    compareDockSub: {
      fontSize: 11.5,
      color: 'rgba(245, 244, 240, 0.72)',
      marginTop: 1,
    },
    compareActionBtn: {
      backgroundColor: colors.executiveAccent,
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: RADII.pill,
    },
    compareActionText: {
      fontSize: 13,
      fontWeight: '800',
      color: '#0B1618',
    },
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
