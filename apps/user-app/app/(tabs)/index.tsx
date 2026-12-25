import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  Alert,
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  Linking,
  StatusBar,
  Platform,
  Animated as RNAnimated,
} from 'react-native';
import Animated, {
  Easing,
  useSharedValue,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  withTiming,
  withSpring,
  runOnJS,
  cancelAnimation,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MobileMapboxView, MobileMapboxViewRef } from '../../components/MobileMapboxView';
import {
  clusterPropertiesByBuilding,
  calculateThumbnailCollision,
  ClusteredMarker,
  MultiUnitBuildingMarker,
} from '../../utils/markerClustering';
import { MobileBuildingDrawer } from '../../components/MobileBuildingDrawer';
import { useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  searchProperties,
  getPublishedProperties,
  useAuth,
  SearchBounds,
  SearchPropertiesParams,
} from '@repo/api';
import {
  handleHeartLongPress,
  handleHeartTap,
  useSavedProperties,
} from '../../services/savedPropertiesStore';
import { getEffectiveProfileUserId } from '../../services/userProfileStore';

import { MobileFilterModal, MobileFilterState } from '../../components/MobileFilterModal';
import { MobileSaveSearchModal } from '../../components/MobileSaveSearchModal';
import { savedSearchesStore, SavedSearchItem } from '../../services/savedSearchesStore';
import {
  MobilePropertyCardCarousel,
  CarouselProperty,
  formatPricePill,
} from '../../components/MobilePropertyCardCarousel';
import { MobileTouchDrawOverlay } from '../../components/MobileTouchDrawOverlay';
import {
  MobileTriStateBottomSheet,
  SheetSnapState,
  getPrimaryPropertyPhotoUrl,
} from '../../components/MobileTriStateBottomSheet';
import { markImageUriLoaded } from '../../components/ui/LazyShimmerImage';
import { ZillowFilterIcon } from '../../components/ZillowIcons';
import {
  Map3DFloatingButton,
  MapCompassFloatingButton,
  type MapLocateFeedback,
  type MapLocateMode,
} from '../../components/map/MapFloatingControls';
import {
  useUserLocationHeading,
  type UserLocationSnapshot,
} from '../../hooks/useUserLocationHeading';
import {
  SearchBarMagnifierIcon,
  SearchClearCircleIcon,
} from '../../components/map/MapActionIcons';
import { EmptyPropertyListState } from '../../components/map/EmptyPropertyListState';
import {
  ActiveFilterChipsBar,
  FILTER_CHIPS_ROW_HEIGHT,
} from '../../components/filters/ActiveFilterChipsBar';
import { QuickFilterBottomSheet } from '../../components/filters/QuickFilterBottomSheet';
import { MobileSearchModal } from '../../components/MobileSearchModal';
import { MobileVoiceSearchModal } from '../../components/MobileVoiceSearchModal';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { SearchRegion, SEARCH_REGIONS } from '../../data/searchRegions';
import {
  ALL_DEMO_PROPERTIES,
  adaptPropertyForListType,
  getPropertiesForMode,
} from '../../data/mockProperties';
import { ContactAgentModal } from '../../components/property';
import {
  getEnrichedPropertyDetails,
} from '../../types/propertyDetails';
import {
  ActiveFilterChipItem,
  FilterListingMode,
  buildActiveFilterChips,
  clearFilterKeys,
  countActiveFilters,
  matchesPropertyFilters,
  switchListingModeFilters,
} from '../../utils/propertyFilters';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useSplashState } from '../../context/SplashContext';
import { formatINRFull } from '../../utils/currency';
import { primePropertyPreview } from '../../services/propertyPreviewCache';
import { setTabBarHidden } from '../../services/tabBarVisibilityStore';
import { pushPropertyRouteSync } from '../../utils/navigation';
import {
  isPointInPolygon,
  isPointInBounds,
  getPolygonBounds,
  doBoundsIntersect,
  ScreenPoint,
} from '../../utils/mapGeometry';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Zillow-style minimum search zoom thresholds (below this, prompt "Zoom in to see results")
const MIN_SEARCH_ZOOM_OPEN = 8.5;
const MIN_SEARCH_ZOOM_CUSTOM = 5.5;

export interface PropertyItem extends CarouselProperty {
  [key: string]: any;
}

type MapBounds = SearchBounds;

// Comprehensive Demo Real Estate Properties (Los Angeles: 26, New York: 25, Mumbai: 25)
const SEED_PROPERTIES: PropertyItem[] = ALL_DEMO_PROPERTIES as PropertyItem[];

function getFallbackProperties(
  queryText: string,
  bounds: MapBounds | null,
  listType: string = 'RENT',
  activeRegion?: SearchRegion | null,
  filters?: MobileFilterState & { prop_type?: string; minBeds?: number },
  useViewportBounds: boolean = false
): PropertyItem[] {
  let list = SEED_PROPERTIES;
  const trimmed = (queryText || '').trim().toLowerCase();
  const matchedRegion = activeRegion || null;

  if (!useViewportBounds && trimmed) {
    const hasLA =
      trimmed.includes('los angeles') ||
      trimmed.includes('ca home') ||
      trimmed.includes('santa monica') ||
      trimmed.includes('beverly hills') ||
      trimmed.includes('la home');
    const hasNY =
      trimmed.includes('new york') ||
      trimmed.includes('ny home') ||
      trimmed.includes('manhattan') ||
      trimmed.includes('brooklyn') ||
      trimmed.includes('nyc');
    const hasMumbai =
      trimmed.includes('mumbai') ||
      trimmed.includes('bandra') ||
      trimmed.includes('worli') ||
      trimmed.includes('juhu');
    const hasBangalore =
      trimmed.includes('bangalore') ||
      trimmed.includes('bengaluru') ||
      trimmed.includes('indiranagar') ||
      trimmed.includes('koramangala') ||
      trimmed.includes('whitefield');
    const hasDelhi =
      trimmed.includes('delhi') ||
      trimmed.includes('ncr') ||
      trimmed.includes('gurgaon') ||
      trimmed.includes('gurugram') ||
      trimmed.includes('chanakyapuri');
    const hasGoa =
      trimmed.includes('goa') ||
      trimmed.includes('assagao') ||
      trimmed.includes('anjuna') ||
      trimmed.includes('panaji');
    const hasRanchi =
      trimmed.includes('ranchi') ||
      trimmed.includes('kanke') ||
      trimmed.includes('morabadi') ||
      trimmed.includes('harmu') ||
      trimmed.includes('doranda');

    const matched = SEED_PROPERTIES.filter((p) => {
      const city = (p.city || '').toLowerCase();
      if (hasLA || hasBangalore) return city.includes('bangalore') || city.includes('los angeles');
      if (hasNY || hasDelhi) return city.includes('delhi') || city.includes('new york');
      if (hasMumbai) return city.includes('mumbai');
      if (hasGoa) return city.includes('goa');
      if (hasRanchi) return city.includes('ranchi');

      const stopWords = new Set([
        'luxury', 'homes', 'home', 'house', 'for', 'rent', 'sale',
        'apartment', 'flat', 'residence', 'residences',
      ]);
      const words = trimmed
        .split(/[\s,]+/)
        .filter((w) => w.length > 2 && !stopWords.has(w));
      const address = (p.address || '').toLowerCase();
      const title = (p.title || '').toLowerCase();
      const state = (p.state || '').toLowerCase();
      const haystack = `${title} ${address} ${city} ${state}`.toLowerCase();
      if (haystack.includes(trimmed)) return true;

      return words.some((w) => city.includes(w) || address.includes(w) || title.includes(w));
    });

    if (matched.length > 0) {
      list = matched;
    }
  } else if (!useViewportBounds && matchedRegion && matchedRegion.sampleProperties && matchedRegion.sampleProperties.length > 0) {
    list = matchedRegion.sampleProperties as PropertyItem[];
  }

  // Adapt pricing for the current viewing mode (RENT vs SALE) BEFORE applying price filters
  let adapted = list.map((p) => adaptPropertyForListType(p, listType) as PropertyItem);

  // Apply viewport bounds strictly during open map panning / custom boundary exploration
  if (useViewportBounds && bounds) {
    adapted = adapted.filter(
      (p) =>
        typeof p.latitude === 'number' &&
        typeof p.longitude === 'number' &&
        isPointInBounds(p.latitude, p.longitude, bounds, 0.06)
    );
  }

  // Apply quick & advanced filters consistently on fallback results
  if (filters) {
    adapted = adapted.filter((p) =>
      matchesPropertyFilters(p, filters, listType === 'SALE' ? 'SALE' : 'RENT')
    );
  }

  return adapted;
}

interface QuickFilter {
  id: string;
  label: string;
  prop_type?: string;
  list_type?: string;
  minBeds?: number;
  hasVideoTour?: boolean;
  reraOnly?: boolean;
}

const QUICK_FILTERS: QuickFilter[] = [
  { id: 'all', label: 'All' },
  { id: 'sale', label: 'For Sale', list_type: 'SALE' },
  { id: 'rent', label: 'For Rent', list_type: 'RENT' },
  { id: '1bed', label: '1+ Bed', minBeds: 1 },
  { id: '2bed', label: '2+ Bed', minBeds: 2 },
  { id: 'villa', label: 'Villa', prop_type: 'VILLA' },
  { id: 'apt', label: 'Apartment', prop_type: 'APARTMENT' },
  { id: 'video', label: 'Video Tour', hasVideoTour: true },
  { id: 'rera', label: 'RERA Verified', reraOnly: true },
];

function UserAppHomeScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { user } = useAuth();
  const effectiveUserId = getEffectiveProfileUserId(user?.id);
  const { colors, isDark, shadows } = useAppTheme();

  // View Mode: 'map' (Fullscreen Map + Snapping Card) | 'list' (Vertical Feed)
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');

  // Properties State
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [rawAreaProperties, setRawAreaProperties] = useState<PropertyItem[]>(() => {
    const initialRegion = SEARCH_REGIONS.find((r) => r.id === 'mumbai') || SEARCH_REGIONS[0] || null;
    return getFallbackProperties('Mumbai Luxury Homes', null, 'RENT', initialRegion, undefined, false);
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Selection & Viewed State
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [buildingDrawerTarget, setBuildingDrawerTarget] = useState<MultiUnitBuildingMarker | null>(null);
  const [contactProperty, setContactProperty] = useState<PropertyItem | null>(null);
  const contactEnriched = useMemo(
    () => (contactProperty ? getEnrichedPropertyDetails(contactProperty) : null),
    [contactProperty]
  );
  const [savedSearchesVersion, setSavedSearchesVersion] = useState(0);
  const [viewedPropertyIds, setViewedPropertyIds] = useState<Set<string>>(new Set());
  const { idSet: savedPropertyIds } = useSavedProperties(effectiveUserId);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('Mumbai Luxury Homes');
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);
  const [isVoiceSearchVisible, setIsVoiceSearchVisible] = useState(false);
  const [activeRegion, setActiveRegion] = useState<SearchRegion | null>(() => {
    return SEARCH_REGIONS.find((r) => r.id === 'mumbai') || SEARCH_REGIONS[0] || null;
  });
  const [preferredMode, setPreferredMode] = useState<'DUAL' | 'PEEK'>('DUAL');
  const [activeQuickFilter, setActiveQuickFilter] = useState('rent');
  const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);
  const [modalFilters, setModalFilters] = useState<MobileFilterState>({ list_type: 'RENT' });

  // Map Controls State
  const [mapType, setMapType] = useState<'standard' | 'satellite'>('standard');
  const [is3D, setIs3D] = useState(false);
  const [isMapRotated, setIsMapRotated] = useState(false);
  const bearingShared = useSharedValue(0);
  const [locateMode, setLocateMode] = useState<MapLocateMode>('idle');
  const locateModeRef = useRef<MapLocateMode>('idle');
  const [locateFeedback, setLocateFeedback] = useState<MapLocateFeedback | null>(null);
  const [searchAsMove, setSearchAsMove] = useState(true);

  // Freehand Touch Drawing State
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [drawnPolygon, setDrawnPolygon] = useState<Array<{ latitude: number; longitude: number }> | null>(null);

  // Live Map Viewport & Zillow Spinner / Zoom Threshold State
  const [viewportBounds, setViewportBounds] = useState<MapBounds | null>(null);
  const [hasUserMovedMap, setHasUserMovedMap] = useState<boolean>(false);
  const [currentZoom, setCurrentZoom] = useState<number>(11);
  const [isMapLoading, setIsMapLoading] = useState<boolean>(false);

  // Hide bottom tab bar cleanly whenever Zillow full-screen Draw mode is active
  useEffect(() => {
    setTabBarHidden(isDrawingMode);
    return () => {
      setTabBarHidden(false);
    };
  }, [isDrawingMode]);

  const hasCustomBoundary = Boolean(drawnPolygon && drawnPolygon.length >= 3);
  const isZoomedOutTooFar = hasCustomBoundary
    ? currentZoom < MIN_SEARCH_ZOOM_CUSTOM
    : currentZoom < MIN_SEARCH_ZOOM_OPEN;

  // Tri-State Bottom Sheet State (Zillow first-launch flow: start collapsed in PEEK showing "Loading...", then spring to DUAL once properties + first image load)
  const [sheetSnapState, setSheetSnapState] = useState<SheetSnapState>('PEEK');
  const [isInitialLaunchLoading, setIsInitialLaunchLoading] = useState(true);
  const [containerHeight, setContainerHeight] = useState(SCREEN_HEIGHT - 60);
  const { markInitialScreenReady, replaySplash } = useSplashState();

  useEffect(() => {
    if (isInitialLaunchLoading) return;
    const raf = requestAnimationFrame(() => {
      markInitialScreenReady();
    });
    return () => cancelAnimationFrame(raf);
  }, [isInitialLaunchLoading, markInitialScreenReady]);

  const handleLiveHeadingChange = useCallback(
    (heading: number | null, headingAccuracy?: number | null) => {
      mapboxRef.current?.updateHeading(heading, headingAccuracy);
    },
    []
  );

  // Passive GPS + 60Hz gyro-fused compass heading (never prompts on launch)
  const { userLocation, requestAndLocate } = useUserLocationHeading({
    enabled: viewMode === 'map' && sheetSnapState !== 'FULL',
    onHeadingChange: handleLiveHeadingChange,
  });

  const setLocateModeSynced = useCallback((nextMode: MapLocateMode) => {
    locateModeRef.current = nextMode;
    setLocateMode(nextMode);
  }, []);

  const pushLocateFeedback = useCallback((label: string, accentColor?: string) => {
    setLocateFeedback((prev) => ({
      label,
      key: (prev?.key ?? 0) + 1,
      accentColor,
    }));
  }, []);

  // Save Search Modal / Toast State
  const [isSaveSearchModalVisible, setIsSaveSearchModalVisible] = useState(false);
  const [saveSearchEditId, setSaveSearchEditId] = useState<string | null>(null);
  const [saveSearchMatchCount, setSaveSearchMatchCount] = useState<number | undefined>(undefined);
  const [savedSearchToast, setSavedSearchToast] = useState<{
    name: string;
    frequency: string;
  } | null>(null);
  const toastAnim = useRef(new RNAnimated.Value(-120)).current;
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showSavedSearchToast = useCallback((name: string, frequency: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setSavedSearchToast({ name, frequency });
    RNAnimated.spring(toastAnim, {
      toValue: 0,
      damping: 18,
      stiffness: 240,
      useNativeDriver: true,
    }).start();

    toastTimeoutRef.current = setTimeout(() => {
      RNAnimated.timing(toastAnim, {
        toValue: -140,
        duration: 260,
        useNativeDriver: true,
      }).start(() => {
        setSavedSearchToast(null);
      });
    }, 3800);
  }, [toastAnim]);

  // Refs
  const mapboxRef = useRef<MobileMapboxViewRef | null>(null);
  const mapBoundsRef = useRef<MapBounds | null>(null);
  const debounceRegionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isNavigatingToPropertyRef = useRef(false);
  const navLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewedDeferredTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const hasCompletedInitialRevealRef = useRef(false);
  const userInteractedWithSheetRef = useRef(false);
  const latestFetchSeqRef = useRef(0);
  const fetchHomesRef = useRef<any>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
      if (viewedDeferredTimerRef.current) clearTimeout(viewedDeferredTimerRef.current);
      if (debounceRegionTimerRef.current) clearTimeout(debounceRegionTimerRef.current);
    };
  }, []);

  // Listen for "Run on Map" from Saved Searches tab
  useEffect(() => {
    const handleRunSearch = (search: SavedSearchItem) => {
      if (search) {
        if (search.query) {
          setSearchQuery(search.query);
        }
        if (search.filters) {
          const parsedFilters = { ...(search.filters as MobileFilterState) };
          if (!parsedFilters.list_type) {
            parsedFilters.list_type = 'RENT';
          }
          setModalFilters(parsedFilters);
          setActiveQuickFilter(parsedFilters.list_type === 'SALE' ? 'sale' : 'rent');
        }
        if (search.polygon && search.polygon.length > 0) {
          setDrawnPolygon(search.polygon);
          setActiveRegion(null);
          setViewportBounds(null);
          setIsDrawingMode(false);
          const polyBounds = getPolygonBounds(search.polygon);
          mapboxRef.current?.fitPolygon(search.polygon, 150);
          fetchHomesRef.current?.(
            '',
            search.filters?.list_type?.toLowerCase() === 'sale' ? 'sale' : 'rent',
            (search.filters as MobileFilterState) || {},
            polyBounds,
            { isMapViewport: true, regionOverride: null, customBoundaryActive: true }
          );
        } else {
          setDrawnPolygon(null);
          setViewportBounds(null);
          const matched = SEARCH_REGIONS.find((r) =>
            search.query &&
            (r.name.toLowerCase().includes(search.query.toLowerCase()) ||
              search.query.toLowerCase().includes(r.name.toLowerCase()))
          );
          if (matched?.center) {
            setActiveRegion(matched);
            mapboxRef.current?.flyToRegion(matched.center, matched.zoom || 11.5);
          }
          fetchHomesRef.current?.(
            search.query || '',
            search.filters?.list_type?.toLowerCase() === 'sale' ? 'sale' : 'rent',
            (search.filters as MobileFilterState) || {},
            null,
            { regionOverride: matched || null, customBoundaryActive: false }
          );
        }
        const freqLabel =
          search.notification_frequency === 'DAILY'
            ? 'Daily digest active'
            : search.notification_frequency === 'NEVER'
            ? 'Alerts off'
            : 'Instant alerts active';
        showSavedSearchToast(search.name, freqLabel);
      }
    };

    const unsubscribe = savedSearchesStore.subscribeToRunOnMap(handleRunSearch);

    // Check if any search was already queued
    const pending = savedSearchesStore.popPendingSearchToRun();
    if (pending) {
      handleRunSearch(pending);
    }

    return () => {
      unsubscribe();
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, [showSavedSearchToast]);

  useEffect(() => {
    const unsubStore = savedSearchesStore.subscribe(() => {
      setSavedSearchesVersion((v) => v + 1);
    });
    return unsubStore;
  }, []);

  // Data Fetching with Query, Viewport Bounds & Zillow Map Loading Spinner
  const fetchHomes = useCallback(
    async (
      queryText = searchQuery,
      quickFilterId = activeQuickFilter,
      advancedFilters = modalFilters,
      bounds: MapBounds | null = mapBoundsRef.current,
      options?: {
        isMapViewport?: boolean;
        regionOverride?: SearchRegion | null;
        customBoundaryActive?: boolean;
      }
    ) => {
      const requestSeq = ++latestFetchSeqRef.current;
      const isViewportRefresh = Boolean(options?.isMapViewport);
      const effectiveRegion =
        options && 'regionOverride' in options ? options.regionOverride : activeRegion;
      const isCustomArea = options?.customBoundaryActive ?? hasCustomBoundary;
      const fetchStartMs = Date.now();

      if (isViewportRefresh) {
        setIsMapLoading(true);
      } else {
        setLoading(true);
      }
      let finalList: PropertyItem[] = [];
      let areaCandidatePool: PropertyItem[] | null = null;

      const quick = QUICK_FILTERS.find((f) => f.id === quickFilterId);
      const listType: FilterListingMode =
        advancedFilters.list_type ||
        (quick?.list_type === 'SALE' || quickFilterId === 'sale' ? 'SALE' : 'RENT');

      const mergedFilters: MobileFilterState = {
        ...advancedFilters,
        list_type: listType,
        prop_type: advancedFilters.prop_type || quick?.prop_type,
        bedrooms: advancedFilters.bedrooms || quick?.minBeds,
        hasVideoTour: Boolean(advancedFilters.hasVideoTour || quick?.hasVideoTour) || undefined,
        reraOnly: Boolean(advancedFilters.reraOnly || quick?.reraOnly) || undefined,
      };

      try {
        const params: SearchPropertiesParams = {
          list_type: listType,
        };

        if (mergedFilters.propTypes && mergedFilters.propTypes.length > 0) {
          params.propTypes = mergedFilters.propTypes;
        } else if (mergedFilters.prop_type) {
          params.prop_type = mergedFilters.prop_type;
        }

        if (mergedFilters.bedroomValues && mergedFilters.bedroomValues.length > 0) {
          params.bedroomValues = mergedFilters.bedroomValues;
        } else if (mergedFilters.bedrooms) {
          params.bedrooms = mergedFilters.bedrooms;
        }

        if (mergedFilters.bathrooms) {
          params.bathrooms = mergedFilters.bathrooms;
        }

        // Price bounds (INR) or legacy presets
        if (mergedFilters.minPrice !== undefined) {
          params.minPrice = mergedFilters.minPrice;
        }
        if (mergedFilters.maxPrice !== undefined) {
          params.maxPrice = mergedFilters.maxPrice;
        }
        if (mergedFilters.minPrice === undefined && mergedFilters.maxPrice === undefined) {
          if (mergedFilters.priceRange === 'under_50l') {
            params.maxPrice = 5000000;
          } else if (mergedFilters.priceRange === '50l_1cr') {
            params.minPrice = 5000000;
            params.maxPrice = 10000000;
          } else if (mergedFilters.priceRange === '1cr_3cr') {
            params.minPrice = 10000000;
            params.maxPrice = 30000000;
          } else if (mergedFilters.priceRange === 'above_3cr') {
            params.minPrice = 30000000;
          }
        }

        if (mergedFilters.furnishing && mergedFilters.furnishing.length > 0) {
          params.furnishing = mergedFilters.furnishing;
        }
        if (mergedFilters.minAreaSqft) {
          params.minAreaSqft = mergedFilters.minAreaSqft;
        }
        if (mergedFilters.maxAreaSqft) {
          params.maxAreaSqft = mergedFilters.maxAreaSqft;
        }
        if (mergedFilters.facing && mergedFilters.facing.length > 0) {
          params.facing = mergedFilters.facing;
        }
        if (mergedFilters.possessionStatus) {
          params.possessionStatus = mergedFilters.possessionStatus;
        }
        if (mergedFilters.maxMaintenance) {
          params.maxHoaMonthly = mergedFilters.maxMaintenance;
        }
        if (mergedFilters.isVerified) {
          params.isVerified = true;
        }
        if (mergedFilters.reraOnly) {
          params.reraOnly = true;
        }
        if (mergedFilters.has3DTour) {
          params.has3DTour = true;
        }
        if (mergedFilters.hasFloorPlan) {
          params.hasFloorPlan = true;
        }
        if (mergedFilters.maxDaysListed) {
          params.maxDaysListed = mergedFilters.maxDaysListed;
        }
        if (mergedFilters.keyword && mergedFilters.keyword.trim()) {
          params.keyword = mergedFilters.keyword.trim();
        }

        const shouldUseBounds = Boolean(
          bounds && (isCustomArea || isViewportRefresh || (!effectiveRegion && !queryText.trim()))
        );

        if (!isCustomArea && !isViewportRefresh && queryText.trim()) {
          params.query = queryText.trim();
        }

        if (shouldUseBounds && bounds) {
          params.bounds = bounds;
        }

        const searchWithTimeout = <T,>(promise: Promise<T>, ms = 1800): Promise<T | null> =>
          new Promise((resolve) => {
            let done = false;
            const timer = setTimeout(() => {
              if (!done) {
                done = true;
                resolve(null);
              }
            }, ms);
            promise
              .then((res) => {
                if (!done) {
                  done = true;
                  clearTimeout(timer);
                  resolve(res);
                }
              })
              .catch(() => {
                if (!done) {
                  done = true;
                  clearTimeout(timer);
                  resolve(null);
                }
              });
          });

        let data = await searchWithTimeout(searchProperties(params));

        if (!data || data.length === 0) {
          if (
            !bounds &&
            !queryText.trim() &&
            quickFilterId === 'all' &&
            !isCustomArea &&
            countActiveFilters(mergedFilters) === 0
          ) {
            data = await searchWithTimeout(getPublishedProperties());
          }
        }

        if (data && data.length > 0) {
          const normalized = data
            .map((item: any, idx: number) => {
              let lat = Number(item.latitude);
              let lng = Number(item.longitude);
              const hasRealCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
              if (!hasRealCoords) {
                if (shouldUseBounds) return null;
                const seed = SEED_PROPERTIES[idx % SEED_PROPERTIES.length];
                lat = Number(seed.latitude ?? 19.076);
                lng = Number(seed.longitude ?? 72.8777);
              }
              return {
                ...item,
                latitude: lat,
                longitude: lng,
              };
            })
            .filter(Boolean) as PropertyItem[];

          const boundedMatches =
            shouldUseBounds && bounds
              ? normalized.filter((p) => isPointInBounds(p.latitude!, p.longitude!, bounds, 0.06))
              : normalized;

          const validMatches = boundedMatches.filter((p) =>
            matchesPropertyFilters(p, mergedFilters, listType)
          );

          if (boundedMatches.length > 0) {
            areaCandidatePool = boundedMatches;
            finalList = validMatches;
          } else {
            const fallbackBase = getFallbackProperties(
              isCustomArea || isViewportRefresh ? '' : queryText,
              bounds,
              listType,
              isCustomArea || isViewportRefresh ? null : effectiveRegion,
              undefined,
              shouldUseBounds
            );
            areaCandidatePool = fallbackBase;
            finalList = fallbackBase.filter((p) =>
              matchesPropertyFilters(p, mergedFilters, listType)
            );
          }
        } else {
          const fallbackBase = getFallbackProperties(
            isCustomArea || isViewportRefresh ? '' : queryText,
            bounds,
            listType,
            isCustomArea || isViewportRefresh ? null : effectiveRegion,
            undefined,
            shouldUseBounds
          );
          areaCandidatePool = fallbackBase;
          finalList = fallbackBase.filter((p) =>
            matchesPropertyFilters(p, mergedFilters, listType)
          );
        }
      } catch (err) {
        console.warn('[UserApp] searchProperties fallback:', err);
        const fallbackBase = getFallbackProperties(
          isCustomArea || isViewportRefresh ? '' : queryText,
          bounds,
          listType,
          isCustomArea || isViewportRefresh ? null : effectiveRegion,
          undefined,
          Boolean(bounds && (isCustomArea || isViewportRefresh || !effectiveRegion))
        );
        areaCandidatePool = fallbackBase;
        finalList = fallbackBase.filter((p) =>
          matchesPropertyFilters(p, mergedFilters, listType)
        );
      }

      if (!isMountedRef.current || requestSeq !== latestFetchSeqRef.current) {
        return;
      }

      if (areaCandidatePool) {
        setRawAreaProperties(areaCandidatePool);
      }

      // Smooth Zillow spinner pulse on viewport pan/swipe so the spinner feels intentional, never a 10ms flash
      if (isViewportRefresh) {
        const elapsed = Date.now() - fetchStartMs;
        const minPulseMs = 240;
        if (elapsed < minPulseMs) {
          await new Promise((resolve) => setTimeout(resolve, minPulseMs - elapsed));
        }
        if (!isMountedRef.current || requestSeq !== latestFetchSeqRef.current) {
          return;
        }
        hasCompletedInitialRevealRef.current = true;
        setProperties(finalList);
        setIsInitialLaunchLoading(false);
        setLoading(false);
        setIsMapLoading(false);
        setRefreshing(false);
        return;
      }

      // First launch Zillow reveal: wait for the first card's cover image (capped at 1.2s) before springing PEEK -> DUAL
      if (!hasCompletedInitialRevealRef.current) {
        if (finalList.length > 0) {
          const firstPhotoUrl = getPrimaryPropertyPhotoUrl(finalList[0]);
          if (finalList.length > 1) {
            const secondPhotoUrl = getPrimaryPropertyPhotoUrl(finalList[1]);
            Image.prefetch(secondPhotoUrl)
              .then((ok) => {
                if (ok) markImageUriLoaded(secondPhotoUrl);
              })
              .catch(() => {});
          }

          const prefetchedOk = await new Promise<boolean>((resolve) => {
            let settled = false;
            const finish = (ok: boolean) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              resolve(ok);
            };
            const timer = setTimeout(() => finish(false), 1200);
            Image.prefetch(firstPhotoUrl)
              .then((ok) => finish(Boolean(ok)))
              .catch(() => finish(false));
          });

          if (prefetchedOk) {
            markImageUriLoaded(firstPhotoUrl);
          }
        }

        if (!isMountedRef.current || requestSeq !== latestFetchSeqRef.current) {
          return;
        }

        hasCompletedInitialRevealRef.current = true;
        setProperties(finalList);
        setIsInitialLaunchLoading(false);
        setLoading(false);
        setIsMapLoading(false);
        setRefreshing(false);

        if (!userInteractedWithSheetRef.current) {
          setSheetSnapState('DUAL');
        }
        return;
      }

      setProperties(finalList);
      setIsInitialLaunchLoading(false);
      setLoading(false);
      setIsMapLoading(false);
      setRefreshing(false);
    },
    [searchQuery, activeQuickFilter, modalFilters, activeRegion, hasCustomBoundary]
  );

  fetchHomesRef.current = fetchHomes;

  useEffect(() => {
    fetchHomes();
    // Initial mount load only; subsequent region/filter/pan updates invoke fetchHomes explicitly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentListMode: FilterListingMode = modalFilters.list_type
    ? modalFilters.list_type
    : activeQuickFilter === 'rent'
      ? 'RENT'
      : 'SALE';

  // Filter properties strictly to: (1) valid search zoom, (2) custom boundary polygon if active, (3) current map viewport bounds, AND (4) all modal filters
  const displayedProperties = useMemo(() => {
    if (isZoomedOutTooFar) {
      return [];
    }

    let list = properties;

    if (drawnPolygon && drawnPolygon.length >= 3) {
      const polygonLngLats: [number, number][] = drawnPolygon.map((p) => [p.longitude, p.latitude]);
      list = list.filter((prop) => {
        const lat = Number(prop.latitude);
        const lng = Number(prop.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
        return isPointInPolygon([lng, lat], polygonLngLats);
      });
    }

    // Scope results to the visible map screen area whenever viewport bounds are valid and the user has panned/zoomed or drawn a custom boundary
    const hasValidViewport =
      viewportBounds &&
      Math.abs(viewportBounds.north - viewportBounds.south) >= 0.001 &&
      Math.abs(viewportBounds.east - viewportBounds.west) >= 0.001;

    if (hasValidViewport && (hasUserMovedMap || (drawnPolygon && drawnPolygon.length >= 3))) {
      list = list.filter((prop) => {
        const lat = Number(prop.latitude);
        const lng = Number(prop.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
        return isPointInBounds(lat, lng, viewportBounds, 0.04);
      });
    }

    list = list.filter((prop) =>
      matchesPropertyFilters(prop, modalFilters, currentListMode)
    );

    return list;
  }, [
    properties,
    drawnPolygon,
    viewportBounds,
    hasUserMovedMap,
    isZoomedOutTooFar,
    modalFilters,
    currentListMode,
  ]);

  // Scoped unfiltered candidate pool for Filter modal live count + price histogram
  const filterCandidatePool = useMemo(() => {
    const base = rawAreaProperties.length > 0 ? rawAreaProperties : properties;
    if (drawnPolygon && drawnPolygon.length >= 3) {
      const polygonLngLats: [number, number][] = drawnPolygon.map((p) => [p.longitude, p.latitude]);
      return base.filter((prop) => {
        const lat = Number(prop.latitude);
        const lng = Number(prop.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
        return isPointInPolygon([lng, lat], polygonLngLats);
      });
    }
    return base;
  }, [rawAreaProperties, properties, drawnPolygon]);

  // Clustered Markers with Screen-Space Thumbnail Collision Detection (split so marker/carousel selection never re-runs DSU clustering)
  const rawClusteredMarkers = useMemo(
    () => clusterPropertiesByBuilding(displayedProperties),
    [displayedProperties]
  );

  const clusteredMarkers = useMemo(() => {
    return calculateThumbnailCollision(rawClusteredMarkers, selectedMarkerId);
  }, [rawClusteredMarkers, selectedMarkerId]);

  // Handle Marker / Property Selection (both Single & Multi-Unit open the Zillow mini preview carousel above clean PEEK)
  const handleMarkerPress = useCallback((marker: any) => {
    userInteractedWithSheetRef.current = true;
    if (!marker) {
      setSelectedMarkerId(null);
      setBuildingDrawerTarget(null);
      return;
    }

    const markerId = String(marker.id);
    setBuildingDrawerTarget(null);
    setSelectedMarkerId(markerId);
    setViewedPropertyIds((prev) => {
      if (prev.has(markerId)) return prev;
      const next = new Set(prev);
      next.add(markerId);
      return next;
    });
    setSheetSnapState('PEEK');
  }, []);

  // Handle Horizontal Mini-Card Carousel Swipe (syncs map pin + upper-viewport framing)
  const handleCarouselSnap = useCallback((marker: ClusteredMarker) => {
    if (!marker) return;
    const markerId = String(marker.id);
    setSelectedMarkerId(markerId);
    setViewedPropertyIds((prev) => {
      if (prev.has(markerId)) return prev;
      const next = new Set(prev);
      next.add(markerId);
      return next;
    });
    if (typeof marker.latitude === 'number' && typeof marker.longitude === 'number') {
      mapboxRef.current?.easeToPin(marker.longitude, marker.latitude);
    }
  }, []);

  const savedPropertyIdsRef = useRef(savedPropertyIds);
  savedPropertyIdsRef.current = savedPropertyIds;
  const propertiesRef = useRef(properties);
  propertiesRef.current = properties;

  // Toggle Favorite (stable across savedPropertyIds changes so React.memo property cards don't all re-render)
  const handleToggleFavorite = useCallback(
    async (propertyId: string) => {
      const pid = String(propertyId || '');
      if (!pid) return;
      const match = propertiesRef.current.find((p) => String(p.id) === pid);
      await handleHeartTap(effectiveUserId, match ?? pid);
    },
    [effectiveUserId]
  );

  const handleLongPressFavorite = useCallback(
    (propertyId: string) => {
      const pid = String(propertyId || '');
      if (!pid) return;
      const match = propertiesRef.current.find((p) => String(p.id) === pid);
      handleHeartLongPress(effectiveUserId, match ?? pid);
    },
    [effectiveUserId]
  );

  const handleCameraMoveStart = useCallback(() => {
    if (locateModeRef.current !== 'idle') {
      setLocateModeSynced('idle');
    }
    if (debounceRegionTimerRef.current) {
      clearTimeout(debounceRegionTimerRef.current);
      debounceRegionTimerRef.current = null;
      setIsMapLoading(false);
    }
  }, [setLocateModeSynced]);

  const handleBearingChange = useCallback(
    (bearing: number) => {
      bearingShared.value = bearing;
      const rotated = Math.abs(bearing) > 1.5;
      setIsMapRotated((prev) => (prev === rotated ? prev : rotated));
    },
    [bearingShared]
  );

  const handleResetNorth = useCallback(() => {
    mapboxRef.current?.resetNorth();
  }, []);

  const handleZoomChange = useCallback((zoom: number) => {
    setCurrentZoom((prev) => (Math.abs(prev - zoom) >= 0.25 ? zoom : prev));
  }, []);

  const handleZoomInPress = useCallback(() => {
    mapboxRef.current?.zoomInStep(2.5);
  }, []);

  // Zillow-style map pan/swipe/zoom listener: shows loading spinner & fetches results for visible viewport
  const handleRegionChangeComplete = useCallback(
    (
      bounds: { north: number; south: number; east: number; west: number },
      zoom?: number,
      isUserGesture?: boolean
    ) => {
      mapBoundsRef.current = bounds;
      setViewportBounds(bounds);

      const effectiveZoom = typeof zoom === 'number' ? zoom : currentZoom;
      if (typeof zoom === 'number') {
        setCurrentZoom(zoom);
      }

      if (isDrawingMode) return;

      const tooFar = hasCustomBoundary
        ? effectiveZoom < MIN_SEARCH_ZOOM_CUSTOM
        : effectiveZoom < MIN_SEARCH_ZOOM_OPEN;

      if (tooFar) {
        if (debounceRegionTimerRef.current) {
          clearTimeout(debounceRegionTimerRef.current);
          debounceRegionTimerRef.current = null;
        }
        setIsMapLoading(false);
        return;
      }

      if (!searchAsMove || !isUserGesture) {
        return;
      }

      setHasUserMovedMap(true);

      // If user panned completely outside an active city boundary, unlock city lock for open exploration
      let regionStillActive = activeRegion;
      if (activeRegion?.boundaryPolygon && activeRegion.boundaryPolygon.length >= 3) {
        const regionBox = getPolygonBounds(activeRegion.boundaryPolygon);
        if (regionBox && !doBoundsIntersect(bounds, regionBox)) {
          regionStillActive = null;
          setActiveRegion(null);
          setSearchQuery('');
        }
      }

      // Immediately show Zillow map spinner while loading the new viewport area
      setIsMapLoading(true);

      if (debounceRegionTimerRef.current) {
        clearTimeout(debounceRegionTimerRef.current);
      }
      debounceRegionTimerRef.current = setTimeout(() => {
        fetchHomes(
          regionStillActive ? searchQuery : '',
          activeQuickFilter,
          modalFilters,
          bounds,
          {
            isMapViewport: true,
            regionOverride: regionStillActive,
            customBoundaryActive: hasCustomBoundary,
          }
        );
      }, 180);
    },
    [
      currentZoom,
      isDrawingMode,
      hasCustomBoundary,
      searchAsMove,
      activeRegion,
      fetchHomes,
      searchQuery,
      activeQuickFilter,
      modalFilters,
    ]
  );

  // Toggle 3D Perspective Tilt
  const handleToggle3D = useCallback(() => {
    setIs3D((prev) => !prev);
  }, []);

  const flyAndFetchAroundLocation = useCallback(
    (loc: UserLocationSnapshot, listTypeOverride?: string) => {
      const effectiveMode: FilterListingMode =
        listTypeOverride === 'SALE' || listTypeOverride === 'RENT'
          ? listTypeOverride
          : activeQuickFilter === 'rent' || modalFilters.list_type === 'RENT'
            ? 'RENT'
            : 'SALE';
      const filterId = effectiveMode === 'RENT' ? 'rent' : 'sale';
      const nextFilters =
        modalFilters.list_type && modalFilters.list_type !== effectiveMode
          ? switchListingModeFilters(modalFilters, effectiveMode)
          : { ...modalFilters, list_type: effectiveMode };

      if (modalFilters.list_type !== effectiveMode || activeQuickFilter !== filterId) {
        setActiveQuickFilter(filterId);
        setModalFilters(nextFilters);
      }

      setDrawnPolygon(null);
      setActiveRegion(null);
      setSelectedMarkerId(null);
      setBuildingDrawerTarget(null);
      setSearchQuery('Current location');
      setHasUserMovedMap(true);

      const gpsBounds: MapBounds = {
        north: loc.latitude + 0.025,
        south: loc.latitude - 0.025,
        east: loc.longitude + 0.025,
        west: loc.longitude - 0.025,
      };
      mapBoundsRef.current = gpsBounds;
      setViewportBounds(gpsBounds);

      mapboxRef.current?.flyToUserLocation(loc.longitude, loc.latitude, {
        zoom: 15,
      });

      fetchHomes('', filterId, nextFilters, gpsBounds, {
        isMapViewport: true,
        regionOverride: null,
        customBoundaryActive: false,
      });
    },
    [activeQuickFilter, modalFilters, fetchHomes]
  );

  const locateUserAndApply = useCallback(
    async (options?: {
      listType?: string;
      expandSheet?: boolean;
      fallbackRecenter?: boolean;
      settingsMessage?: string;
    }) => {
      const res = await requestAndLocate();
      if (!isMountedRef.current) return;

      if (res.status === 'granted') {
        setLocateModeSynced('centered');
        flyAndFetchAroundLocation(res.location, options?.listType);
        if (options?.expandSheet) {
          setSheetSnapState(preferredMode);
        }
        pushLocateFeedback('My Location');
        return;
      }

      if (res.status === 'blocked') {
        pushLocateFeedback('Location Off', '#CA452E');
        Alert.alert(
          'Location Access Needed',
          options?.settingsMessage ||
            'Enable location access in Settings to show your live position and direction on the map.',
          [
            { text: 'Not Now', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                void Linking.openSettings();
              },
            },
          ]
        );
      } else {
        pushLocateFeedback(
          res.status === 'services_disabled' ? 'GPS Off' : 'Location Off',
          '#CA452E'
        );
      }

      if (options?.fallbackRecenter) {
        mapboxRef.current?.recenter();
      }
    },
    [
      requestAndLocate,
      setLocateModeSynced,
      flyAndFetchAroundLocation,
      preferredMode,
      pushLocateFeedback,
    ]
  );

  // Smart Locate Toggle: My Location <-> Fit All Listings
  const handleRecenter = useCallback(async () => {
    if (locateModeRef.current === 'centered') {
      setLocateModeSynced('idle');
      mapboxRef.current?.recenter();
      pushLocateFeedback('All Listings');
      return;
    }

    await locateUserAndApply({ fallbackRecenter: true });
  }, [locateUserAndApply, setLocateModeSynced, pushLocateFeedback]);

  const handleSelectCurrentLocationSearch = useCallback(
    async (listType?: string) => {
      await locateUserAndApply({
        listType,
        expandSheet: true,
        settingsMessage:
          'Enable location access in Settings to search properties around your current location.',
      });
    },
    [locateUserAndApply]
  );

  // Zillow Draw Mode: Apply simplified polygon -> convert to geo coords -> frame & search
  const handleApplyDraw = useCallback((screenPoints: ScreenPoint[]) => {
    mapboxRef.current?.convertPointsToCoords(screenPoints);
  }, []);

  const handleCancelDraw = useCallback(() => {
    setIsDrawingMode(false);
  }, []);

  const handlePolygonCreated = useCallback(
    (coords: Array<{ latitude: number; longitude: number }>) => {
      setIsDrawingMode(false);
      if (coords && coords.length >= 3) {
        const closed = [...coords, coords[0]];
        setDrawnPolygon(closed);
        setActiveRegion(null);
        setSearchQuery('');
        setSelectedMarkerId(null);
        setBuildingDrawerTarget(null);
        userInteractedWithSheetRef.current = true;
        setSheetSnapState('PEEK');

        const polyBounds = getPolygonBounds(closed);
        if (polyBounds) {
          mapBoundsRef.current = polyBounds;
          setViewportBounds(polyBounds);
        }
        setHasUserMovedMap(true);

        // Wait briefly for tab bar & bottom sheet layout to restore and WebView ResizeObserver to settle,
        // then smoothly frame the polygon and load boundary-scoped results with the Zillow spinner
        setTimeout(() => {
          if (!isMountedRef.current) return;
          mapboxRef.current?.fitPolygon(closed, 150);
          fetchHomes('', activeQuickFilter, modalFilters, polyBounds || mapBoundsRef.current, {
            isMapViewport: true,
            regionOverride: null,
            customBoundaryActive: true,
          });
        }, 80);
      }
    },
    [fetchHomes, activeQuickFilter, modalFilters]
  );

  const handleStartDraw = useCallback(() => {
    // Level camera to 2D & North-up for accurate drawing, keeping any prior boundary intact in case user taps Back
    if (is3D) {
      setIs3D(false);
    }
    if (locateModeRef.current !== 'idle') {
      setLocateModeSynced('idle');
    }
    if (Math.abs(bearingShared.value) > 0.5) {
      mapboxRef.current?.resetNorth();
    }
    setSelectedMarkerId(null);
    setBuildingDrawerTarget(null);
    setIsDrawingMode(true);
  }, [is3D, bearingShared, setLocateModeSynced]);

  const handleClearCustomBoundary = useCallback(() => {
    setDrawnPolygon(null);
    setSearchQuery('');
    setActiveRegion(null);
    fetchHomes('', activeQuickFilter, modalFilters, mapBoundsRef.current, {
      isMapViewport: true,
      regionOverride: null,
      customBoundaryActive: false,
    });
  }, [fetchHomes, activeQuickFilter, modalFilters]);

  const handleMapTouch = useCallback(() => {
    userInteractedWithSheetRef.current = true;
    setSelectedMarkerId(null);
    setBuildingDrawerTarget(null);
    setSheetSnapState((prev) => (prev !== 'PEEK' ? 'PEEK' : prev));
  }, []);

  const handleSnapChange = useCallback((newState: SheetSnapState) => {
    userInteractedWithSheetRef.current = true;
    setSheetSnapState(newState);
    if (newState === 'DUAL' || newState === 'FULL') {
      setPreferredMode('DUAL');
      setSelectedMarkerId(null);
      setBuildingDrawerTarget(null);
    } else if (newState === 'PEEK') {
      setPreferredMode('PEEK');
      setSelectedMarkerId(null);
      setBuildingDrawerTarget(null);
    }
  }, []);

  const navigateToProperty = useCallback(
    (prop: any, options?: { markViewed?: boolean }) => {
      if (!prop?.id || isNavigatingToPropertyRef.current) return;
      isNavigatingToPropertyRef.current = true;
      if (navLockTimerRef.current) clearTimeout(navLockTimerRef.current);
      navLockTimerRef.current = setTimeout(() => {
        isNavigatingToPropertyRef.current = false;
        navLockTimerRef.current = null;
      }, 450);

      primePropertyPreview(prop);
      pushPropertyRouteSync(navigation, router, String(prop.id));

      if (options?.markViewed) {
        if (viewedDeferredTimerRef.current) clearTimeout(viewedDeferredTimerRef.current);
        // Defer Mapbox viewedIds & state cleanup until well after shimmer & hero reveal finish
        viewedDeferredTimerRef.current = setTimeout(() => {
          viewedDeferredTimerRef.current = null;
          setViewedPropertyIds((prev) => {
            if (prev.has(prop.id)) return prev;
            const next = new Set(prev);
            next.add(prop.id);
            return next;
          });
          setSelectedMarkerId((prev) => (prev === null ? prev : null));
          setBuildingDrawerTarget((prev) => (prev === null ? prev : null));
        }, 850);
      }
    },
    [navigation, router]
  );

  const handleSelectSheetProperty = useCallback(
    (prop: any) => {
      navigateToProperty(prop, { markViewed: true });
    },
    [navigateToProperty]
  );

  const handleCheckAvailability = useCallback((prop: any) => {
    if (!prop?.id) return;
    setViewedPropertyIds((prev) => new Set(prev).add(prop.id));
    setSelectedMarkerId(null);
    setBuildingDrawerTarget(null);
    setContactProperty(prop as PropertyItem);
  }, []);

  const handleOpenFilters = useCallback(() => setIsFilterModalVisible(true), []);
  const handleToggleMapType = useCallback(
    () => setMapType((prev) => (prev === 'standard' ? 'satellite' : 'standard')),
    []
  );
  const matchedSavedSearch = useMemo(() => {
    void savedSearchesVersion;
    return savedSearchesStore.findMatchingSavedSearch(
      searchQuery || activeRegion?.name || '',
      modalFilters,
      drawnPolygon
    );
  }, [savedSearchesVersion, searchQuery, activeRegion?.name, modalFilters, drawnPolygon]);

  const isSearchSaved = Boolean(matchedSavedSearch);

  const handleToggleSaveSearch = useCallback(() => {
    setSaveSearchEditId(matchedSavedSearch?.id ?? null);
    setSaveSearchMatchCount(displayedProperties.length);
    setIsSaveSearchModalVisible(true);
  }, [matchedSavedSearch?.id, displayedProperties.length]);
  const handleOpenSearchModal = useCallback(() => setIsSearchModalVisible(true), []);
  const handleApplySearchQuery = useCallback(
    (queryText: string, listType?: string) => {
      const cleaned = queryText.trim();
      if (!cleaned) return;
      const lower = cleaned.toLowerCase();
      const effectiveMode: FilterListingMode =
        listType === 'SALE' || listType === 'RENT'
          ? listType
          : activeQuickFilter === 'rent' || modalFilters.list_type === 'RENT'
            ? 'RENT'
            : 'SALE';
      setDrawnPolygon(null);
      setViewportBounds(null);
      setHasUserMovedMap(false);
      setLocateModeSynced('idle');
      const matched =
        SEARCH_REGIONS.find(
          (r) => r.name.toLowerCase() === lower || r.city.toLowerCase() === lower
        ) ||
        SEARCH_REGIONS.find(
          (r) => lower.includes(r.name.toLowerCase()) || lower.includes(r.city.toLowerCase())
        ) ||
        null;
      setActiveRegion(matched);
      setSearchQuery(cleaned);
      const filterId = effectiveMode === 'RENT' ? 'rent' : 'sale';
      setActiveQuickFilter(filterId);
      const nextFilters =
        modalFilters.list_type && modalFilters.list_type !== effectiveMode
          ? switchListingModeFilters(modalFilters, effectiveMode)
          : { ...modalFilters, list_type: effectiveMode };
      setModalFilters(nextFilters);
      if (matched?.center) {
        mapboxRef.current?.flyToRegion(matched.center, matched.zoom || 11);
      }
      fetchHomes(cleaned, filterId, nextFilters, null, {
        regionOverride: matched,
        customBoundaryActive: false,
      });
      setSheetSnapState(preferredMode);
    },
    [activeQuickFilter, modalFilters, fetchHomes, preferredMode]
  );
  const handleOpenVoiceSearch = useCallback(() => {
    triggerSelectionHaptic();
    setIsVoiceSearchVisible(true);
  }, []);
  const handleClearSearch = useCallback(() => {
    if (hasCustomBoundary) {
      handleClearCustomBoundary();
      return;
    }
    setSearchQuery('');
    setActiveRegion(null);
    fetchHomes('', activeQuickFilter, modalFilters, mapBoundsRef.current, {
      isMapViewport: true,
      regionOverride: null,
      customBoundaryActive: false,
    });
  }, [hasCustomBoundary, handleClearCustomBoundary, fetchHomes, activeQuickFilter, modalFilters]);

  // Unified Imperial Emerald brand accent
  const isRent = modalFilters.list_type
    ? modalFilters.list_type === 'RENT'
    : activeQuickFilter === 'rent';
  const themeColor = colors.brandPrimary;

  const [quickFilterChip, setQuickFilterChip] = useState<ActiveFilterChipItem | null>(null);

  // Active filter count for badge (excludes listing mode itself)
  const activeFilterCount = useMemo(
    () => countActiveFilters(modalFilters),
    [modalFilters]
  );

  const activeFilterChips = useMemo(
    () => buildActiveFilterChips(modalFilters, isRent ? 'RENT' : 'SALE'),
    [modalFilters, isRent]
  );
  const hasActiveFilterChips = activeFilterChips.length > 0;

  const applyFiltersAndRefetch = useCallback(
    (nextFilters: MobileFilterState) => {
      const nextMode: FilterListingMode = nextFilters.list_type || (isRent ? 'RENT' : 'SALE');
      const normalizedFilters: MobileFilterState = {
        ...nextFilters,
        list_type: nextMode,
      };
      setModalFilters(normalizedFilters);
      setActiveQuickFilter(nextMode === 'RENT' ? 'rent' : 'sale');
      fetchHomes(
        searchQuery,
        nextMode === 'RENT' ? 'rent' : 'sale',
        normalizedFilters,
        mapBoundsRef.current,
        {
          isMapViewport: hasCustomBoundary || !activeRegion,
          customBoundaryActive: hasCustomBoundary,
        }
      );
    },
    [isRent, fetchHomes, searchQuery, hasCustomBoundary, activeRegion]
  );

  const handleRemoveFilterChip = useCallback(
    (chip: ActiveFilterChipItem) => {
      const nextFilters = clearFilterKeys(modalFilters, chip.clearKeys);
      setQuickFilterChip((prev) => (prev?.id === chip.id ? null : prev));
      applyFiltersAndRefetch(nextFilters);
    },
    [modalFilters, applyFiltersAndRefetch]
  );

  const handlePressFilterChip = useCallback((chip: ActiveFilterChipItem) => {
    setQuickFilterChip((prev) => (prev?.id === chip.id ? null : chip));
  }, []);

  const handleResetFilters = useCallback(() => {
    const preservedMode: FilterListingMode = isRent ? 'RENT' : 'SALE';
    const resetFilters: MobileFilterState = { list_type: preservedMode };
    setQuickFilterChip(null);
    setModalFilters(resetFilters);
    fetchHomes(
      searchQuery,
      preservedMode === 'RENT' ? 'rent' : 'sale',
      resetFilters,
      mapBoundsRef.current,
      {
        isMapViewport: hasCustomBoundary || !activeRegion,
        customBoundaryActive: hasCustomBoundary,
      }
    );
  }, [isRent, fetchHomes, searchQuery, hasCustomBoundary, activeRegion]);

  const handleExpandSearchArea = useCallback(() => {
    if (hasCustomBoundary) {
      handleClearCustomBoundary();
      if (sheetSnapState === 'FULL') {
        setSheetSnapState('DUAL');
      }
      return;
    }
    setSearchQuery('');
    setActiveRegion(null);
    setHasUserMovedMap(true);
    const wasFull = sheetSnapState === 'FULL';
    if (wasFull) {
      setSheetSnapState('DUAL');
    }
    setTimeout(
      () => {
        if (!isMountedRef.current) return;
        mapboxRef.current?.zoomOutStep(1.8);
      },
      wasFull ? 120 : 0
    );
  }, [hasCustomBoundary, handleClearCustomBoundary, sheetSnapState]);

  // Status Bar and Safe Area Insets for Stationary Header
  const insets = useSafeAreaInsets();
  const statusBarHeight = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;
  const headerPaddingTop = statusBarHeight + 8;
  const searchRowTotalHeight = headerPaddingTop + 56;
  const effectiveHeaderTotalHeight =
    searchRowTotalHeight + (hasActiveFilterChips ? FILTER_CHIPS_ROW_HEIGHT : 0);
  const effectiveHeaderHeightShared = useSharedValue(effectiveHeaderTotalHeight);

  useEffect(() => {
    effectiveHeaderHeightShared.value = effectiveHeaderTotalHeight;
  }, [effectiveHeaderTotalHeight, effectiveHeaderHeightShared]);

  // Shared translateYAnim between index.tsx and MobileTriStateBottomSheet
  const fullHeight = containerHeight || (SCREEN_HEIGHT - 60);
  const bottomInset = insets.bottom || (Platform.OS === 'android' ? 12 : 0);
  const MINI_PEEK_HEIGHT = 28;
  const PEEK_HEIGHT = 68;
  const DUAL_HEIGHT = Math.round(fullHeight * 0.44);
  const fullY = 0;
  const dualY = fullHeight - DUAL_HEIGHT;
  const peekY = fullHeight - PEEK_HEIGHT;
  const miniPeekY = fullHeight - MINI_PEEK_HEIGHT;

  const getSnapTranslateY = (state: SheetSnapState) => {
    switch (state) {
      case 'FULL': return fullY;
      case 'DUAL': return dualY;
      case 'PEEK': return peekY;
      case 'MINI_PEEK': return miniPeekY;
    }
  };
  const animatedPosition = useSharedValue(getSnapTranslateY(sheetSnapState));

  const floating3DStyle = useAnimatedStyle(() => {
    const base = effectiveHeaderHeightShared.value;
    const mid = Math.min(base + 60, Math.max(base + 1, dualY - 1));
    return {
      opacity: interpolate(
        animatedPosition.value,
        [base, mid, dualY],
        [0, 0.4, 1],
        Extrapolation.CLAMP
      ),
    };
  });

  // Dynamically centers the bare Brand Rose loading spinner inside the visible map area (between top search bar & bottom sheet)
  const mapCenterSpinnerStyle = useAnimatedStyle(() => {
    const base = effectiveHeaderHeightShared.value;
    const visibleBottom = Math.min(fullHeight, Math.max(base + 80, animatedPosition.value));
    const centerY = (base + visibleBottom) / 2;
    return {
      transform: [{ translateY: centerY - 18 }],
    };
  });

  // UI-thread interactive swipe-down dismiss for the floating property carousel card
  const carouselDismissY = useSharedValue(0);
  const carouselDragStartY = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(carouselDismissY);
    carouselDismissY.value = 0;
  }, [selectedMarkerId, carouselDismissY]);

  useEffect(() => {
    return () => {
      cancelAnimation(carouselDismissY);
    };
  }, [carouselDismissY]);

  const carouselDismissStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: carouselDismissY.value }],
    opacity: interpolate(
      carouselDismissY.value,
      [0, 150],
      [1, 0.2],
      Extrapolation.CLAMP
    ),
  }));

  const handleDismissCarousel = useCallback(() => {
    setSelectedMarkerId(null);
    setBuildingDrawerTarget(null);
    if (sheetSnapState === 'MINI_PEEK') {
      setSheetSnapState(preferredMode);
    }
  }, [sheetSnapState, preferredMode]);

  const cardDismissGesture = useMemo(() => {
    return Gesture.Pan()
      .activeOffsetY(10) // Active on downward drag
      .failOffsetY(-10) // Fail on upward drag
      .failOffsetX([-20, 20]) // Fail on horizontal drag (let FlatList scroll)
      .onStart((e) => {
        'worklet';
        cancelAnimation(carouselDismissY);
        carouselDragStartY.value = e.translationY;
      })
      .onUpdate((e) => {
        'worklet';
        carouselDismissY.value = Math.max(0, e.translationY - carouselDragStartY.value);
      })
      .onEnd((e) => {
        'worklet';
        const dragY = Math.max(0, e.translationY - carouselDragStartY.value);
        if (dragY > 45 || e.velocityY > 450) {
          carouselDismissY.value = withTiming(
            260,
            { duration: 180, easing: Easing.out(Easing.cubic) },
            (finished) => {
              'worklet';
              if (finished) {
                runOnJS(handleDismissCarousel)();
              }
            }
          );
        } else {
          carouselDismissY.value = withSpring(0, {
            damping: 22,
            stiffness: 320,
            mass: 0.45,
            overshootClamping: true,
            energyThreshold: 2e-5,
          });
        }
      })
      .onFinalize((_e, success) => {
        'worklet';
        if (!success && carouselDismissY.value > 0 && carouselDismissY.value < 200) {
          carouselDismissY.value = withSpring(0, {
            damping: 22,
            stiffness: 320,
            mass: 0.45,
            overshootClamping: true,
            energyThreshold: 2e-5,
          });
        }
      });
  }, [carouselDismissY, carouselDragStartY, handleDismissCarousel]);

  const isSaved = useCallback(
    (id: string) => savedPropertyIdsRef.current.has(id),
    []
  );

  return (
    <View
      style={[styles.container, { backgroundColor: colors.canvas }]}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (h > 100 && h !== containerHeight) {
          setContainerHeight(h);
        }
      }}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* 1. Mapbox Standard 3D WebGL View (Full Screen — 100% GPU Symbol Markers) */}
      <MobileMapboxView
        ref={mapboxRef}
        markers={clusteredMarkers}
        selectedId={selectedMarkerId}
        viewedIds={viewedPropertyIds}
        mapType={mapType}
        is3D={is3D}
        listType={isRent ? 'RENT' : 'SALE'}
        drawnPolygon={drawnPolygon}
        regionBoundary={hasCustomBoundary ? null : (activeRegion?.boundaryPolygon || null)}
        userLocation={userLocation}
        hideMarkers={isDrawingMode || isZoomedOutTooFar}
        hideBoundaries={isDrawingMode}
        interactive={!isDrawingMode}
        onSelectMarker={handleMarkerPress}
        onRegionChange={handleRegionChangeComplete}
        onCameraMoveStart={handleCameraMoveStart}
        onZoomChange={handleZoomChange}
        onBearingChange={handleBearingChange}
        onPolygonCreated={handlePolygonCreated}
        onMapTouch={handleMapTouch}
        isOccluded={sheetSnapState === 'FULL'}
      />

      {/* 2. Zillow Full-Screen Custom Boundary Draw Overlay (Only clean white top bar: <- Draw | Clear | Apply) */}
      <MobileTouchDrawOverlay
        isDrawing={isDrawingMode}
        onApplyDraw={handleApplyDraw}
        onCancelDraw={handleCancelDraw}
      />

      {/* 5. Map View Bottom Controls & Sheets (Hidden completely during Draw mode to match Zillow SS 1) */}
      {viewMode === 'map' && !isDrawingMode && (
        <>
          {/* Zillow Tri-State Bottom Sheet with Anchored HUD (PEEK, DUAL, FULL) */}
          <MobileTriStateBottomSheet
            availableHeight={containerHeight}
            searchRowTotalHeight={effectiveHeaderTotalHeight}
            snapState={sheetSnapState}
            translateYAnim={animatedPosition}
            onSnapChange={handleSnapChange}
            properties={displayedProperties}
            isLoading={loading || isInitialLaunchLoading}
            isMapUpdating={isMapLoading}
            isZoomedOutTooFar={isZoomedOutTooFar}
            onZoomInPress={handleZoomInPress}
            selectedPropertyId={selectedMarkerId}
            onSelectProperty={handleSelectSheetProperty}
            onCheckAvailability={handleCheckAvailability}
            onToggleFavorite={handleToggleFavorite}
            onLongPressFavorite={handleLongPressFavorite}
            isSaved={isSaved}
            savedIds={savedPropertyIds}
            listType={isRent ? 'RENT' : 'SALE'}
            onOpenFilters={handleOpenFilters}
            activeFilterCount={activeFilterCount}
            mapType={mapType}
            onToggleMapType={handleToggleMapType}
            isDrawingMode={isDrawingMode}
            hasCustomBoundary={hasCustomBoundary}
            onStartDraw={handleStartDraw}
            onRecenter={handleRecenter}
            locateMode={locateMode}
            locateFeedback={locateFeedback}
            isSearchSaved={isSearchSaved}
            onToggleSaveSearch={handleToggleSaveSearch}
            searchQuery={hasCustomBoundary ? 'Custom boundary' : searchQuery}
            onOpenSearchModal={handleOpenSearchModal}
            onClearSearch={handleClearSearch}
            onExpandSearchArea={handleExpandSearchArea}
            regionName={hasCustomBoundary ? 'Custom boundary' : activeRegion?.name}
            hideHud={Boolean(selectedMarkerId)}
          />

          {/* Zillow Unified Single & Multi-Unit Mini Preview Carousel directly above clean PEEK sheet */}
          {selectedMarkerId && clusteredMarkers.length > 0 && (
            <GestureDetector gesture={cardDismissGesture}>
              <Animated.View
                style={[
                  styles.carouselAbsoluteWrap,
                  { bottom: PEEK_HEIGHT + 6 },
                  carouselDismissStyle,
                ]}
              >
                <MobilePropertyCardCarousel
                  markers={clusteredMarkers}
                  selectedMarkerId={selectedMarkerId}
                  listType={isRent ? 'RENT' : 'SALE'}
                  onSnapToMarker={handleCarouselSnap}
                  onOpenProperty={(prop) => navigateToProperty(prop, { markViewed: true })}
                  onOpenBuilding={(bldg) => setBuildingDrawerTarget(bldg)}
                  onCheckAvailability={handleCheckAvailability}
                  onToggleSaved={handleToggleFavorite}
                  onLongPressSaved={handleLongPressFavorite}
                  isPropertySaved={isSaved}
                />
              </Animated.View>
            </GestureDetector>
          )}
        </>
      )}

      {/* 3. Stationary Top Search & Filter Bar (Hidden during Draw mode; shows "Custom boundary" with X when applied) */}
      {!isDrawingMode && (
        <View style={styles.stationaryTopHeaderWrapper} pointerEvents="box-none">
          {/* Fixed Search Row - NEVER moves */}
          <View style={[styles.topFloatingBarContainer, { paddingTop: statusBarHeight + 8 }]}>
            {/* Search Pill */}
            <TouchableOpacity
              style={[
                styles.searchPill,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderHairline,
                },
                shadows.card,
              ]}
              activeOpacity={0.88}
              onPress={() => setIsSearchModalVisible(true)}
            >
              <View style={styles.searchIconWrap}>
                <SearchBarMagnifierIcon size={21} color={colors.inkSecondary} />
              </View>
              <Text
                style={[
                  styles.searchInputText,
                  { color: colors.inkPrimary },
                  !hasCustomBoundary && !searchQuery && { color: colors.inkSecondary, fontWeight: '500' },
                ]}
                numberOfLines={1}
              >
                {hasCustomBoundary
                  ? 'Custom boundary'
                  : searchQuery ||
                    activeRegion?.name ||
                    (isRent ? 'Search city, area, or neighborhood' : 'Home features, school, location')}
              </Text>
              {hasCustomBoundary || searchQuery.length > 0 ? (
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    handleClearSearch();
                  }}
                  style={styles.clearSearchBtn}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel={hasCustomBoundary ? 'Clear custom boundary' : 'Clear search'}
                >
                  <SearchClearCircleIcon
                    size={20}
                    backgroundColor={
                      isDark ? 'rgba(151, 168, 174, 0.2)' : 'rgba(62, 72, 75, 0.12)'
                    }
                    iconColor={isDark ? '#C5D1D5' : colors.inkMuted}
                  />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    handleOpenVoiceSearch();
                  }}
                  style={styles.clearSearchBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Voice search"
                >
                  <Ionicons name="mic-outline" size={20} color={colors.inkSecondary} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>

            {/* Circular Filter Button */}
            <TouchableOpacity
              style={[
                styles.filterCircleButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderHairline,
                },
                shadows.card,
              ]}
              onPress={() => setIsFilterModalVisible(true)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={
                activeFilterCount > 0 ? `Filters, ${activeFilterCount} active` : 'Filters'
              }
            >
              <ZillowFilterIcon
                size={20}
                color={activeFilterCount > 0 ? colors.brandPrimary : colors.inkPrimary}
              />
              {activeFilterCount > 0 && (
                <View
                  style={[
                    styles.filterBadge,
                    {
                      backgroundColor: colors.brandPrimary,
                      borderColor: colors.surface,
                    },
                  ]}
                >
                  <Text style={[styles.filterBadgeText, { color: colors.brandForeground }]}>
                    {activeFilterCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {hasActiveFilterChips && (
            <ActiveFilterChipsBar
              chips={activeFilterChips}
              expandedChipId={quickFilterChip?.id ?? null}
              isMapOverlay={sheetSnapState !== 'FULL' && viewMode === 'map'}
              onRemoveChip={handleRemoveFilterChip}
              onPressChip={handlePressFilterChip}
            />
          )}
        </View>
      )}

      {/* "Zoom in to see results" Floating Pill (below search bar when zoomed out past threshold) */}
      {!isDrawingMode && viewMode === 'map' && sheetSnapState !== 'FULL' && isZoomedOutTooFar && (
        <View
          style={[styles.mapStatusOverlayContainer, { top: effectiveHeaderTotalHeight + 10 }]}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            style={[
              styles.zoomInPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderHairline,
              },
              shadows.floating,
            ]}
            onPress={handleZoomInPress}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Zoom in to see results"
          >
            <Ionicons name="search-outline" size={15} color={colors.brandPrimary} style={{ marginRight: 6 }} />
            <Text style={[styles.zoomInPillText, { color: colors.inkPrimary }]}>
              Zoom in to see results
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* TEMPORARY DEV TEST BUTTON: Replay splash animation on demand (remove after testing) */}
      {!isDrawingMode && viewMode === 'map' && sheetSnapState !== 'FULL' && (
        <TouchableOpacity
          style={[
            styles.tempSplashTestBtn,
            {
              top: effectiveHeaderTotalHeight + 10,
              backgroundColor: isDark ? '#0D4E58' : '#0D6E7A',
              borderColor: isDark ? 'rgba(56, 186, 200, 0.55)' : 'rgba(255, 255, 255, 0.35)',
            },
            shadows.floating,
          ]}
          onPress={() => {
            triggerSelectionHaptic();
            replaySplash();
          }}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Test Splash Animation"
        >
          <Ionicons name="sparkles" size={14} color="#FFE49E" style={{ marginRight: 5 }} />
          <Text style={styles.tempSplashTestBtnText}>Test Splash</Text>
        </TouchableOpacity>
      )}

      {/* Centered Bare Imperial Emerald Map Loading Spinner */}
      {!isDrawingMode &&
        viewMode === 'map' &&
        sheetSnapState !== 'FULL' &&
        !isZoomedOutTooFar &&
        (isMapLoading || loading || isInitialLaunchLoading) && (
          <Animated.View
            style={[styles.mapCenterSpinnerWrap, mapCenterSpinnerStyle]}
            pointerEvents="none"
          >
            <ActivityIndicator
              size={Platform.OS === 'android' ? 36 : 'large'}
              color={colors.brandPrimary}
              style={styles.mapSpinnerShadow}
            />
          </Animated.View>
        )}

      {/* 4. Floating Top-Right Camera Stack: 3D Tilt + Auto-Hiding Google Maps Compass */}
      {viewMode === 'map' && !isDrawingMode && (
        <Animated.View
          pointerEvents={sheetSnapState === 'FULL' ? 'none' : 'box-none'}
          style={[
            styles.floating3DWrap,
            { top: effectiveHeaderTotalHeight + 8 },
            floating3DStyle,
          ]}
        >
          <View style={styles.floatingTopRightStack} pointerEvents="box-none">
            <Map3DFloatingButton is3D={is3D} onPress={handleToggle3D} />
            <MapCompassFloatingButton
              bearingShared={bearingShared}
              visible={isMapRotated}
              onPress={handleResetNorth}
            />
          </View>
        </Animated.View>
      )}

      {/* 6. Multi-Unit Building Drawer (opened when user taps the multi-unit mini preview card body) */}
      {!isDrawingMode && buildingDrawerTarget && (
        <MobileBuildingDrawer
          visible={true}
          building={buildingDrawerTarget}
          onClose={() => setBuildingDrawerTarget(null)}
          onSelectUnit={(unit) => {
            setBuildingDrawerTarget(null);
            navigateToProperty(unit, { markViewed: true });
          }}
          onToggleSaved={handleToggleFavorite}
          isSaved={isSaved}
        />
      )}

      {/* 7. Full-Screen Zillow Search Modal (mounted only while open so hidden JSX never re-renders on Explore updates) */}
      {isSearchModalVisible && (
        <MobileSearchModal
          visible={true}
          initialQuery={searchQuery}
          initialListType={isRent ? 'RENT' : 'SALE'}
          onClose={() => setIsSearchModalVisible(false)}
          onSelectRegion={(region, listType) => {
            setLocateModeSynced('idle');
            setDrawnPolygon(null);
            setViewportBounds(null);
            setHasUserMovedMap(false);
            setActiveRegion(region);
            setSearchQuery(region.name);
            const effectiveMode: FilterListingMode = listType === 'RENT' ? 'RENT' : 'SALE';
            setActiveQuickFilter(effectiveMode === 'RENT' ? 'rent' : 'sale');
            const nextFilters =
              modalFilters.list_type && modalFilters.list_type !== effectiveMode
                ? switchListingModeFilters(modalFilters, effectiveMode)
                : { ...modalFilters, list_type: effectiveMode };
            setModalFilters(nextFilters);
            if (region.center) {
              mapboxRef.current?.flyToRegion(region.center, region.zoom || 11);
            }
            if (region.sampleProperties && region.sampleProperties.length > 0) {
              latestFetchSeqRef.current += 1;
              hasCompletedInitialRevealRef.current = true;
              const adapted = getPropertiesForMode(region.sampleProperties, effectiveMode) as PropertyItem[];
              setRawAreaProperties(adapted);
              const filteredAdapted = adapted.filter((p) =>
                matchesPropertyFilters(p, nextFilters, effectiveMode)
              );
              setProperties(filteredAdapted);
              setIsInitialLaunchLoading(false);
              setLoading(false);
              setIsMapLoading(false);
              setRefreshing(false);
            } else {
              fetchHomes(region.name, effectiveMode === 'RENT' ? 'rent' : 'sale', nextFilters, null, {
                regionOverride: region,
                customBoundaryActive: false,
              });
            }
            // Apply remembered mode (DUAL or PEEK)
            setSheetSnapState(preferredMode);
          }}
          onSelectQuery={(queryText, listType) => {
            handleApplySearchQuery(queryText, listType);
          }}
          onSelectCurrentLocation={(listType) => {
            void handleSelectCurrentLocationSearch(listType);
          }}
          onOpenVoiceSearch={handleOpenVoiceSearch}
          onListTypeChange={(listType) => {
            const effectiveMode: FilterListingMode = listType === 'RENT' ? 'RENT' : 'SALE';
            setActiveQuickFilter(effectiveMode === 'RENT' ? 'rent' : 'sale');
            setModalFilters((prev) => switchListingModeFilters(prev, effectiveMode));
            setRawAreaProperties((prev) => getPropertiesForMode(prev, effectiveMode) as PropertyItem[]);
            setProperties((prev) => getPropertiesForMode(prev, effectiveMode) as PropertyItem[]);
          }}
        />
      )}

      {/* 7B. Fluid iOS Liquid-Glass Voice Search Modal */}
      {isVoiceSearchVisible && (
        <MobileVoiceSearchModal
          visible={true}
          onClose={() => setIsVoiceSearchVisible(false)}
          onSearchResult={(spokenText) => {
            handleApplySearchQuery(spokenText, isRent ? 'RENT' : 'SALE');
          }}
        />
      )}

      {/* 6. Fullscreen List Feed (When in 'list' View Mode) */}
      {viewMode === 'list' && (
        <View
          style={[
            styles.listContainer,
            { top: effectiveHeaderTotalHeight + 4, backgroundColor: colors.canvas },
          ]}
        >
          <FlatList
            data={displayedProperties}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.verticalListContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  fetchHomes();
                }}
                colors={[themeColor]}
              />
            }
            ListEmptyComponent={
              !loading ? (
                <EmptyPropertyListState
                  listType={isRent ? 'RENT' : 'SALE'}
                  searchQuery={hasCustomBoundary ? 'Custom boundary' : searchQuery}
                  regionName={hasCustomBoundary ? 'Custom boundary' : activeRegion?.name}
                  activeFilterCount={activeFilterCount}
                  hasCustomBoundary={hasCustomBoundary}
                  onOpenFilters={handleOpenFilters}
                  onOpenSearchModal={handleOpenSearchModal}
                  onClearSearch={handleClearSearch}
                  onExpandSearchArea={() => {
                    setViewMode('map');
                    handleExpandSearchArea();
                  }}
                />
              ) : undefined
            }
            renderItem={({ item }) => {
              const photoUrl =
                item.property_media?.[0]?.url ||
                'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80';
              const isSavedItem = savedPropertyIds.has(item.id);

              return (
                <TouchableOpacity
                  style={[
                    styles.vertCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.borderHairline,
                    },
                    shadows.card,
                  ]}
                  activeOpacity={0.92}
                  onPress={() => navigateToProperty(item)}
                >
                  <View style={[styles.vertImageContainer, { backgroundColor: colors.executiveBg }]}>
                    <Image source={{ uri: photoUrl }} style={styles.vertImage} resizeMode="cover" />
                    <View style={[styles.vertPriceTag, { backgroundColor: themeColor }]}>
                      <Text style={[styles.vertPriceText, { color: colors.brandForeground }]}>
                        {formatPricePill(item.price)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.vertHeartBtn}
                      onPress={() => handleToggleFavorite(item.id)}
                      onLongPress={() => handleLongPressFavorite(item.id)}
                      delayLongPress={300}
                    >
                      <Ionicons
                        name={isSavedItem ? 'heart' : 'heart-outline'}
                        size={18}
                        color={isSavedItem ? colors.heartActive : '#FFFFFF'}
                      />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.vertDetails}>
                    <Text style={[styles.vertTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={[styles.vertAddress, { color: colors.inkSecondary }]} numberOfLines={1}>
                      {item.address || 'Prime Location'}
                    </Text>
                    <View style={[styles.vertSpecsRow, { borderTopColor: colors.borderHairline }]}>
                      {item.bedrooms !== undefined && item.bedrooms !== null ? (
                        <Text style={[styles.vertSpecText, { color: colors.inkSecondary }]}>
                          {item.bedrooms} bd ·{' '}
                        </Text>
                      ) : null}
                      {item.bathrooms !== undefined && item.bathrooms !== null ? (
                        <Text style={[styles.vertSpecText, { color: colors.inkSecondary }]}>
                          {item.bathrooms} ba ·{' '}
                        </Text>
                      ) : null}
                      {item.area_sqft ? (
                        <Text style={[styles.vertSpecText, { color: colors.inkSecondary }]}>
                          {item.area_sqft} sqft
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            }}
          />

          {/* Floating Bottom-Center "Map" Toggle Pill */}
          <View style={styles.bottomPillWrap} pointerEvents="box-none">
            <TouchableOpacity
              style={[styles.viewTogglePill, { backgroundColor: colors.executiveBg }]}
              onPress={() => setViewMode('map')}
              activeOpacity={0.88}
            >
              <Ionicons name="map" size={16} color={colors.executiveText} style={{ marginRight: 6 }} />
              <Text style={[styles.viewToggleText, { color: colors.executiveText }]}>Map</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 7. Comprehensive Filter Modal Full-Screen Sheet (mounted only while open) */}
      {isFilterModalVisible && (
        <MobileFilterModal
          visible={true}
          onClose={() => setIsFilterModalVisible(false)}
          filters={modalFilters}
          activeMode={isRent ? 'RENT' : 'SALE'}
          candidateProperties={filterCandidatePool}
          searchQuery={searchQuery}
          regionName={activeRegion?.name}
          drawnPolygon={drawnPolygon}
          totalMatches={displayedProperties.length}
          onApply={applyFiltersAndRefetch}
          onReset={handleResetFilters}
          onSaveSearch={(draftFilters, existingSavedId, liveCount) => {
            const nextMode: FilterListingMode = draftFilters.list_type || (isRent ? 'RENT' : 'SALE');
            const normalizedDraft: MobileFilterState = {
              ...draftFilters,
              list_type: nextMode,
            };
            setModalFilters(normalizedDraft);
            setActiveQuickFilter(nextMode === 'RENT' ? 'rent' : 'sale');
            setSaveSearchEditId(existingSavedId);
            setSaveSearchMatchCount(liveCount);
            setIsFilterModalVisible(false);
            fetchHomes(
              searchQuery,
              nextMode === 'RENT' ? 'rent' : 'sale',
              normalizedDraft,
              mapBoundsRef.current,
              {
                isMapViewport: hasCustomBoundary || !activeRegion,
                customBoundaryActive: hasCustomBoundary,
              }
            );
            setIsSaveSearchModalVisible(true);
          }}
        />
      )}

      {/* 7C. Single-Filter Quick-Edit Bottom Sheet (opened by tapping an active filter chip) */}
      {quickFilterChip && (
        <QuickFilterBottomSheet
          visible={true}
          chip={quickFilterChip}
          filters={modalFilters}
          activeMode={isRent ? 'RENT' : 'SALE'}
          candidateProperties={filterCandidatePool}
          onApply={applyFiltersAndRefetch}
          onClose={() => setQuickFilterChip(null)}
        />
      )}

      {/* 8. Save Search & Boundary Alert Modal (mounted only while open) */}
      {isSaveSearchModalVisible && (
        <MobileSaveSearchModal
          visible={true}
          onClose={() => {
            setIsSaveSearchModalVisible(false);
            setSaveSearchEditId(null);
            setSaveSearchMatchCount(undefined);
          }}
          searchQuery={searchQuery}
          regionName={activeRegion?.name}
          modalFilters={modalFilters}
          activeQuickFilter={activeQuickFilter}
          drawnPolygon={drawnPolygon}
          existingSearchId={saveSearchEditId}
          matchCount={saveSearchMatchCount ?? displayedProperties.length}
          onSaved={(savedItem) => {
            const freqLabel =
              savedItem.notification_frequency === 'DAILY'
                ? 'Daily digest active'
                : savedItem.notification_frequency === 'NEVER'
                ? 'Alerts off'
                : 'Instant alerts active';
            showSavedSearchToast(savedItem.name, freqLabel);
          }}
          onDeleted={() => {
            setSaveSearchEditId(null);
          }}
        />
      )}

      {/* 9. Top Floating Saved Search Toast Banner */}
      {savedSearchToast && (
        <RNAnimated.View
          style={[
            styles.toastBanner,
            {
              top: insets.top + 8,
              backgroundColor: colors.executiveBg,
              borderColor: colors.glassDarkBorder,
              transform: [{ translateY: toastAnim }],
            },
          ]}
        >
          <View style={[styles.toastIconWrap, { backgroundColor: colors.brandPrimary }]}>
            <Ionicons name="bookmark" size={17} color={colors.brandForeground} />
          </View>
          <View style={styles.toastTextWrap}>
            <Text style={[styles.toastTitle, { color: colors.executiveText }]} numberOfLines={1}>
              Saved "{savedSearchToast.name}"
            </Text>
            <Text style={styles.toastSubtitle} numberOfLines={1}>
              {savedSearchToast.frequency} • Saved to profile
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/saved')}
            style={styles.toastActionPill}
            activeOpacity={0.8}
          >
            <Text style={styles.toastActionText}>View</Text>
          </TouchableOpacity>
        </RNAnimated.View>
      )}
      {/* 10. Direct Check Availability / Contact Advisor Bottom Sheet */}
      {contactProperty && contactEnriched && (
        <ContactAgentModal
          visible={!!contactProperty}
          onClose={() => setContactProperty(null)}
          mode={contactEnriched.list_type === 'RENT' ? 'availability' : 'contact'}
          listType={contactEnriched.list_type}
          propertyId={contactProperty.id}
          propertyTitle={contactEnriched.title}
          propertyPriceFormatted={formatINRFull(contactEnriched.price, contactEnriched.list_type)}
          propertyImageUrl={contactEnriched.categorizedMedia[0]?.url}
          agentName={contactEnriched.agent.name}
          agentAvatarUrl={contactEnriched.agent.avatarUrl}
          agentAgency={contactEnriched.agent.agency}
          ownerId={(contactProperty as any)?.owner_id}
          onChatWithAgent={() => {
            setContactProperty(null);
            router.push('/(tabs)/messages');
          }}
        />
      )}
    </View>
  );
}

export default React.memo(UserAppHomeScreen, () => true);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  stationaryTopHeaderWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    elevation: 20,
    backgroundColor: 'transparent',
  },
  topFloatingBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 10,
    zIndex: 2,
  },
  searchPill: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  searchIconWrap: {
    marginRight: 10,
  },
  searchInputText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  clearSearchBtn: {
    padding: 2,
    marginLeft: 6,
  },
  filterCircleButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
  },
  filterBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  floating3DWrap: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 66 : 70,
    right: 16,
    zIndex: 35,
    overflow: 'visible',
  },
  floatingTopRightStack: {
    alignItems: 'center',
    gap: 10,
    overflow: 'visible',
  },
  carouselAbsoluteWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 50,
  },
  listContainer: {
    position: 'absolute',
    top: 150,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 35,
  },
  verticalListContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 90,
    gap: 16,
  },
  vertCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  vertImageContainer: {
    width: '100%',
    height: 180,
    position: 'relative',
  },
  vertImage: {
    width: '100%',
    height: '100%',
  },
  vertPriceTag: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  vertPriceText: {
    fontSize: 15,
    fontWeight: '900',
  },
  vertHeartBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(18, 17, 16, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vertDetails: {
    padding: 14,
  },
  vertTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  vertAddress: {
    fontSize: 12,
    marginBottom: 8,
  },
  vertSpecsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  vertSpecText: {
    fontSize: 12,
    fontWeight: '600',
  },
  bottomPillWrap: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 50,
  },
  viewTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  viewToggleText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  toastBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    borderWidth: 1,
  },
  toastIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  toastTextWrap: {
    flex: 1,
    paddingRight: 8,
  },
  toastTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  toastSubtitle: {
    fontSize: 11,
    color: 'rgba(245, 244, 240, 0.72)',
    fontWeight: '500',
    marginTop: 2,
  },
  toastActionPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  toastActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  mapStatusOverlayContainer: {
    position: 'absolute',
    left: 68,
    right: 68,
    alignItems: 'center',
    zIndex: 36,
  },
  zoomInPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 1,
  },
  zoomInPillText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  tempSplashTestBtn: {
    position: 'absolute',
    left: 14,
    zIndex: 45,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  tempSplashTestBtnText: {
    color: '#FAF7F2',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  mapCenterSpinnerWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 38,
  },
  mapSpinnerShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
  },
});
