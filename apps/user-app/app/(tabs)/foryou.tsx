import React, { useState, useEffect, useCallback, useMemo, useRef, type ComponentRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  RefreshControl,
  StatusBar,
  type ListRenderItemInfo,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useAuth,
  getRecommendationRails,
  type RecommendationRails,
} from '@repo/api';
import {
  handleHeartLongPress,
  handleHeartTap,
  refreshSavedProperties,
  useSavedProperties,
} from '../../services/savedPropertiesStore';
import { getEffectiveProfileUserId } from '../../services/userProfileStore';
import { RecommendationEditorialCard } from '../../components/RecommendationEditorialCard';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';
import { ForYouSkeleton } from '../../components/navigation/TabSkeletons';
import {
  FloatingCollapsibleHeader,
  HEADER_EXPANDED_HEIGHT,
} from '../../components/ui/FloatingCollapsibleHeader';
import { TactilePressable } from '../../components/ui/TactilePressable';
import { SavedSearchesFeedSection } from '../../components/foryou/SavedSearchesFeedSection';
import {
  MarketPickerModal,
  type ForYouMarketSelection,
} from '../../components/foryou/MarketPickerModal';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { jumpToTabSync, openPropertyInstant } from '../../utils/navigation';
import {
  getAppCityPreference,
  getRecentlyViewedProperties,
  setAppCityPreference,
  type PreferredCityFilter,
} from '../../utils/localPersistence';
import { savedSearchesStore, type SavedSearchItem } from '../../services/savedSearchesStore';
import {
  ALL_DEMO_PROPERTIES,
  BANGALORE_PROPERTIES,
  DELHI_PROPERTIES,
  FOR_YOU_HERO_PROPERTIES,
  GOA_PROPERTIES,
  MUMBAI_PROPERTIES,
  RANCHI_PROPERTIES,
  type DemoProperty,
} from '../../data/mockProperties';

type CityFilter = PreferredCityFilter;
type LifestyleFilter = 'ALL' | 'VILLA' | 'PENTHOUSE' | 'APARTMENT' | 'RENT';

const CITY_DISPLAY_NAME: Record<CityFilter, { label: string; cityName: string }> = {
  all: { label: 'All India', cityName: 'Mumbai' },
  mumbai: { label: 'Mumbai', cityName: 'Mumbai' },
  bangalore: { label: 'Bangalore', cityName: 'Bangalore' },
  delhi: { label: 'New Delhi', cityName: 'New Delhi' },
  goa: { label: 'Goa', cityName: 'Goa' },
  ranchi: { label: 'Ranchi', cityName: 'Ranchi' },
};

