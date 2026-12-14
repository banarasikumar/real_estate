import React, { useEffect, useState, useCallback, useMemo, useRef, type ComponentRef } from 'react';
import {
  View,
  Text,
  TextInput,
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
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@repo/api';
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
  CollectionListSection,
  CreateCollectionModal,
  getCollectionCoverInfo,
  type CollectionCoverCandidate,
} from '../../components/saved/CollectionsStrip';
import {
  CollectionCoverPickerModal,
  CollectionDetailHeroCard,
} from '../../components/saved/CollectionDetailHeroCard';
import { RecentlyViewedRail } from '../../components/saved/RecentlyViewedRail';
import { SavedCompareSheetModal } from '../../components/saved/SavedCompareSheetModal';
import { SavedPropertyActionSheet } from '../../components/saved/SavedPropertyActionSheet';
import {
  BUILTIN_FAVORITES_ID,
  addPropertyToCollection,
  deleteCollection,
  isSystemCollectionId,
  refreshSavedCollections,
  setCollectionCover,
  toggleCollectionMembership,
  useSavedCollections,
  type AppSavedCollection,
} from '../../services/savedCollectionsStore';
import {
  emitSavedActionToast,
  handleHeartLongPress,
  handleHeartTap,
  openCollectionSheetForProperty,
  refreshSavedProperties,
  useSavedProperties,
} from '../../services/savedPropertiesStore';
import { getEffectiveProfileUserId } from '../../services/userProfileStore';
import { ALL_DEMO_PROPERTIES } from '../../data/mockProperties';
import {
  clearRecentlyViewedProperties,
  getAppCurrencyPreference,
  getRecentlyViewedProperties,
  removeRecentlyViewedProperty,
  restoreRecentlyViewedSnapshot,
  subscribeRecentlyViewedChanges,
  type PersistedSavedProperty,
  type RecentlyViewedProperty,
} from '../../utils/localPersistence';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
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

type SavedPropertyItem = PersistedSavedProperty;
type SavedViewMode = 'homes' | 'recent';
type FilterType = 'ALL' | 'SALE' | 'RENT';
type SortMode = 'RECENT' | 'PRICE_ASC' | 'PRICE_DESC';

const SORT_LABELS: Record<SortMode, string> = {
  RECENT: 'Sort: Recent',
  PRICE_ASC: 'Sort: Low',
  PRICE_DESC: 'Sort: High',
};

const COMPACT_SORT_LABELS: Record<SortMode, string> = {
  RECENT: 'Recent',
  PRICE_ASC: 'Low',
  PRICE_DESC: 'High',
};

const MAX_COMPARE_ITEMS = 4;

type TimelineBucket = 'Today' | 'Yesterday' | 'Earlier';

function getViewedTimelineGroup(timestamp?: number): TimelineBucket {
  if (!timestamp || !Number.isFinite(timestamp)) return 'Earlier';
  const now = new Date();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  if (timestamp >= todayStart) return 'Today';
  if (timestamp >= yesterdayStart) return 'Yesterday';
  return 'Earlier';
}

function filterAndSortSavedList<T extends SavedPropertyItem>(
  items: T[],
  subFilter: FilterType,
  sortMode: SortMode,
  searchQuery: string = ''
): T[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (subFilter !== 'ALL' && item.list_type !== subFilter) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      item.title,
      item.city,
      item.address,
      item.prop_type,
      item.bedrooms ? `${item.bedrooms} bhk` : '',
      item.bedrooms ? `${item.bedrooms} bd` : '',
      item.list_type === 'RENT' ? 'rent' : 'sale buy',
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  if (sortMode === 'PRICE_ASC') {
    return [...filtered].sort((a, b) => (a.price || 0) - (b.price || 0));
  }
  if (sortMode === 'PRICE_DESC') {
    return [...filtered].sort((a, b) => (b.price || 0) - (a.price || 0));
  }
  return filtered;
}

