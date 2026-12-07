import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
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
  toggleSavedProperty,
  getSavedProperties,
  SearchBounds,
  SearchPropertiesParams,
} from '@repo/api';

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
import { MobileSearchModal } from '../../components/MobileSearchModal';
import { SearchRegion, SEARCH_REGIONS } from '../../data/searchRegions';
import {
  ALL_DEMO_PROPERTIES,
  adaptPropertyForListType,
  getPropertiesForMode,
} from '../../data/mockProperties';
import { ContactAgentModal } from '../../components/property';
import { getEnrichedPropertyDetails } from '../../types/propertyDetails';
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
    if (filters.prop_type && filters.prop_type !== 'ALL') {
      adapted = adapted.filter(
        (p) => String(p.prop_type || '').toUpperCase() === String(filters.prop_type).toUpperCase()
      );
    }
    const minBeds = filters.bedrooms ?? filters.minBeds;
    if (minBeds && minBeds > 0) {
      adapted = adapted.filter((p) => (p.bedrooms ?? 0) >= minBeds);
    }
    if (filters.bathrooms && filters.bathrooms > 0) {
      adapted = adapted.filter((p) => (p.bathrooms ?? 0) >= filters.bathrooms!);
    }
    if (filters.isVerified) {
      adapted = adapted.filter((p) => Boolean(p.isVerified));
    }
    if (filters.priceRange === 'under_50l') {
      adapted = adapted.filter((p) => (p.price || 0) <= 5000000);
    } else if (filters.priceRange === '50l_1cr') {
      adapted = adapted.filter((p) => (p.price || 0) >= 5000000 && (p.price || 0) <= 10000000);
    } else if (filters.priceRange === '1cr_3cr') {
      adapted = adapted.filter((p) => (p.price || 0) >= 10000000 && (p.price || 0) <= 30000000);
    } else if (filters.priceRange === 'above_3cr') {
      adapted = adapted.filter((p) => (p.price || 0) >= 30000000);
    }
  }

  return adapted;
}

interface QuickFilter {
  id: string;
  label: string;
  prop_type?: string;
  list_type?: string;
  minBeds?: number;
}

const QUICK_FILTERS: QuickFilter[] = [
  { id: 'all', label: 'All' },
  { id: 'sale', label: 'For Sale', list_type: 'SALE' },
  { id: 'rent', label: 'For Rent', list_type: 'RENT' },
  { id: '1bed', label: '1+ Bed', minBeds: 1 },
  { id: '2bed', label: '2+ Bed', minBeds: 2 },
  { id: 'villa', label: 'Villa', prop_type: 'VILLA' },
  { id: 'apt', label: 'Apartment', prop_type: 'APARTMENT' },
];

function UserAppHomeScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { user } = useAuth();

  // View Mode: 'map' (Fullscreen Map + Snapping Card) | 'list' (Vertical Feed)
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');

  // Properties State
  const [properties, setProperties] = useState<PropertyItem[]>([]);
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
  const [isSearchSaved, setIsSearchSaved] = useState(false);
  const [viewedPropertyIds, setViewedPropertyIds] = useState<Set<string>>(new Set());
  const [savedPropertyIds, setSavedPropertyIds] = useState<Set<string>>(new Set());

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('Mumbai Luxury Homes');
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);
  const [activeRegion, setActiveRegion] = useState<SearchRegion | null>(() => {
    return SEARCH_REGIONS.find((r) => r.id === 'mumbai') || SEARCH_REGIONS[0] || null;
  });
  const [preferredMode, setPreferredMode] = useState<'DUAL' | 'PEEK'>('DUAL');
  const [activeQuickFilter, setActiveQuickFilter] = useState('rent');
  const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);
  const [modalFilters, setModalFilters] = useState<MobileFilterState>({});

  // Map Controls State
  const [mapType, setMapType] = useState<'standard' | 'satellite'>('standard');
  const [is3D, setIs3D] = useState(false);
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

  // Save Search Modal / Toast State
  const [isSaveSearchModalVisible, setIsSaveSearchModalVisible] = useState(false);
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
          setModalFilters(search.filters as MobileFilterState);
          if (search.filters.list_type) {
            setActiveQuickFilter(search.filters.list_type.toLowerCase() === 'rent' ? 'rent' : 'sale');
          }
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
        setIsSearchSaved(true);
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

  // Load Saved Properties for Authenticated User
  useEffect(() => {
    if (user?.id) {
      getSavedProperties(user.id)
        .then((data) => {
          if (Array.isArray(data)) {
            setSavedPropertyIds(new Set(data.map((item: any) => item.property_id || item.id)));
          }
        })
        .catch(() => {});
    }
  }, [user?.id]);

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

      try {
        const quick = QUICK_FILTERS.find((f) => f.id === quickFilterId);
        const params: SearchPropertiesParams = {};

        // Merge quick filters and advanced modal filters
        const listType =
          advancedFilters.list_type ||
          quick?.list_type ||
          (quickFilterId === 'rent' ? 'RENT' : 'SALE');
        if (listType) params.list_type = listType;

        const propType = advancedFilters.prop_type || quick?.prop_type;
        if (propType) params.prop_type = propType;

        const beds = advancedFilters.bedrooms || quick?.minBeds;
        if (beds) params.bedrooms = beds;

        if (advancedFilters.bathrooms) {
          params.bathrooms = advancedFilters.bathrooms;
        }

        // Price Presets
        if (advancedFilters.priceRange === 'under_50l') {
          params.maxPrice = 5000000;
        } else if (advancedFilters.priceRange === '50l_1cr') {
          params.minPrice = 5000000;
          params.maxPrice = 10000000;
        } else if (advancedFilters.priceRange === '1cr_3cr') {
          params.minPrice = 10000000;
          params.maxPrice = 30000000;
        } else if (advancedFilters.priceRange === 'above_3cr') {
          params.minPrice = 30000000;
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
          if (!bounds && !queryText.trim() && quickFilterId === 'all' && !isCustomArea) {
            data = await searchWithTimeout(getPublishedProperties());
          }
        }

        if (data && data.length > 0) {
          // Normalize coordinates strictly to finite numbers; drop rows lacking real coords during bounded viewport queries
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

          const validMatches =
            shouldUseBounds && bounds
              ? normalized.filter((p) => isPointInBounds(p.latitude!, p.longitude!, bounds, 0.06))
              : normalized;

          if (validMatches.length > 0) {
            finalList = validMatches;
          } else {
            finalList = getFallbackProperties(
              isCustomArea || isViewportRefresh ? '' : queryText,
              bounds,
              listType,
              isCustomArea || isViewportRefresh ? null : effectiveRegion,
              { ...advancedFilters, prop_type: propType, minBeds: beds },
              shouldUseBounds
            );
          }
        } else {
          // Client-side fallback filtered by viewport bounds / region & calibrated to listType + filters
          finalList = getFallbackProperties(
            isCustomArea || isViewportRefresh ? '' : queryText,
            bounds,
            listType,
            isCustomArea || isViewportRefresh ? null : effectiveRegion,
            { ...advancedFilters, prop_type: propType, minBeds: beds },
            shouldUseBounds
          );
        }
      } catch (err) {
        console.warn('[UserApp] searchProperties fallback:', err);
        const fallbackListType =
          advancedFilters.list_type || (quickFilterId === 'rent' ? 'RENT' : 'SALE');
        finalList = getFallbackProperties(
          isCustomArea || isViewportRefresh ? '' : queryText,
          bounds,
          fallbackListType,
          isCustomArea || isViewportRefresh ? null : effectiveRegion,
          advancedFilters,
          Boolean(bounds && (isCustomArea || isViewportRefresh || !effectiveRegion))
        );
      }

      if (!isMountedRef.current || requestSeq !== latestFetchSeqRef.current) {
        return;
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

  // Filter properties strictly to: (1) valid search zoom, (2) custom boundary polygon if active, AND (3) current map viewport bounds once user moves map or applies boundary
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

    return list;
  }, [properties, drawnPolygon, viewportBounds, hasUserMovedMap, isZoomedOutTooFar]);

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

  // Toggle Favorite (stable across savedPropertyIds changes so React.memo property cards don't all re-render)
  const handleToggleFavorite = useCallback(async (propertyId: string) => {
    const isCurrentlySaved = savedPropertyIdsRef.current.has(propertyId);
    setSavedPropertyIds((prev) => {
      const next = new Set(prev);
      if (isCurrentlySaved) next.delete(propertyId);
      else next.add(propertyId);
      return next;
    });

    if (user?.id) {
      try {
        await toggleSavedProperty(user.id, propertyId);
      } catch (err) {
        console.warn('[UserApp] toggleSavedProperty error:', err);
      }
    }
  }, [user?.id]);

  const handleCameraMoveStart = useCallback(() => {
    if (debounceRegionTimerRef.current) {
      clearTimeout(debounceRegionTimerRef.current);
      debounceRegionTimerRef.current = null;
      setIsMapLoading(false);
    }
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

  // Recenter Map
  const handleRecenter = useCallback(() => {
    mapboxRef.current?.recenter();
  }, []);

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
    // Level camera to 2D for accurate drawing, keeping any prior boundary intact in case user taps Back
    if (is3D) {
      setIs3D(false);
    }
    setSelectedMarkerId(null);
    setBuildingDrawerTarget(null);
    setIsDrawingMode(true);
  }, [is3D]);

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
  const handleToggleSaveSearch = useCallback(() => setIsSaveSearchModalVisible(true), []);
  const handleOpenSearchModal = useCallback(() => setIsSearchModalVisible(true), []);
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

  // Dynamic Theme Color (Solid Brand Rose for SALE, Zillow Signature Deep Violet for RENT)
  const isRent = activeQuickFilter === 'rent' || modalFilters.list_type === 'RENT';
  const themeColor = isRent ? '#7B1FA2' : '#e11d48';

  // Active filter count for badge
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (modalFilters.list_type) count++;
    if (modalFilters.prop_type) count++;
    if (modalFilters.bedrooms) count++;
    if (modalFilters.bathrooms) count++;
    if (modalFilters.priceRange) count++;
    if (modalFilters.isVerified) count++;
    return count;
  }, [modalFilters]);

  // Status Bar and Safe Area Insets for Stationary Header
  const insets = useSafeAreaInsets();
  const statusBarHeight = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;
  const headerPaddingTop = statusBarHeight + 8;
  const searchRowTotalHeight = headerPaddingTop + 56;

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
    return {
      opacity: interpolate(
        animatedPosition.value,
        [searchRowTotalHeight, searchRowTotalHeight + 60, dualY],
        [0, 0.4, 1],
        Extrapolation.CLAMP
      ),
    };
  });

  // Dynamically centers the bare Brand Rose loading spinner inside the visible map area (between top search bar & bottom sheet)
  const mapCenterSpinnerStyle = useAnimatedStyle(() => {
    const visibleBottom = Math.min(fullHeight, Math.max(searchRowTotalHeight + 80, animatedPosition.value));
    const centerY = (searchRowTotalHeight + visibleBottom) / 2;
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
      style={styles.container}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (h > 100 && h !== containerHeight) {
          setContainerHeight(h);
        }
      }}
    >
      <StatusBar barStyle="dark-content" />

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
        hideMarkers={isDrawingMode || isZoomedOutTooFar}
        hideBoundaries={isDrawingMode}
        interactive={!isDrawingMode}
        onSelectMarker={handleMarkerPress}
        onRegionChange={handleRegionChangeComplete}
        onCameraMoveStart={handleCameraMoveStart}
        onZoomChange={handleZoomChange}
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
            searchRowTotalHeight={searchRowTotalHeight}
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
            isSaved={isSaved}
            savedIds={savedPropertyIds}
            listType={isRent ? 'RENT' : 'SALE'}
            onOpenFilters={handleOpenFilters}
            activeFilterCount={activeFilterCount}
            mapType={mapType}
            onToggleMapType={handleToggleMapType}
            isDrawingMode={isDrawingMode}
            onStartDraw={handleStartDraw}
            onRecenter={handleRecenter}
            isSearchSaved={isSearchSaved}
            onToggleSaveSearch={handleToggleSaveSearch}
            searchQuery={hasCustomBoundary ? 'Custom boundary' : searchQuery}
            onOpenSearchModal={handleOpenSearchModal}
            onClearSearch={handleClearSearch}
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
              style={styles.searchPill}
              activeOpacity={0.88}
              onPress={() => setIsSearchModalVisible(true)}
            >
              <Ionicons name="search" size={19} color="#0f172a" style={{ marginRight: 8 }} />
              <Text
                style={[
                  styles.searchInputText,
                  !hasCustomBoundary && !searchQuery && styles.searchPlaceholderText,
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
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={hasCustomBoundary ? 'Clear custom boundary' : 'Clear search'}
                >
                  <Ionicons name="close-circle" size={20} color="#64748b" />
                </TouchableOpacity>
              ) : (
                <Ionicons name="mic-outline" size={19} color="#94a3b8" />
              )}
            </TouchableOpacity>

            {/* Circular Filter Button */}
            <TouchableOpacity
              style={[
                styles.filterCircleButton,
                activeFilterCount > 0 && styles.filterCircleButtonActive,
              ]}
              onPress={() => setIsFilterModalVisible(true)}
              activeOpacity={0.85}
            >
              <ZillowFilterIcon
                size={20}
                color={activeFilterCount > 0 ? '#ffffff' : '#0f172a'}
              />
              {activeFilterCount > 0 && (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Zillow "Zoom in to see results" Floating Pill (below search bar when zoomed out past threshold) */}
      {!isDrawingMode && viewMode === 'map' && sheetSnapState !== 'FULL' && isZoomedOutTooFar && (
        <View
          style={[styles.mapStatusOverlayContainer, { top: searchRowTotalHeight + 10 }]}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            style={styles.zoomInPill}
            onPress={handleZoomInPress}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Zoom in to see results"
          >
            <Ionicons name="search-outline" size={15} color="#006aff" style={{ marginRight: 6 }} />
            <Text style={styles.zoomInPillText}>Zoom in to see results</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Centered Bare Brand Rose Map Loading Spinner (no background box; 36px balanced size + drop shadow) */}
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
              color="#e11d48"
              style={styles.mapSpinnerShadow}
            />
          </Animated.View>
        )}

      {/* 4. Floating 3D Perspective Tilt Button (Hidden during Draw mode; fades out in FULL mode) */}
      {!isDrawingMode && (
        <Animated.View
          pointerEvents={sheetSnapState === 'FULL' ? 'none' : 'auto'}
          style={[
            styles.floating3DWrap,
            { top: searchRowTotalHeight + 8 },
            floating3DStyle,
          ]}
        >
          <TouchableOpacity
            style={[styles.floating3DCircle, is3D && styles.floating3DCircleActive]}
            onPress={handleToggle3D}
            activeOpacity={0.85}
          >
            <Text style={[styles.floating3DText, is3D && styles.floating3DTextActive]}>3D</Text>
          </TouchableOpacity>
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
            setDrawnPolygon(null);
            setViewportBounds(null);
            setHasUserMovedMap(false);
            setActiveRegion(region);
            setSearchQuery(region.name);
            const effectiveMode = listType === 'RENT' ? 'RENT' : 'SALE';
            if (listType === 'RENT') {
              setActiveQuickFilter('rent');
            } else if (listType === 'SALE') {
              setActiveQuickFilter('sale');
            }
            if (region.center) {
              mapboxRef.current?.flyToRegion(region.center, region.zoom || 11);
            }
            if (region.sampleProperties && region.sampleProperties.length > 0) {
              latestFetchSeqRef.current += 1;
              hasCompletedInitialRevealRef.current = true;
              const adapted = getPropertiesForMode(region.sampleProperties, effectiveMode) as PropertyItem[];
              setProperties(adapted);
              setIsInitialLaunchLoading(false);
              setLoading(false);
              setIsMapLoading(false);
              setRefreshing(false);
            } else {
              fetchHomes(region.name, effectiveMode === 'RENT' ? 'rent' : 'sale', modalFilters, null, {
                regionOverride: region,
                customBoundaryActive: false,
              });
            }
            // Apply remembered mode (DUAL or PEEK)
            setSheetSnapState(preferredMode);
          }}
          onSelectQuery={(queryText, listType) => {
            setDrawnPolygon(null);
            setViewportBounds(null);
            setHasUserMovedMap(false);
            const matched = SEARCH_REGIONS.find(
              (r) => r.name.toLowerCase() === queryText.toLowerCase() || r.city.toLowerCase() === queryText.toLowerCase()
            ) || null;
            setActiveRegion(matched);
            setSearchQuery(queryText);
            const filterId = listType === 'RENT' ? 'rent' : 'sale';
            if (listType === 'RENT') {
              setActiveQuickFilter('rent');
            } else if (listType === 'SALE') {
              setActiveQuickFilter('sale');
            }
            if (matched?.center) {
              mapboxRef.current?.flyToRegion(matched.center, matched.zoom || 11);
            }
            fetchHomes(queryText, filterId, modalFilters, null, {
              regionOverride: matched,
              customBoundaryActive: false,
            });
            setSheetSnapState(preferredMode);
          }}
          onListTypeChange={(listType) => {
            if (listType === 'RENT') {
              setActiveQuickFilter('rent');
            } else {
              setActiveQuickFilter('sale');
            }
            setProperties((prev) => getPropertiesForMode(prev, listType) as PropertyItem[]);
          }}
        />
      )}

      {/* 6. Fullscreen List Feed (When in 'list' View Mode) */}
      {viewMode === 'list' && (
        <View style={styles.listContainer}>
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
            renderItem={({ item }) => {
              const photoUrl =
                item.property_media?.[0]?.url ||
                'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80';
              const isSaved = savedPropertyIds.has(item.id);

              return (
                <TouchableOpacity
                  style={styles.vertCard}
                  activeOpacity={0.92}
                  onPress={() => navigateToProperty(item)}
                >
                  <View style={styles.vertImageContainer}>
                    <Image source={{ uri: photoUrl }} style={styles.vertImage} resizeMode="cover" />
                    <View style={[styles.vertPriceTag, { backgroundColor: themeColor }]}>
                      <Text style={styles.vertPriceText}>{formatPricePill(item.price)}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.vertHeartBtn}
                      onPress={() => handleToggleFavorite(item.id)}
                    >
                      <Ionicons
                        name={isSaved ? 'heart' : 'heart-outline'}
                        size={18}
                        color={isSaved ? themeColor : '#ffffff'}
                      />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.vertDetails}>
                    <Text style={styles.vertTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.vertAddress} numberOfLines={1}>
                      {item.address || 'Prime Location'}
                    </Text>
                    <View style={styles.vertSpecsRow}>
                      {item.bedrooms !== undefined && item.bedrooms !== null ? (
                        <Text style={styles.vertSpecText}>{item.bedrooms} bd · </Text>
                      ) : null}
                      {item.bathrooms !== undefined && item.bathrooms !== null ? (
                        <Text style={styles.vertSpecText}>{item.bathrooms} ba · </Text>
                      ) : null}
                      {item.area_sqft ? (
                        <Text style={styles.vertSpecText}>{item.area_sqft} sqft</Text>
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
              style={styles.viewTogglePill}
              onPress={() => setViewMode('map')}
              activeOpacity={0.88}
            >
              <Ionicons name="map" size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.viewToggleText}>Map</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 7. Comprehensive Filter Modal Bottom Sheet (mounted only while open) */}
      {isFilterModalVisible && (
        <MobileFilterModal
          visible={true}
          onClose={() => setIsFilterModalVisible(false)}
          filters={modalFilters}
          totalMatches={displayedProperties.length}
          onApply={(newFilters) => {
            setModalFilters(newFilters);
            if (newFilters.list_type === 'RENT') setActiveQuickFilter('rent');
            else if (newFilters.list_type === 'SALE') setActiveQuickFilter('sale');
            fetchHomes(searchQuery, newFilters.list_type === 'SALE' ? 'sale' : newFilters.list_type === 'RENT' ? 'rent' : activeQuickFilter, newFilters, mapBoundsRef.current, {
              isMapViewport: hasCustomBoundary || !activeRegion,
              customBoundaryActive: hasCustomBoundary,
            });
          }}
          onReset={() => {
            setModalFilters({});
            fetchHomes(searchQuery, activeQuickFilter, {}, mapBoundsRef.current, {
              isMapViewport: hasCustomBoundary || !activeRegion,
              customBoundaryActive: hasCustomBoundary,
            });
          }}
        />
      )}

      {/* 8. Save Search & Boundary Alert Modal (mounted only while open) */}
      {isSaveSearchModalVisible && (
        <MobileSaveSearchModal
          visible={true}
          onClose={() => setIsSaveSearchModalVisible(false)}
          searchQuery={searchQuery}
          regionName={activeRegion?.name}
          modalFilters={modalFilters}
          activeQuickFilter={activeQuickFilter}
          drawnPolygon={drawnPolygon}
          onSaved={(savedItem) => {
            setIsSearchSaved(true);
            const freqLabel =
              savedItem.notification_frequency === 'DAILY'
                ? 'Daily digest active'
                : savedItem.notification_frequency === 'NEVER'
                ? 'Alerts off'
                : 'Instant alerts active';
            showSavedSearchToast(savedItem.name, freqLabel);
          }}
          onDeleted={() => {
            setIsSearchSaved(false);
          }}
        />
      )}

      {/* 9. iOS-style Top Floating Toast Banner */}
      {savedSearchToast && (
        <RNAnimated.View
          style={[
            styles.toastBanner,
            {
              top: insets.top + 8,
              transform: [{ translateY: toastAnim }],
            },
          ]}
        >
          <View style={styles.toastIconWrap}>
            <Ionicons name="bookmark" size={17} color="#ffffff" />
          </View>
          <View style={styles.toastTextWrap}>
            <Text style={styles.toastTitle} numberOfLines={1}>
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
    backgroundColor: '#f8fafc',
  },
  map: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  // Price Pill Markers
  markerAnchor: {
    alignItems: 'center',
  },
  pricePill: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 3,
    elevation: 4,
  },
  pricePillDefault: {
    backgroundColor: '#e11d48',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  pricePillSelected: {
    backgroundColor: '#be123c',
    borderWidth: 2,
    borderColor: '#ffffff',
    transform: [{ scale: 1.15 }],
  },
  pricePillViewed: {
    backgroundColor: '#fff1f2',
    borderWidth: 1.5,
    borderColor: '#fecdd3',
  },
  pricePillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  pricePillTextDefault: {
    color: '#ffffff',
  },
  pricePillTextSelected: {
    color: '#ffffff',
    fontWeight: '900',
  },
  pricePillTextViewed: {
    color: '#9f1239',
  },
  markerCaret: {
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderTopWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  markerCaretDefault: {
    borderTopColor: '#e11d48',
  },
  markerCaretSelected: {
    borderTopColor: '#be123c',
  },
  markerCaretViewed: {
    borderTopColor: '#fff1f2',
  },

  // Top Stationary Header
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
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchInputText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  searchPlaceholderText: {
    color: '#64748b',
    fontWeight: '500',
  },
  clearSearchBtn: {
    padding: 4,
  },
  filterCircleButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    position: 'relative',
  },
  filterCircleButtonActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  filterBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#2563eb',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  filterBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '800',
  },
  drawnShapeBannerContainer: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 64 : 68,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 34,
  },
  // Floating 3D Perspective Tilt Button (Positioned cleanly on top-right below the circular filter button)
  floating3DWrap: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 66 : 70,
    right: 16,
    zIndex: 35,
  },
  floating3DCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  floating3DCircleActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  floating3DText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
  },
  floating3DTextActive: {
    color: '#ffffff',
  },
  quickFilterList: {
    paddingTop: 8,
    gap: 6,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
  },
  quickChipActive: {
    backgroundColor: '#0f172a',
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  quickChipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },

  // Sub Bar (Draw, Search as move, Clear)
  subBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  subPillActive: {
    backgroundColor: '#e11d48',
    borderColor: '#e11d48',
  },
  subPillMoveActive: {
    borderColor: '#cbd5e1',
  },
  subPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
  },
  subPillTextActive: {
    color: '#ffffff',
  },
  microDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#cbd5e1',
    marginRight: 6,
  },
  microDotActive: {
    backgroundColor: '#059669',
  },
  clearBoundaryPill: {
    backgroundColor: '#fff1f2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  clearBoundaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#e11d48',
  },

  // Bottom Summary Sheet Card (Zillow Style)
  bottomSummaryCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 32 : 18,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    zIndex: 30,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 6,
  },
  carouselAbsoluteWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 50,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },



  // Fullscreen Vertical List View
  listContainer: {
    position: 'absolute',
    top: 150,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#f8fafc',
    zIndex: 35,
  },
  verticalListContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 90,
    gap: 16,
  },
  vertCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  vertImageContainer: {
    width: '100%',
    height: 180,
    position: 'relative',
    backgroundColor: '#0f172a',
  },
  vertImage: {
    width: '100%',
    height: '100%',
  },
  vertPriceTag: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: '#e11d48',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  vertPriceText: {
    color: '#ffffff',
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
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vertDetails: {
    padding: 14,
  },
  vertTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  vertAddress: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 8,
  },
  vertSpecsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
  },
  vertSpecText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },

  // Floating Bottom "List / Map" Toggle Pill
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
    backgroundColor: '#0f172a',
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
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },

  // iOS Top Floating Toast Banner
  toastBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  toastIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2563eb',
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
    color: '#ffffff',
    letterSpacing: -0.2,
  },
  toastSubtitle: {
    fontSize: 11,
    color: '#cbd5e1',
    fontWeight: '500',
    marginTop: 2,
  },
  toastActionPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  toastActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  // Zillow Floating Map Status Indicator ("Zoom in to see results" Pill & Pan/Swipe Spinner)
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
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 6,
  },
  zoomInPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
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
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
  },
});