interface LifestyleTabItem {
  id: LifestyleFilter;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const LIFESTYLE_TABS: readonly LifestyleTabItem[] = [
  { id: 'ALL', label: 'All', icon: 'grid-outline' },
  { id: 'VILLA', label: 'Villas', icon: 'home-outline' },
  { id: 'PENTHOUSE', label: 'Penthouses', icon: 'sparkles-outline' },
  { id: 'APARTMENT', label: 'Apartments', icon: 'layers-outline' },
  { id: 'RENT', label: 'For Rent', icon: 'key-outline' },
];

const HERO_ID_BY_CITY: Record<CityFilter, string> = {
  all: 'hero-all-lodha',
  mumbai: 'hero-mumbai-lodha',
  bangalore: 'hero-blr-golfshire',
  delhi: 'hero-delhi-camellias',
  goa: 'hero-goa-villa',
  ranchi: 'hero-rnc-1',
};

const HERO_REASONS_BY_CITY: Record<CityFilter, string> = {
  all: 'Flagship sea-facing sky residence matching your architectural profile',
  mumbai: 'Unobstructed Arabian Sea vistas on Altamount Road',
  bangalore: 'Championship 18-hole golf course estate near Nandi Hills',
  delhi: 'Private elevator lobby overlooking sanctuary golf greens',
  goa: 'Restored Portuguese heritage estate with private courtyard pool',
  ranchi: 'Waterfront architectural villa overlooking Kanke Lake',
};

const VELOCITY_LABELS = [
  'High Demand · 18 Tours',
  'Fast Mover · 34 Saves',
  'Price Reduced -5%',
  'Top 1% Viewed',
  '12 Inquiries Today',
  '4 Active Offers',
] as const;

const PERSONALIZED_REASONS = [
  'Open floor plan with floor-to-ceiling glazing',
  'Private infinity terrace and panoramic skyline views',
  'Smart-home automation with dedicated wellness suite',
  'Quiet landscaped enclave with 24/7 concierge',
  'Matches your preferred price band and layout specs',
  'Private elevator foyer with bespoke stone finishes',
] as const;

const ARCHITECTURAL_REASONS = [
  'Cantilevered glass volume maximizing natural daylight',
  'Double-height living room with travertine stone work',
  'Biophilic courtyard architecture with seamless indoor-outdoor flow',
  'Minimalist pavilion geometry framing tranquil horizons',
  'Bespoke timber millwork and sculptural staircase',
  'Heritage facade restored with contemporary interiors',
] as const;

interface CuratedProperty extends DemoProperty {
  matchScore?: number;
  matchReason?: string;
  velocityBadge?: string;
}

function getLocalPoolForCity(city: CityFilter): DemoProperty[] {
  if (city === 'mumbai') return MUMBAI_PROPERTIES;
  if (city === 'bangalore') return BANGALORE_PROPERTIES;
  if (city === 'delhi') return DELHI_PROPERTIES;
  if (city === 'goa') return GOA_PROPERTIES;
  if (city === 'ranchi') return RANCHI_PROPERTIES;
  return ALL_DEMO_PROPERTIES;
}

function matchesLifestyle(item: CuratedProperty, lifestyle: LifestyleFilter): boolean {
  if (lifestyle === 'ALL') return true;
  if (lifestyle === 'RENT') return item.list_type === 'RENT';
  return String(item.prop_type || '').toUpperCase() === lifestyle;
}

function normalizeCityKey(raw?: string | null): CityFilter | null {
  if (!raw) return null;
  const s = raw.toLowerCase();
  if (s.includes('mumbai') || s.includes('bombay') || s.includes('worli') || s.includes('bandra')) {
    return 'mumbai';
  }
  if (s.includes('bangalore') || s.includes('bengaluru') || s.includes('indiranagar')) {
    return 'bangalore';
  }
  if (s.includes('delhi') || s.includes('gurugram') || s.includes('gurgaon') || s.includes('ncr')) {
    return 'delhi';
  }
  if (s.includes('goa') || s.includes('assagao')) {
    return 'goa';
  }
  if (s.includes('ranchi') || s.includes('kanke')) {
    return 'ranchi';
  }
  return null;
}

function inferMarketFromActivity(
  savedPropertyIds: Set<string>,
  savedSearches: SavedSearchItem[]
): CityFilter {
  const scores: Record<Exclude<CityFilter, 'all'>, number> = {
    mumbai: 0,
    bangalore: 0,
    delhi: 0,
    goa: 0,
    ranchi: 0,
  };

  for (const recent of getRecentlyViewedProperties()) {
    const key = normalizeCityKey(recent.city || recent.address);
    if (key && key !== 'all') scores[key] += 3;
  }

  for (const propId of savedPropertyIds) {
    const match = ALL_DEMO_PROPERTIES.find((p) => p.id === propId);
    const key = normalizeCityKey(match?.city || match?.address);
    if (key && key !== 'all') scores[key] += 2;
  }

  for (const search of savedSearches) {
    const key = normalizeCityKey(search.query || search.search_query || search.name);
    if (key && key !== 'all') scores[key] += 1;
  }

  let bestCity: CityFilter = 'all';
  let bestScore = 0;
  (Object.keys(scores) as Array<Exclude<CityFilter, 'all'>>).forEach((k) => {
    if (scores[k] > bestScore) {
      bestScore = scores[k];
      bestCity = k;
    }
  });

  return bestScore > 0 ? bestCity : 'all';
}

const RAIL_SNAP_INTERVAL = 292 + 14;

const ForYouScreenContent = React.memo(function ForYouScreenContent() {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [marketSelection, setMarketSelection] = useState<ForYouMarketSelection>(() => {
    const pref = getAppCityPreference();
    return pref === 'all' ? 'auto' : pref;
  });
  const lastPrefCityRef = useRef<PreferredCityFilter>(getAppCityPreference());
  const [marketModalVisible, setMarketModalVisible] = useState(false);

  const [selectedLifestyle, setSelectedLifestyle] = useState<LifestyleFilter>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const effectiveUserId = getEffectiveProfileUserId(user?.id);
  const { idSet: savedPropertyIds } = useSavedProperties(effectiveUserId);
  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>(() =>
    savedSearchesStore.getSearches()
  );
  const [liveRails, setLiveRails] = useState<RecommendationRails | null>(null);
  const [recentTick, setRecentTick] = useState(0);

  const navLockRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollViewRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);

  const scrollY = useSharedValue(0);
  const pulseOpacity = useSharedValue(1);

  useEffect(() => {
    const unsubSearches = savedSearchesStore.subscribe((list) => setSavedSearches(list));
    savedSearchesStore.syncWithRemote(user?.id);
    return () => {
      unsubSearches();
    };
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      const latestPref = getAppCityPreference();
      if (latestPref !== lastPrefCityRef.current) {
        lastPrefCityRef.current = latestPref;
        setMarketSelection(latestPref === 'all' ? 'auto' : latestPref);
      }
      setRecentTick((t) => t + 1);
    }, [])
  );