const SavedPortalScreenContent = React.memo(function SavedPortalScreenContent() {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { user } = useAuth();
  const effectiveUserId = getEffectiveProfileUserId(user?.id);

  const [activeView, setActiveView] = useState<SavedViewMode>('homes');
  const [homeSubFilter, setHomeSubFilter] = useState<FilterType>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('RECENT');
  const [currency, setCurrency] = useState<DisplayCurrency>(() => getAppCurrencyPreference());

  const {
    items: savedHomes,
    idSet: savedIdSet,
    unavailableIdSet,
  } = useSavedProperties(effectiveUserId);
  const collections = useSavedCollections(effectiveUserId);

  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedProperty[]>(() =>
    getRecentlyViewedProperties()
  );
  const [recentSearchQuery, setRecentSearchQuery] = useState('');
  const [dismissedHiddenCountByCol, setDismissedHiddenCountByCol] = useState<
    Record<string, number>
  >({});
  const [loading, setLoading] = useState<boolean>(
    () => Boolean(user?.id) && savedHomes.length === 0
  );
  const [refreshing, setRefreshing] = useState(false);

  // Drill-in Collection & Create/Rename/Cover Modal State
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [createColVisible, setCreateColVisible] = useState(false);
  const [editingCollection, setEditingCollection] = useState<AppSavedCollection | null>(null);
  const [rootCoverPickerState, setRootCoverPickerState] = useState<{
    collection: AppSavedCollection;
    candidates: CollectionCoverCandidate[];
  } | null>(null);
  const [actionSheetTarget, setActionSheetTarget] = useState<{
    item: SavedPropertyItem;
    source: 'recent' | 'saved';
  } | null>(null);

  // Multi-Home Compare Mode State
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareSheetVisible, setCompareSheetVisible] = useState(false);

  const scrollViewRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionHandoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollY = useSharedValue(0);

  useEffect(() => {
    const unsubscribeRecent = subscribeRecentlyViewedChanges(() => {
      setRecentlyViewed(getRecentlyViewedProperties());
    });
    return () => {
      unsubscribeRecent();
      cancelAnimation(scrollY);
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
      if (actionHandoffTimerRef.current) clearTimeout(actionHandoffTimerRef.current);
    };
  }, [scrollY]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      refreshSavedProperties(effectiveUserId),
      refreshSavedCollections(effectiveUserId),
    ]).finally(() => {
      if (active) {
        setLoading(false);
        setRefreshing(false);
      }
    });
    return () => {
      active = false;
    };
  }, [effectiveUserId]);

  useFocusEffect(
    useCallback(() => {
      setRecentlyViewed(getRecentlyViewedProperties());
      setCurrency(getAppCurrencyPreference());
      void refreshSavedProperties(effectiveUserId);
      void refreshSavedCollections(effectiveUserId);
    }, [effectiveUserId])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setRecentlyViewed(getRecentlyViewedProperties());
    setCurrency(getAppCurrencyPreference());
    void Promise.all([
      refreshSavedProperties(effectiveUserId, true),
      refreshSavedCollections(effectiveUserId, true),
    ]).finally(() => {
      setRefreshing(false);
    });
  }, [effectiveUserId]);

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

  const handleSelectCollection = useCallback((colId: string) => {
    setSelectedCollectionId(colId);
    setHomeSubFilter('ALL');
    setActiveView('homes');
    setCompareMode(false);
    setCompareIds([]);
    (scrollViewRef.current as any)?.scrollTo?.({ y: 0, animated: false });
  }, []);

  const handleSelectRecent = useCallback(() => {
    setSelectedCollectionId(null);
    setHomeSubFilter('ALL');
    setSortMode('RECENT');
    setRecentSearchQuery('');
    setActiveView('recent');
    setCompareMode(false);
    setCompareIds([]);
    (scrollViewRef.current as any)?.scrollTo?.({ y: 0, animated: false });
  }, []);

  const handleExitDrillIn = useCallback(() => {
    triggerSelectionHaptic();
    setSelectedCollectionId(null);
    setActiveView('homes');
    setHomeSubFilter('ALL');
    setSortMode('RECENT');
    setRecentSearchQuery('');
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

  const handleCardHeartTap = useCallback(
    (item: SavedPropertyItem) => {
      void handleHeartTap(effectiveUserId, item);
    },
    [effectiveUserId]
  );

  const handleCardHeartLongPress = useCallback(
    (item: SavedPropertyItem) => {
      handleHeartLongPress(effectiveUserId, item);
    },
    [effectiveUserId]
  );

  const handleShareProperty = useCallback(async (item: SavedPropertyItem) => {
    triggerSelectionHaptic();
    try {
      const priceStr =
        currency === 'INR'
          ? formatINRFull(item.price, item.list_type)
          : formatPriceInCurrency(item.price, currency, item.list_type, false);
      await Share.share({
        title: item.title,
        message: `Check out this residence on AbodeMe: ${item.title} (${priceStr}) at ${item.address || item.city || 'prime location'}.`,
        url: item.property_media?.[0]?.url,
      });
    } catch (e) {
      console.warn('[Saved] Share error:', e);
    }
  }, [currency]);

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

  const handleOpenCreateModal = useCallback((col?: AppSavedCollection | null) => {
    setEditingCollection(col ?? null);
    setCreateColVisible(true);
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

  const { activeCollectionHomes, hiddenUnavailableCount } = useMemo(() => {
    if (!activeCollection) {
      return {
        activeCollectionHomes: [] as SavedPropertyItem[],
        hiddenUnavailableCount: 0,
      };
    }
    const byId = new Map(savedHomes.map((item) => [String(item.id), item]));
    const ordered: SavedPropertyItem[] = [];
    let hiddenCount = 0;

    for (const pid of activeCollection.property_ids) {
      const idStr = String(pid);
      if (unavailableIdSet.has(idStr)) {
        hiddenCount += 1;
        continue;
      }
      const match = byId.get(idStr);
      if (match) ordered.push(match);
    }
    return { activeCollectionHomes: ordered, hiddenUnavailableCount: hiddenCount };
  }, [savedHomes, activeCollection, unavailableIdSet]);

  const filteredAndSortedHomes = useMemo(
    () => filterAndSortSavedList(activeCollectionHomes, homeSubFilter, sortMode),
    [activeCollectionHomes, homeSubFilter, sortMode]
  );

  const filteredAndSortedRecent = useMemo(
    () =>
      filterAndSortSavedList(
        enrichedRecentItems,
        homeSubFilter,
        sortMode,
        recentSearchQuery
      ),
    [enrichedRecentItems, homeSubFilter, sortMode, recentSearchQuery]
  );

  const recentTimelineSections = useMemo(() => {
    if (sortMode !== 'RECENT') return null;
    const buckets: Record<TimelineBucket, SavedPropertyItem[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const item of filteredAndSortedRecent) {
      const group = getViewedTimelineGroup(
        typeof item.viewedAt === 'number' ? item.viewedAt : undefined
      );
      buckets[group].push(item);
    }
    return (['Today', 'Yesterday', 'Earlier'] as const)
      .filter((key) => buckets[key].length > 0)
      .map((key) => ({ label: key, items: buckets[key] }));
  }, [filteredAndSortedRecent, sortMode]);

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

  const shareCollectionHomes = useCallback(
    async (col: AppSavedCollection, list: SavedPropertyItem[]) => {
      if (!col || list.length === 0) return;
      triggerSelectionHaptic();
      try {
        const summaryLines = list.slice(0, 8).map((item, idx) => {
          const p =
            currency === 'INR'
              ? formatINRCompact(item.price, item.list_type)
              : formatPriceInCurrency(item.price, currency, item.list_type, true);
          const loc = item.city || item.address ? ` · ${item.city || item.address}` : '';
          return `${idx + 1}. ${item.title}${loc} — ${p}`;
        });
        const extraNote =
          list.length > 8 ? `\n+ ${list.length - 8} more homes` : '';
        await Share.share({
          title: `${col.name} · AbodeMe`,
          message: `${col.name} (${list.length} ${
            list.length === 1 ? 'residence' : 'residences'
          }) on AbodeMe:\n\n${summaryLines.join('\n')}${extraNote}`,
        });
      } catch (e) {
        console.warn('[Saved] Share collection error:', e);
      }
    },
    [currency]
  );

  const handleShareCollection = useCallback(async () => {
    if (!activeCollection) return;
    await shareCollectionHomes(activeCollection, activeCollectionHomes);
  }, [activeCollection, activeCollectionHomes, shareCollectionHomes]);

  const handleShareRootCollection = useCallback(
    (col: AppSavedCollection) => {
      const byId = new Map(savedHomes.map((item) => [String(item.id), item]));
      const visible = col.property_ids
        .filter((pid) => !unavailableIdSet.has(String(pid)))
        .map((pid) => byId.get(String(pid)))
        .filter(Boolean) as SavedPropertyItem[];
      void shareCollectionHomes(col, visible);
    },
    [savedHomes, unavailableIdSet, shareCollectionHomes]
  );

  const activeCollectionCoverInfo = useMemo(() => {
    if (!activeCollection || activeCollectionHomes.length === 0) {
      return { coverCandidates: [] as CollectionCoverCandidate[] };
    }
    const map = new Map<string, SavedPropertyItem>();
    for (const h of activeCollectionHomes) {
      map.set(String(h.id), h);
    }
    return getCollectionCoverInfo(
      activeCollectionHomes.map((h) => String(h.id)),
      map,
      activeCollection.cover_property_id
    );
  }, [activeCollection, activeCollectionHomes]);

  const openPropertyActionSheet = useCallback(
    (item: SavedPropertyItem, source: 'recent' | 'saved') => {
      triggerSelectionHaptic();
      setActionSheetTarget({ item, source });
    },
    []
  );

  const handleActionSaveToCollection = useCallback(() => {
    if (!actionSheetTarget) return;
    const { item } = actionSheetTarget;
    setActionSheetTarget(null);
    if (actionHandoffTimerRef.current) {
      clearTimeout(actionHandoffTimerRef.current);
    }
    actionHandoffTimerRef.current = setTimeout(() => {
      actionHandoffTimerRef.current = null;
      openCollectionSheetForProperty(effectiveUserId, item, 'quick');
    }, 260);
  }, [actionSheetTarget, effectiveUserId]);

  const handleActionSetAsCover = useCallback(() => {
    if (!actionSheetTarget || !activeCollection) return;
    const { item } = actionSheetTarget;
    setActionSheetTarget(null);
    setCollectionCover(effectiveUserId, activeCollection.id, String(item.id));
    triggerSuccessHaptic();
    emitSavedActionToast({
      title: `Cover updated for ${activeCollection.name}`,
      subtitle: item.title,
      thumbnailUrl: extractCardPhotos(item, 1)[0],
    });
  }, [actionSheetTarget, activeCollection, effectiveUserId]);

  const handleActionShare = useCallback(() => {
    if (!actionSheetTarget) return;
    const { item } = actionSheetTarget;
    setActionSheetTarget(null);
    void handleShareProperty(item);
  }, [actionSheetTarget, handleShareProperty]);

  const handleActionRemove = useCallback(() => {
    if (!actionSheetTarget) return;
    const { item, source } = actionSheetTarget;
    setActionSheetTarget(null);
    const thumb = extractCardPhotos(item, 1)[0];

    if (source === 'recent') {
      const res = removeRecentlyViewedProperty(String(item.id));
      triggerSuccessHaptic();
      if (res.removed) {
        emitSavedActionToast({
          title: 'Removed from Recently Viewed',
          subtitle: item.title,
          thumbnailUrl: thumb,
          actionLabel: 'Undo',
          onAction: () => {
            restoreRecentlyViewedSnapshot(res.previousItems);
          },
        });
      }
      return;
    }

    if (activeCollection) {
      const colId = activeCollection.id;
      const colName = activeCollection.name;
      const propId = String(item.id);
      triggerSuccessHaptic();
      void toggleCollectionMembership(effectiveUserId, colId, propId).then((res) => {
        if (!res.added) {
          emitSavedActionToast({
            title: `Removed from ${colName}`,
            subtitle: item.title,
            thumbnailUrl: thumb,
            actionLabel: 'Undo',
            onAction: async () => {
              await addPropertyToCollection(effectiveUserId, colId, propId);
            },
          });
        }
      });
    }
  }, [actionSheetTarget, activeCollection, effectiveUserId]);

  const openActiveCollectionMenu = useCallback(() => {
    if (!activeCollection || isSystemCollectionId(activeCollection.id)) return;
    triggerSelectionHaptic();
    Alert.alert(
      activeCollection.name,
      `${activeCollectionHomes.length} ${
        activeCollectionHomes.length === 1 ? 'saved residence' : 'saved residences'
      }`,
      [
        {
          text: 'Rename Collection',
          onPress: () => handleOpenCreateModal(activeCollection),
        },
        {
          text: 'Delete Collection',
          style: 'destructive',
          onPress: () => {
            setSelectedCollectionId(null);
            void deleteCollection(effectiveUserId, activeCollection.id);
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  }, [activeCollection, activeCollectionHomes.length, effectiveUserId, handleOpenCreateModal]);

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
              <SpringHeartButton
                isSaved={isSaved}
                onToggle={() => handleCardHeartTap(item)}
                onLongPress={() => handleCardHeartLongPress(item)}
                variant="glass"
                size={36}
                accessibilityLabel={
                  isSaved
                    ? `Manage collections for ${item.title}`
                    : `Save ${item.title}`
                }
              />
            )
          }
        />

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleCardTap}
          accessibilityRole="button"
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
            <View
              style={[
                styles.addressRow,
                !compareMode &&
                  !scanLine &&
                  assignedNames.length === 0 &&
                  styles.cardBottomReserve,
              ]}
            >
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
            <Text
              style={[
                styles.scanLineText,
                !compareMode &&
                  assignedNames.length === 0 &&
                  styles.cardBottomReserve,
              ]}
              numberOfLines={1}
            >
              {scanLine}
            </Text>
          ) : null}

          {assignedNames.length > 0 ? (
            <View
              style={[
                styles.assignedCollectionsRow,
                !compareMode && styles.cardBottomReserve,
              ]}
            >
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

          {!compareMode ? (
            <TouchableOpacity
              style={styles.cardMoreBtn}
              onPress={(e) => {
                e.stopPropagation?.();
                openPropertyActionSheet(item, source);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel={`More options for ${item.title}`}
            >
              <Ionicons
                name="ellipsis-vertical"
                size={15}
                color={colors.inkSecondary}
              />
            </TouchableOpacity>
          ) : null}
        </TouchableOpacity>
      </View>
    );
  };

  const renderFilterToolbar = (totalCount: number, includeCompare = true) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.filterStrip}
      contentContainerStyle={styles.filterStripContent}
    >
      {(
        [
          { id: 'ALL', label: `All (${totalCount})` },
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

      {includeCompare ? (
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
      ) : null}
    </ScrollView>
  );

  const isRecentDrillIn = activeView === 'recent';
  const isCollectionDrillIn = activeView === 'homes' && Boolean(activeCollection);

  const backHeaderBtn = useMemo(() => {
    if (!isRecentDrillIn && !isCollectionDrillIn) return undefined;
    return (
      <TactilePressable
        scaleTo={0.92}
        onPress={handleExitDrillIn}
        accessibilityRole="button"
        accessibilityLabel="Back to Saved"
        style={styles.headerBackBtn}
      >
        <Ionicons name="chevron-back" size={19} color={colors.inkPrimary} />
      </TactilePressable>
    );
  }, [
    isRecentDrillIn,
    isCollectionDrillIn,
    handleExitDrillIn,
    styles.headerBackBtn,
    colors.inkPrimary,
  ]);

  if (loading) {
    return <SavedSkeleton />;
  }

  const visibleSavedCount = useMemo(
    () =>
      savedHomes.filter((item) => !unavailableIdSet.has(String(item.id))).length,
    [savedHomes, unavailableIdSet]
  );

  const headerEyebrowText = isRecentDrillIn
    ? `${enrichedRecentItems.length} ${
        enrichedRecentItems.length === 1 ? 'HOME VIEWED' : 'HOMES VIEWED'
      }`
    : activeCollection
      ? `SAVED COLLECTION · ${filteredAndSortedHomes.length} ${
          filteredAndSortedHomes.length === 1 ? 'HOME' : 'HOMES'
        }`
      : `${visibleSavedCount} ${
          visibleSavedCount === 1 ? 'SAVED RESIDENCE' : 'SAVED RESIDENCES'
        }`;

  const headerTitle = isRecentDrillIn
    ? 'Recently Viewed'
    : activeCollection
      ? activeCollection.name
      : 'Saved';

  const isDefaultFav = activeCollection?.id === BUILTIN_FAVORITES_ID;
  const showUnavailableBanner =
    Boolean(activeCollection) &&
    hiddenUnavailableCount > 0 &&
    dismissedHiddenCountByCol[activeCollection!.id] !== hiddenUnavailableCount;

  return (
    <View style={styles.root}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <FloatingCollapsibleHeader
        scrollY={scrollY}
        eyebrow={headerEyebrowText}
        title={headerTitle}
        leftAction={backHeaderBtn}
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
          {isRecentDrillIn ? (
            <>
              {enrichedRecentItems.length > 0 ? (
                <>
                  {/* Option 1 Row 1: Elevated AbodeMe Search Bar + Circular Clear */}
                  <View style={styles.recentSearchRow}>
                    <View style={styles.recentSearchBox}>
                      <Ionicons
                        name="search-outline"
                        size={17}
                        color={colors.inkMuted}
                        style={{ marginRight: 8 }}
                      />
                      <TextInput
                        value={recentSearchQuery}
                        onChangeText={setRecentSearchQuery}
                        placeholder="Search city, home, BHK..."
                        placeholderTextColor={colors.inkSubtle}
                        style={styles.recentSearchInput}
                        returnKeyType="search"
                        clearButtonMode="never"
                        accessibilityLabel="Search recently viewed homes"
                      />
                      {recentSearchQuery.length > 0 ? (
                        <TouchableOpacity
                          onPress={() => setRecentSearchQuery('')}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityRole="button"
                          accessibilityLabel="Clear search query"
                        >
                          <Ionicons
                            name="close-circle"
                            size={17}
                            color={colors.inkMuted}
                          />
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    <TouchableOpacity
                      onPress={handleClearRecent}
                      style={styles.recentTrashBtn}
                      activeOpacity={0.78}
                      accessibilityRole="button"
                      accessibilityLabel="Clear all recently viewed homes"
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={colors.inkSecondary}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Option 1 Row 2: Balanced Filters + Sort + Compare (fits cleanly on narrow screens) */}
                  <View style={styles.recentUtilityRow}>
                    <View style={styles.recentFilterGroup}>
                      {(
                        [
                          { id: 'ALL', label: `All (${enrichedRecentItems.length})` },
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
                              styles.compactFilterPill,
                              isSelected && styles.subFilterPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.compactFilterPillText,
                                isSelected && styles.subFilterPillTextActive,
                              ]}
                            >
                              {filter.label}
                            </Text>
                          </TactilePressable>
                        );
                      })}
                    </View>

                    <View style={styles.recentActionGroup}>
                      <TactilePressable
                        haptic="none"
                        scaleTo={0.96}
                        onPress={handleCycleSort}
                        accessibilityLabel={`Sort recently viewed, currently ${SORT_LABELS[sortMode]}`}
                        style={styles.compactUtilityPill}
                      >
                        <Ionicons
                          name="swap-vertical-outline"
                          size={12.5}
                          color={colors.inkSecondary}
                          style={{ marginRight: 4 }}
                        />
                        <Text style={styles.compactUtilityPillText}>
                          {COMPACT_SORT_LABELS[sortMode]}
                        </Text>
                      </TactilePressable>

                      <TactilePressable
                        scaleTo={0.96}
                        onPress={handleToggleCompareMode}
                        accessibilityLabel="Toggle side-by-side compare selection"
                        style={[
                          styles.compactUtilityPill,
                          compareMode && styles.comparePillActive,
                        ]}
                      >
                        <Ionicons
                          name="git-compare-outline"
                          size={12.5}
                          color={
                            compareMode ? colors.brandForeground : colors.inkSecondary
                          }
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[
                            styles.compactUtilityPillText,
                            compareMode && styles.comparePillTextActive,
                          ]}
                        >
                          {compareMode ? 'Cancel' : 'Compare'}
                        </Text>
                      </TactilePressable>
                    </View>
                  </View>
                </>
              ) : null}

              {enrichedRecentItems.length > 0 ? (
                filteredAndSortedRecent.length > 0 ? (
                  recentTimelineSections ? (
                    <View style={styles.timelineSectionsWrap}>
                      {recentTimelineSections.map((section) => (
                        <View key={section.label} style={styles.timelineSection}>
                          <View style={styles.timelineHeaderRow}>
                            <Text style={styles.timelineLabel}>
                              {section.label.toUpperCase()}
                            </Text>
                            <View style={styles.timelineCountPill}>
                              <Text style={styles.timelineCountText}>
                                {section.items.length}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.cardsList}>
                            {section.items.map((item) =>
                              renderPropertyCard(item, 'recent')
                            )}
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <View style={styles.cardsList}>
                      {filteredAndSortedRecent.map((item) =>
                        renderPropertyCard(item, 'recent')
                      )}
                    </View>
                  )
                ) : (
                  <View style={styles.emptyStateCard}>
                    <View style={styles.emptyIconBubble}>
                      <Ionicons
                        name="search-outline"
                        size={28}
                        color={colors.brandPrimary}
                      />
                    </View>
                    <Text style={styles.emptyTitle}>No matching viewed homes</Text>
                    <Text style={styles.emptySubtitle}>
                      Try clearing your search or switching back to All viewed residences.
                    </Text>
                    <TactilePressable
                      onPress={() => {
                        setRecentSearchQuery('');
                        setHomeSubFilter('ALL');
                      }}
                      style={styles.emptyActionButton}
                    >
                      <Text style={styles.emptyActionText}>Reset Search &amp; Filters</Text>
                    </TactilePressable>
                  </View>
                )
              ) : (
                <View style={styles.emptyStateCard}>
                  <View style={styles.emptyIconBubble}>
                    <Ionicons name="time-outline" size={32} color={colors.brandPrimary} />
                  </View>
                  <Text style={styles.emptyTitle}>No Recently Viewed Homes</Text>
                  <Text style={styles.emptySubtitle}>
                    Every residence you view on Explore or For You appears here so you can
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
          ) : isCollectionDrillIn && activeCollection ? (
            <>
              <CollectionDetailHeroCard
                userId={effectiveUserId}
                collection={activeCollection}
                homes={activeCollectionHomes}
                currency={currency}
                compareMode={compareMode}
                onToggleCompareMode={handleToggleCompareMode}
                onShareCollection={() => void handleShareCollection()}
                onManageCollection={openActiveCollectionMenu}
              />

              {activeCollectionHomes.length > 0
                ? renderFilterToolbar(activeCollectionHomes.length, false)
                : null}

              {showUnavailableBanner ? (
                <View style={styles.unavailableBanner}>
                  <Ionicons
                    name="information-circle-outline"
                    size={16}
                    color={colors.inkSecondary}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.unavailableBannerText}>
                    {hiddenUnavailableCount}{' '}
                    {hiddenUnavailableCount === 1
                      ? 'unavailable residence is hidden'
                      : 'unavailable residences are hidden'}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      triggerSelectionHaptic();
                      setDismissedHiddenCountByCol((prev) => ({
                        ...prev,
                        [activeCollection.id]: hiddenUnavailableCount,
                      }));
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss unavailable residences notice"
                  >
                    <Ionicons name="close" size={18} color={colors.inkSecondary} />
                  </TouchableOpacity>
                </View>
              ) : null}

              {filteredAndSortedHomes.length > 0 ? (
                <View style={styles.cardsList}>
                  {filteredAndSortedHomes.map((item) => renderPropertyCard(item, 'saved'))}
                </View>
              ) : activeCollectionHomes.length > 0 ? (
                <View style={styles.emptyStateCard}>
                  <View style={styles.emptyIconBubble}>
                    <Ionicons name="filter-outline" size={28} color={colors.brandPrimary} />
                  </View>
                  <Text style={styles.emptyTitle}>
                    No {homeSubFilter === 'RENT' ? 'rental' : 'for-sale'} homes here
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    Switch back to All ({activeCollectionHomes.length}) to see every saved
                    residence in &ldquo;{activeCollection.name}&rdquo;.
                  </Text>
                  <TactilePressable
                    onPress={() => setHomeSubFilter('ALL')}
                    style={styles.emptyActionButton}
                  >
                    <Text style={styles.emptyActionText}>
                      Show All ({activeCollectionHomes.length})
                    </Text>
                  </TactilePressable>
                </View>
              ) : (
                <View style={styles.emptyStateCard}>
                  <View style={styles.emptyIconBubble}>
                    <Ionicons
                      name={isDefaultFav ? 'heart-outline' : 'folder-open-outline'}
                      size={32}
                      color={colors.brandPrimary}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>
                    Nothing in &ldquo;{activeCollection.name}&rdquo; yet
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    Tap the heart on any residence while exploring, or use the folder icon on a
                    saved home to add it here.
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
              )}
            </>
          ) : (
            <>
              {/* 1. Horizontal Recently Viewed Rail */}
              <RecentlyViewedRail
                items={enrichedRecentItems}
                currency={currency}
                savedIdSet={savedIdSet}
                onPressViewAll={handleSelectRecent}
                onOpenProperty={handleOpenProperty}
                onToggleSave={handleCardHeartTap}
                onLongPressSave={handleCardHeartLongPress}
                onPressMore={(item) => openPropertyActionSheet(item, 'recent')}
              />

              {/* 2. AbodeMe Horizontal Split Collection Cards (Favorites, Tour Later & Custom) */}
              <CollectionListSection
                userId={effectiveUserId}
                collections={collections}
                savedHomes={savedHomes}
                unavailableIdSet={unavailableIdSet}
                onSelectCollection={handleSelectCollection}
                onPressCreate={() => handleOpenCreateModal(null)}
                onPressRename={(col) => handleOpenCreateModal(col)}
                onShareCollection={handleShareRootCollection}
                onOpenCoverPicker={(col, candidates) =>
                  setRootCoverPickerState({ collection: col, candidates })
                }
              />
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

      {/* Create / Rename Collection Modal */}
      <CreateCollectionModal
        visible={createColVisible}
        userId={effectiveUserId}
        editingCollection={editingCollection}
        onClose={() => {
          setEditingCollection(null);
          setCreateColVisible(false);
        }}
      />

      {rootCoverPickerState ? (
        <CollectionCoverPickerModal
          visible={Boolean(rootCoverPickerState)}
          collectionName={rootCoverPickerState.collection.name}
          candidates={rootCoverPickerState.candidates}
          selectedPropertyId={
            rootCoverPickerState.collection.cover_property_id ??
            rootCoverPickerState.candidates[0]?.propertyId ??
            null
          }
          hasCustomCover={Boolean(
            rootCoverPickerState.collection.cover_property_id
          )}
          onSelectProperty={(propertyId) => {
            setCollectionCover(
              effectiveUserId,
              rootCoverPickerState.collection.id,
              propertyId
            );
            triggerSuccessHaptic();
            setRootCoverPickerState(null);
          }}
          onResetDefault={() => {
            setCollectionCover(
              effectiveUserId,
              rootCoverPickerState.collection.id,
              null
            );
            triggerSuccessHaptic();
            setRootCoverPickerState(null);
          }}
          onClose={() => setRootCoverPickerState(null)}
        />
      ) : null}

      <SavedPropertyActionSheet
        visible={Boolean(actionSheetTarget)}
        source={actionSheetTarget?.source ?? 'recent'}
        property={actionSheetTarget?.item ?? null}
        currency={currency}
        isSaved={
          actionSheetTarget
            ? savedIdSet.has(String(actionSheetTarget.item.id))
            : false
        }
        collectionName={
          actionSheetTarget?.source === 'saved'
            ? activeCollection?.name ?? null
            : null
        }
        canSetAsCover={
          actionSheetTarget?.source === 'saved' &&
          activeCollectionCoverInfo.coverCandidates.length >= 2
        }
        isAlreadyCover={
          actionSheetTarget?.source === 'saved' &&
          activeCollectionCoverInfo.coverCandidates[0]?.propertyId ===
            String(actionSheetTarget.item.id)
        }
        onPressSaveToCollection={handleActionSaveToCollection}
        onPressSetAsCover={handleActionSetAsCover}
        onPressShare={handleActionShare}
        onPressRemove={handleActionRemove}
        onClose={() => setActionSheetTarget(null)}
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
    headerBackBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.floating,
      shadowOpacity: isDark ? 0.25 : 0.05,
      elevation: 2,
    },
    recentSearchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginBottom: 10,
    },
    recentSearchBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      height: 42,
      backgroundColor: colors.surface,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 13,
      ...shadows.card,
      shadowOpacity: isDark ? 0.2 : 0.04,
      elevation: 1,
    },
    recentSearchInput: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.inkPrimary,
      paddingVertical: 0,
    },
    recentTrashBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recentUtilityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
      marginBottom: 14,
    },
    recentFilterGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    recentActionGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    compactFilterPill: {
      paddingHorizontal: 10,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    compactFilterPillText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    compactUtilityPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 9.5,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    compactUtilityPillText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    timelineSectionsWrap: {
      width: '100%',
      gap: 18,
    },
    timelineSection: {
      width: '100%',
    },
    timelineHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      marginBottom: 10,
    },
    timelineLabel: {
      fontSize: 11.5,
      fontWeight: '800',
      letterSpacing: 0.9,
      color: colors.inkSecondary,
    },
    timelineCountPill: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: 9,
    },
    timelineCountText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.inkMuted,
    },
    unavailableBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : colors.surfaceSubtle,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 13,
      paddingVertical: 10.5,
      marginBottom: 14,
    },
    unavailableBannerText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkSecondary,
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
      position: 'relative',
    },
    cardBottomReserve: {
      paddingRight: 40,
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
    cardMoreBtn: {
      position: 'absolute',
      right: 12,
      bottom: 11,
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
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
      textAlign: 'center',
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
  });