  useEffect(() => {
    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0.35, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(scrollY);
      cancelAnimation(pulseOpacity);
      if (navLockTimerRef.current) {
        clearTimeout(navLockTimerRef.current);
      }
    };
  }, [scrollY, pulseOpacity]);

  const pulseDotStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const todayFormattedDate = useMemo(() => {
    return new Date()
      .toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })
      .toUpperCase();
  }, []);

  // Saved Properties are synced across tabs automatically via useSavedProperties(effectiveUserId)

  const inferredCity = useMemo(
    () => inferMarketFromActivity(savedPropertyIds, savedSearches),
    [savedPropertyIds, savedSearches, recentTick]
  );

  const effectiveCity: CityFilter =
    marketSelection === 'auto' ? inferredCity : marketSelection;

  const currentCityMeta = CITY_DISPLAY_NAME[effectiveCity] || CITY_DISPLAY_NAME.all;

  // Hydrate live recommendation rails asynchronously without blocking Frame 1
  useEffect(() => {
    let cancelled = false;
    const cityParam = effectiveCity === 'all' ? undefined : currentCityMeta.cityName;

    getRecommendationRails(user?.id, cityParam)
      .then((rails) => {
        if (!cancelled && rails) {
          setLiveRails(rails);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user?.id, effectiveCity, currentCityMeta.cityName]);

  const resolvePoolProperty = useCallback(
    (propertyId: string) => {
      const pid = String(propertyId || '');
      if (!pid) return null;
      const allLive = [
        ...(liveRails?.topPick?.property ? [liveRails.topPick.property] : []),
        ...(liveRails?.forYou ?? []).map((r) => r.property).filter(Boolean),
        ...(liveRails?.trending ?? []).map((r) => r.property).filter(Boolean),
      ];
      return (
        allLive.find((p: any) => String(p.id) === pid) ||
        ALL_DEMO_PROPERTIES.find((p) => String(p.id) === pid) ||
        pid
      );
    },
    [liveRails]
  );

  const handleToggleSave = useCallback(
    async (propertyId: string) => {
      const resolved = resolvePoolProperty(propertyId);
      if (!resolved) return;
      await handleHeartTap(effectiveUserId, resolved);
    },
    [effectiveUserId, resolvePoolProperty]
  );

  const handleLongPressSave = useCallback(
    (propertyId: string) => {
      const resolved = resolvePoolProperty(propertyId);
      if (!resolved) return;
      handleHeartLongPress(effectiveUserId, resolved);
    },
    [effectiveUserId, resolvePoolProperty]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const cityParam = effectiveCity === 'all' ? undefined : currentCityMeta.cityName;
    try {
      const [rails] = await Promise.all([
        getRecommendationRails(user?.id, cityParam).catch(() => null),
        refreshSavedProperties(effectiveUserId, true),
        savedSearchesStore.syncWithRemote(user?.id),
      ]);
      if (rails) setLiveRails(rails);
      setRecentTick((t) => t + 1);
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, effectiveUserId, effectiveCity, currentCityMeta.cityName]);

  const handleOpenProperty = useCallback(
    (item: CuratedProperty | any) => {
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

  const handleSelectMarket = useCallback((next: ForYouMarketSelection) => {
    setMarketSelection(next);
    const persisted = next === 'auto' ? 'all' : next;
    lastPrefCityRef.current = persisted;
    setAppCityPreference(persisted);
  }, []);

  const handleSelectLifestyle = useCallback(
    (lifestyleId: LifestyleFilter) => {
      if (lifestyleId === selectedLifestyle) return;
      triggerSelectionHaptic();
      setSelectedLifestyle(lifestyleId);
    },
    [selectedLifestyle]
  );

  const handleExploreOnMap = useCallback(() => {
    triggerSelectionHaptic();
    const targetRegionCity = effectiveCity === 'all' ? 'Mumbai' : currentCityMeta.cityName;
    const filters: Record<string, any> = {};
    if (selectedLifestyle === 'RENT') {
      filters.list_type = 'RENT';
    } else if (selectedLifestyle !== 'ALL') {
      filters.prop_type = selectedLifestyle;
    }

    const searchPayload: SavedSearchItem = {
      id: `foryou-jump-${effectiveCity}-${selectedLifestyle}`,
      name:
        effectiveCity === 'all'
          ? 'Curated India Residences'
          : `${currentCityMeta.cityName} Curated`,
      query: targetRegionCity,
      filters,
      notification_frequency: 'INSTANT',
      created_at: new Date().toISOString(),
    };

    savedSearchesStore.triggerRunOnMap(searchPayload);
    jumpToTabSync(navigation, router, 'index');
  }, [effectiveCity, selectedLifestyle, currentCityMeta.cityName, navigation, router]);

  const handleRunSearchOnMap = useCallback(
    (search: SavedSearchItem) => {
      triggerSelectionHaptic();
      savedSearchesStore.triggerRunOnMap(search);
      jumpToTabSync(navigation, router, 'index');
    },
    [navigation, router]
  );

  // Local instant pool + live RPC enrichment
  const cityPool = useMemo(() => getLocalPoolForCity(effectiveCity), [effectiveCity]);

  const filteredPool = useMemo(
    () => cityPool.filter((prop) => matchesLifestyle(prop, selectedLifestyle)),
    [cityPool, selectedLifestyle]
  );

  const topPick: CuratedProperty | null = useMemo(() => {
    if (selectedLifestyle === 'ALL') {
      const heroId = HERO_ID_BY_CITY[effectiveCity];
      const matchedHero =
        FOR_YOU_HERO_PROPERTIES.find((p) => p.id === heroId) ||
        FOR_YOU_HERO_PROPERTIES[0];
      if (matchedHero) {
        return {
          ...matchedHero,
          matchScore: 99,
          matchReason: HERO_REASONS_BY_CITY[effectiveCity],
        };
      }
      if (liveRails?.topPick?.property) {
        return {
          ...liveRails.topPick.property,
          matchScore: liveRails.topPick.matchScore,
          matchReason: liveRails.topPick.matchReason,
        };
      }
    }

    if (filteredPool.length > 0) {
      const candidate = filteredPool[0];
      return {
        ...candidate,
        matchScore: 98,
        matchReason: PERSONALIZED_REASONS[0],
      };
    }

    return null;
  }, [effectiveCity, selectedLifestyle, liveRails, filteredPool]);

  const personalizedProperties: CuratedProperty[] = useMemo(() => {
    const liveItems: CuratedProperty[] = (liveRails?.forYou ?? [])
      .filter((r) => Boolean(r.property))
      .map((r) => ({
        ...(r.property as DemoProperty),
        matchScore: r.matchScore,
        matchReason: r.matchReason,
      }))
      .filter((p) => matchesLifestyle(p, selectedLifestyle));

    return liveItems.length >= 3
      ? liveItems
      : filteredPool.slice(0, 8).map((prop, idx) => ({
          ...prop,
          matchScore: Math.max(92, 98 - (idx % 5)),
          matchReason: PERSONALIZED_REASONS[idx % PERSONALIZED_REASONS.length],
        }));
  }, [liveRails, selectedLifestyle, filteredPool]);

  const trendingProperties: CuratedProperty[] = useMemo(() => {
    const liveItems: CuratedProperty[] = (liveRails?.trending ?? [])
      .filter((r) => Boolean(r.property))
      .map((r, idx) => ({
        ...(r.property as DemoProperty),
        matchScore: r.matchScore,
        matchReason: r.matchReason,
        velocityBadge: VELOCITY_LABELS[idx % VELOCITY_LABELS.length],
      }))
      .filter((p) => matchesLifestyle(p, selectedLifestyle));

    if (liveItems.length >= 3) return liveItems;

    const startIdx = Math.min(3, Math.max(0, filteredPool.length - 8));
    return filteredPool.slice(startIdx, startIdx + 8).map((prop, idx) => ({
      ...prop,
      matchScore: Math.max(90, 96 - (idx % 6)),
      velocityBadge: VELOCITY_LABELS[idx % VELOCITY_LABELS.length],
      matchReason: `High buyer velocity in ${prop.city || currentCityMeta.cityName}`,
    }));
  }, [liveRails, selectedLifestyle, filteredPool, currentCityMeta.cityName]);

  const architecturalProperties: CuratedProperty[] = useMemo(() => {
    const offset = Math.min(6, Math.max(0, filteredPool.length - 7));
    const slice = filteredPool.slice(offset, offset + 7);
    const pool = slice.length > 0 ? slice : filteredPool.slice(0, 7);
    return pool.map((prop, idx) => ({
      ...prop,
      matchScore: Math.max(91, 97 - (idx % 4)),
      matchReason: ARCHITECTURAL_REASONS[idx % ARCHITECTURAL_REASONS.length],
    }));
  }, [filteredPool]);

  const verticalFeedProperties: CuratedProperty[] = useMemo(() => {
    const seen = new Set<string>();
    const results: CuratedProperty[] = [];
    const candidates = [...filteredPool];
    for (let i = 0; i < candidates.length && results.length < 4; i++) {
      const prop = candidates[i];
      if (!prop?.id || seen.has(prop.id) || prop.id === topPick?.id) continue;
      seen.add(prop.id);
      results.push({
        ...prop,
        matchScore: Math.max(91, 97 - i),
        matchReason: PERSONALIZED_REASONS[(i + 2) % PERSONALIZED_REASONS.length],
      });
    }
    return results;
  }, [filteredPool, topPick?.id]);

  const renderRailItem = useCallback(
    ({ item }: ListRenderItemInfo<CuratedProperty>) => (
      <RecommendationEditorialCard
        item={item}
        variant="rail"
        matchScore={item.matchScore}
        matchReason={item.matchReason}
        isSaved={savedPropertyIds.has(item.id)}
        onSaveToggle={() => handleToggleSave(item.id)}
        onSaveLongPress={() => handleLongPressSave(item.id)}
        onPress={() => handleOpenProperty(item)}
        style={styles.railCardMargin}
      />
    ),
    [savedPropertyIds, handleToggleSave, handleLongPressSave, handleOpenProperty, styles.railCardMargin]
  );

  const renderTrendingItem = useCallback(
    ({ item }: ListRenderItemInfo<CuratedProperty>) => (
      <RecommendationEditorialCard
        item={item}
        variant="rail"
        velocityBadge={item.velocityBadge}
        matchScore={item.matchScore}
        matchReason={item.matchReason}
        isSaved={savedPropertyIds.has(item.id)}
        onSaveToggle={() => handleToggleSave(item.id)}
        onSaveLongPress={() => handleLongPressSave(item.id)}
        onPress={() => handleOpenProperty(item)}
        style={styles.railCardMargin}
      />
    ),
    [savedPropertyIds, handleToggleSave, handleLongPressSave, handleOpenProperty, styles.railCardMargin]
  );

  const keyPersonalized = useCallback((item: CuratedProperty) => `p-${item.id}`, []);
  const keyTrending = useCallback((item: CuratedProperty) => `t-${item.id}`, []);
  const keyArchitectural = useCallback((item: CuratedProperty) => `a-${item.id}`, []);

  const liveAiPill = useMemo(
    () => (
      <View style={styles.aiPill}>
        <Animated.View style={[styles.aiPulseDot, pulseDotStyle]} />
        <Ionicons name="sparkles" size={12} color={colors.brandPrimary} style={{ marginRight: 4 }} />
        <Text style={styles.aiPillText}>AI Curated</Text>
      </View>
    ),
    [pulseDotStyle, styles, colors.brandPrimary]
  );

  const handleScrollToTop = useCallback(() => {
    triggerSelectionHaptic();
    (scrollViewRef.current as any)?.scrollTo?.({ y: 0, animated: true });
  }, []);

  const hasEmptyFilter = filteredPool.length === 0;
  const inferredDisplayLabel = CITY_DISPLAY_NAME[inferredCity]?.label || 'All India';
  const marketPillLabel =
    marketSelection === 'auto'
      ? inferredCity === 'all'
        ? 'India · Auto'
        : `${currentCityMeta.label} · Auto`
      : currentCityMeta.label;

  return (
    <View style={styles.root}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <FloatingCollapsibleHeader
        scrollY={scrollY}
        eyebrow={todayFormattedDate}
        title="Curated for You"
        rightAction={liveAiPill}
        onPressCollapsed={handleScrollToTop}
      />

      <Animated.ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + HEADER_EXPANDED_HEIGHT + 4 },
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
        {/* Compact Market Override + Lifestyle Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.lifestyleStripContent}
          style={styles.lifestyleStrip}
        >
              <TactilePressable
                scaleTo={0.96}
                onPress={() => setMarketModalVisible(true)}
                accessibilityLabel={`Market scope: ${marketPillLabel}. Tap to change.`}
                style={styles.marketPill}
              >
                <Ionicons
                  name="location"
                  size={13}
                  color={colors.brandPrimary}
                  style={{ marginRight: 5 }}
                />
                <Text style={styles.marketPillText}>{marketPillLabel}</Text>
                <Ionicons
                  name="chevron-down"
                  size={12}
                  color={colors.inkMuted}
                  style={{ marginLeft: 4 }}
                />
              </TactilePressable>

              <View style={styles.stripDivider} />

              {LIFESTYLE_TABS.map((tab) => {
                const isActive = selectedLifestyle === tab.id;
                return (
                  <TactilePressable
                    key={tab.id}
                    haptic="none"
                    scaleTo={0.96}
                    onPress={() => handleSelectLifestyle(tab.id)}
                    accessibilityLabel={`Filter by ${tab.label}`}
                    style={[
                      styles.lifestylePill,
                      isActive ? styles.lifestylePillActive : styles.lifestylePillInactive,
                    ]}
                  >
                    <Ionicons
                      name={tab.icon}
                      size={12.5}
                      color={isActive ? colors.brandPrimary : colors.inkMuted}
                      style={{ marginRight: 5 }}
                    />
                    <Text
                      style={[
                        styles.lifestylePillText,
                        isActive
                          ? styles.lifestylePillTextActive
                          : styles.lifestylePillTextInactive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>

            {/* Empty Filter Recovery Card */}
            {hasEmptyFilter ? (
              <View style={styles.emptyFilterCard}>
                <View style={styles.emptyFilterIconWrap}>
                  <Ionicons name="options-outline" size={24} color={colors.brandPrimary} />
                </View>
                <Text style={styles.emptyFilterTitle}>No residences match this filter</Text>
                <Text style={styles.emptyFilterSubtitle}>
                  Try switching lifestyle preferences or explore all curated homes in{' '}
                  {effectiveCity === 'all' ? 'India' : currentCityMeta.cityName}.
                </Text>
                <TactilePressable
                  onPress={() => setSelectedLifestyle('ALL')}
                  style={styles.emptyResetButton}
                >
                  <Text style={styles.emptyResetText}>
                    Show all in{' '}
                    {effectiveCity === 'all' ? 'All India' : currentCityMeta.cityName}
                  </Text>
                </TactilePressable>
              </View>
            ) : (
              <>
                {/* SECTION 1: Today's Spotlight Hero */}
                {topPick && (
                  <View style={styles.sectionContainer}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.sectionTitleWrap}>
                        <Text style={styles.spotlightOverline}>TODAY&apos;S SPOTLIGHT</Text>
                        <Text style={styles.sectionTitle}>
                          {effectiveCity === 'all'
                            ? 'Architectural Masterpiece'
                            : `Premier ${currentCityMeta.cityName} Residence`}
                        </Text>
                      </View>

                      <TactilePressable
                        onPress={handleExploreOnMap}
                        style={styles.mapLinkPill}
                        accessibilityLabel="Explore spotlight on map"
                      >
                        <Ionicons
                          name="map-outline"
                          size={13}
                          color={colors.inkPrimary}
                          style={{ marginRight: 4 }}
                        />
                        <Text style={styles.mapLinkText}>Explore on Map</Text>
                      </TactilePressable>
                    </View>

                    <View style={styles.heroWrap}>
                      <RecommendationEditorialCard
                        item={topPick}
                        variant="hero"
                        matchScore={topPick.matchScore || 99}
                        matchReason={topPick.matchReason}
                        isSaved={savedPropertyIds.has(topPick.id)}
                        onSaveToggle={() => handleToggleSave(topPick.id)}
                        onSaveLongPress={() => handleLongPressSave(topPick.id)}
                        onPress={() => handleOpenProperty(topPick)}
                      />
                    </View>
                  </View>
                )}

                {/* SECTION 2: Matched to Your Taste */}
                {personalizedProperties.length > 0 && (
                  <View style={styles.sectionContainer}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.sectionTitleWrap}>
                        <View style={styles.sectionTitleWithIcon}>
                          <Ionicons
                            name="sparkles"
                            size={16}
                            color={colors.brandPrimary}
                            style={{ marginRight: 6 }}
                          />
                          <Text style={styles.sectionTitle}>Matched to Your Taste</Text>
                        </View>
                        <Text style={styles.sectionSubtitle}>
                          Curated from your price range, spatial taste, and saves
                        </Text>
                      </View>

                      <TactilePressable
                        onPress={handleExploreOnMap}
                        style={styles.inlineMapAction}
                      >
                        <Text style={styles.inlineMapActionText}>Map</Text>
                        <Ionicons name="chevron-forward" size={14} color={colors.brandPrimary} />
                      </TactilePressable>
                    </View>

                    <FlatList
                      horizontal
                      data={personalizedProperties}
                      keyExtractor={keyPersonalized}
                      renderItem={renderRailItem}
                      extraData={savedPropertyIds}
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.railContent}
                      snapToInterval={RAIL_SNAP_INTERVAL}
                      snapToAlignment="start"
                      decelerationRate="fast"
                      initialNumToRender={3}
                      maxToRenderPerBatch={3}
                      windowSize={4}
                      removeClippedSubviews={false}
                    />
                  </View>
                )}

                {/* INLINE SAVED SEARCHES: Below Matched to Your Taste & Above High-Demand */}
                {savedSearches.length > 0 && (
                  <SavedSearchesFeedSection
                    embeddedSection={true}
                    searches={savedSearches}
                    savedPropertyIds={savedPropertyIds}
                    onToggleSaveProperty={handleToggleSave}
                    onLongPressSaveProperty={handleLongPressSave}
                    onOpenProperty={handleOpenProperty}
                    onRunSearchOnMap={handleRunSearchOnMap}
                    onExploreOnMap={handleExploreOnMap}
                  />
                )}

                {/* SECTION 3: High-Demand in [City] */}
                {trendingProperties.length > 0 && (
                  <View style={styles.sectionContainer}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.sectionTitleWrap}>
                        <View style={styles.sectionTitleWithIcon}>
                          <Ionicons
                            name="flame"
                            size={17}
                            color={colors.luxuryAccent}
                            style={{ marginRight: 6 }}
                          />
                          <Text style={styles.sectionTitle}>
                            {effectiveCity === 'all'
                              ? 'High-Demand Across India'
                              : `High-Demand in ${currentCityMeta.cityName}`}
                          </Text>
                        </View>
                        <Text style={styles.sectionSubtitle}>
                          Fastest-moving homes by tour requests and recent saves
                        </Text>
                      </View>

                      <TactilePressable
                        onPress={handleExploreOnMap}
                        style={styles.inlineMapAction}
                      >
                        <Text style={styles.inlineMapActionText}>Map</Text>
                        <Ionicons name="chevron-forward" size={14} color={colors.brandPrimary} />
                      </TactilePressable>
                    </View>

                    <FlatList
                      horizontal
                      data={trendingProperties}
                      keyExtractor={keyTrending}
                      renderItem={renderTrendingItem}
                      extraData={savedPropertyIds}
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.railContent}
                      snapToInterval={RAIL_SNAP_INTERVAL}
                      snapToAlignment="start"
                      decelerationRate="fast"
                      initialNumToRender={3}
                      maxToRenderPerBatch={3}
                      windowSize={4}
                      removeClippedSubviews={false}
                    />
                  </View>
                )}

                {/* SECTION 4: Architectural Highlights */}
                {architecturalProperties.length > 0 && (
                  <View style={styles.sectionContainer}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.sectionTitleWrap}>
                        <View style={styles.sectionTitleWithIcon}>
                          <Ionicons
                            name="cube-outline"
                            size={17}
                            color={colors.inkPrimary}
                            style={{ marginRight: 6 }}
                          />
                          <Text style={styles.sectionTitle}>Architectural Highlights</Text>
                        </View>
                        <Text style={styles.sectionSubtitle}>
                          Signature glass pavilions, heritage estates, and sky villas
                        </Text>
                      </View>
                    </View>

                    <FlatList
                      horizontal
                      data={architecturalProperties}
                      keyExtractor={keyArchitectural}
                      renderItem={renderRailItem}
                      extraData={savedPropertyIds}
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.railContent}
                      snapToInterval={RAIL_SNAP_INTERVAL}
                      snapToAlignment="start"
                      decelerationRate="fast"
                      initialNumToRender={3}
                      maxToRenderPerBatch={3}
                      windowSize={4}
                      removeClippedSubviews={false}
                    />
                  </View>
                )}

                {/* SECTION 5: Explore Curated Residences */}
                {verticalFeedProperties.length > 0 && (
                  <View style={styles.sectionContainer}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.sectionTitleWrap}>
                        <Text style={styles.sectionTitle}>Explore Curated Residences</Text>
                        <Text style={styles.sectionSubtitle}>
                          Swipe through galleries or tap any home for full specifications
                        </Text>
                      </View>
                    </View>

                    <View style={styles.feedStack}>
                      {verticalFeedProperties.map((item) => (
                        <RecommendationEditorialCard
                          key={`feed-${item.id}`}
                          item={item}
                          variant="feed"
                          matchScore={item.matchScore}
                          matchReason={item.matchReason}
                          isSaved={savedPropertyIds.has(item.id)}
                          onSaveToggle={() => handleToggleSave(item.id)}
                          onSaveLongPress={() => handleLongPressSave(item.id)}
                          onPress={() => handleOpenProperty(item)}
                        />
                      ))}
                    </View>
                  </View>
                )}

                {/* Bottom Map Discovery Banner */}
                <View style={styles.mapBannerWrap}>
                  <TactilePressable
                    onPress={handleExploreOnMap}
                    scaleTo={0.985}
                    style={styles.mapBannerCard}
                  >
                    <View style={styles.mapBannerIcon}>
                      <Ionicons name="compass" size={22} color="#0B1618" />
                    </View>
                    <View style={styles.mapBannerTextWrap}>
                      <Text style={styles.mapBannerTitle}>
                        Explore All on Interactive Map
                      </Text>
                      <Text style={styles.mapBannerSubtitle}>
                        Draw custom boundaries and inspect live prices across{' '}
                        {effectiveCity === 'all' ? '5 luxury cities' : currentCityMeta.cityName}
                      </Text>
                    </View>
                    <Ionicons name="arrow-forward-circle" size={26} color={colors.executiveAccent} />
                  </TactilePressable>
                </View>
              </>
            )}

        <View style={styles.bottomSpacer} />
      </Animated.ScrollView>

      <MarketPickerModal
        visible={marketModalVisible}
        selection={marketSelection}
        inferredCityLabel={inferredDisplayLabel}
        onSelect={handleSelectMarket}
        onClose={() => setMarketModalVisible(false)}
      />
    </View>
  );
});

const ForYouScreen = React.memo(
  function ForYouScreen() {
    return (
      <LazyTabScreen
        component={ForYouScreenContent}
        respectTopInset={true}
        fallback={<ForYouSkeleton />}
      />
    );
  },
  () => true
);

export default ForYouScreen;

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
      paddingBottom: 36,
    },
    aiPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      ...shadows.floating,
      shadowOpacity: isDark ? 0.25 : 0.05,
      elevation: 2,
    },
    aiPulseDot: {
      width: 6.5,
      height: 6.5,
      borderRadius: 3.5,
      backgroundColor: colors.brandPrimary,
      marginRight: 6,
    },
    aiPillText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.inkPrimary,
      letterSpacing: -0.1,
    },

    // Market + Lifestyle Strip
    lifestyleStrip: {
      marginBottom: 20,
    },
    lifestyleStripContent: {
      paddingHorizontal: 16,
      alignItems: 'center',
      gap: 8,
    },
    marketPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6.5,
      paddingHorizontal: 12,
      borderRadius: RADII.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      ...shadows.floating,
      shadowOpacity: isDark ? 0.22 : 0.05,
      elevation: 2,
    },
    marketPillText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    stripDivider: {
      width: 1,
      height: 18,
      backgroundColor: colors.borderHairline,
      marginHorizontal: 2,
    },
    lifestylePill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6.5,
      paddingHorizontal: 12,
      borderRadius: RADII.pill,
      borderWidth: 1,
    },
    lifestylePillActive: {
      backgroundColor: colors.brandSoft,
      borderColor: colors.brandBorder,
    },
    lifestylePillInactive: {
      backgroundColor: colors.surfaceSubtle,
      borderColor: 'transparent',
    },
    lifestylePillText: {
      fontSize: 12.5,
      fontWeight: '600',
    },
    lifestylePillTextActive: {
      color: colors.brandPrimary,
      fontWeight: '700',
    },
    lifestylePillTextInactive: {
      color: colors.inkMuted,
    },

    // Sections
    sectionContainer: {
      marginBottom: 28,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginBottom: 12,
      gap: 12,
    },
    sectionTitleWrap: {
      flex: 1,
    },
    spotlightOverline: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.brandPrimary,
      letterSpacing: 0.9,
      marginBottom: 3,
    },
    sectionTitleWithIcon: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 2,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.inkPrimary,
      letterSpacing: -0.35,
    },
    sectionSubtitle: {
      fontSize: 12.5,
      color: colors.inkMuted,
      fontWeight: '500',
      lineHeight: 17,
    },
    mapLinkPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: RADII.pill,
    },
    mapLinkText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.inkPrimary,
    },
    inlineMapAction: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 4,
      paddingHorizontal: 4,
    },
    inlineMapActionText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.brandPrimary,
      marginRight: 2,
    },
    heroWrap: {
      paddingHorizontal: 16,
      alignItems: 'center',
    },
    railContent: {
      paddingHorizontal: 16,
      paddingVertical: 2,
    },
    railCardMargin: {
      marginRight: 14,
    },
    feedStack: {
      paddingHorizontal: 16,
      gap: 16,
      alignItems: 'center',
    },

    // Empty Filter State
    emptyFilterCard: {
      marginHorizontal: 16,
      marginTop: 8,
      backgroundColor: colors.surface,
      borderRadius: RADII.feedCard,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      padding: 24,
      alignItems: 'center',
      ...shadows.card,
    },
    emptyFilterIconWrap: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.brandSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    emptyFilterTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 6,
    },
    emptyFilterSubtitle: {
      fontSize: 13.5,
      color: colors.inkMuted,
      textAlign: 'center',
      lineHeight: 19,
      marginBottom: 16,
    },
    emptyResetButton: {
      backgroundColor: colors.brandPrimary,
      paddingVertical: 11,
      paddingHorizontal: 20,
      borderRadius: RADII.pill,
    },
    emptyResetText: {
      color: colors.brandForeground,
      fontSize: 13.5,
      fontWeight: '700',
    },

    // Bottom Map CTA
    mapBannerWrap: {
      paddingHorizontal: 16,
      marginTop: 4,
    },
    mapBannerCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.executiveBg,
      borderWidth: 1,
      borderColor: isDark ? colors.borderHairline : '#2A393F',
      borderRadius: RADII.card,
      padding: 16,
      gap: 12,
      ...shadows.hero,
    },
    mapBannerIcon: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.executiveAccent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mapBannerTextWrap: {
      flex: 1,
    },
    mapBannerTitle: {
      color: colors.executiveText,
      fontSize: 15,
      fontWeight: '700',
      marginBottom: 2,
    },
    mapBannerSubtitle: {
      color: 'rgba(245, 244, 240, 0.72)',
      fontSize: 12,
      lineHeight: 16,
    },
    bottomSpacer: {
      height: 24,
    },
  });
