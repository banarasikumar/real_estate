import React, {
  startTransition,
  useEffect,
  useState,
  useRef,
  useMemo,
  useCallback,
  type ComponentRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  Linking,
  Modal,
  StatusBar,
  AppState,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  Easing,
  cancelAnimation,
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedReaction,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  type SharedValue,
} from 'react-native-reanimated';
import {
  getPropertyById,
  useAuth,
  trackPropertyView,
  getOrCreateConversation,
} from '@repo/api';
import {
  handleHeartLongPress,
  handleHeartTap,
  useSavedProperties,
} from '../../services/savedPropertiesStore';
import { getEffectiveProfileUserId } from '../../services/userProfileStore';
import { findDemoPropertyById } from '../../data/mockProperties';
import { getPropertyPreview } from '../../services/propertyPreviewCache';
import { getEnrichedPropertyDetails, MediaCategory } from '../../types/propertyDetails';
import {
  HERO_HEIGHT,
  PropertyHeroParallaxCarousel,
  PropertyStickyNavBar,
  type MediaPillKind,
  FullScreenPhotoGalleryModal,
  MediaUnavailableToast,
  type MediaUnavailableToastState,
  InteractiveMortgageCalculator,
  TourBookingModal,
  ContactAgentModal,
  FadeInSection,
  PropertyFluidLoader,
  PropertyBelowFoldSkeleton,
  PropertyOverviewHeader,
  PropertyDockedFooter,
  PropertyStickyTabBar,
  PropertyDetailTabKey,
  PropertyAIConciergeStrip,
  PropertyRarityCalloutCard,
  PropertyRoomTourRail,
  PropertyUnitsConfigTable,
  PropertyValuationHistoryCard,
  PropertyFactsAccordion,
  PropertyRecentlyViewedCompare,
  PropertyEmbeddedLocationCard,
  PropertyAdvisorTrustCard,
  PropertySimilarHomesRail,
  ReraVerificationModal,
  AmenitiesSheetModal,
  FullScreenVideoTourModal,
  Panorama360ViewerModal,
  VirtualTourEmbedModal,
} from '../../components/property';
import {
  DisplayCurrency,
  estimateMonthlyPayment,
  formatPerSqftInCurrency,
  formatPriceInCurrency,
} from '../../utils/currency';
import {
  getAppCurrencyPreference,
  getRecentlyViewedProperties,
  recordRecentlyViewedProperty,
  type RecentlyViewedProperty,
} from '../../utils/localPersistence';
import { openPropertyInstant, pushChatRouteSync } from '../../utils/navigation';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { useAppTheme } from '../../theme/ThemeProvider';

const FALLBACK_PROPERTY = {
  id: 'mum-luxury-1',
  title: 'Worli Sea Face Sky Residence',
  price: 42500000,
  prop_type: 'PENTHOUSE',
  list_type: 'SALE',
  bedrooms: 4,
  bathrooms: 4,
  area_sqft: 2850,
  address: 'Worli Sea Face, South Mumbai, Maharashtra',
  city: 'Mumbai',
  state: 'Maharashtra',
  description:
    'Crafted for modern coastal living in South Mumbai, this sky residence pairs unobstructed Arabian Sea vistas with Italian marble flooring, a private elevator foyer, and a sun-drenched wrap-around deck. Complete with smart-home climate automation, acoustic double glazing, and round-the-clock concierge service.',
  property_media: [
    { url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1200&q=85' },
  ],
};

interface PropertyDetailStatusBarProps {
  scrollY: SharedValue<number>;
  solidEnterY: number;
  solidExitY: number;
  isDark: boolean;
}

/**
 * Isolates scroll-driven StatusBar style updates from PropertyDetailContent so
 * crossing the hero threshold invokes StatusBar.setBarStyle immediately without
 * waiting on a full screen re-render, using a hysteresis band to prevent flicker.
 */
const PropertyDetailStatusBar = React.memo<PropertyDetailStatusBarProps>(
  function PropertyDetailStatusBar({ scrollY, solidEnterY, solidExitY, isDark }) {
    const [isSolid, setIsSolid] = useState(() => scrollY.value >= solidEnterY);
    const isSolidSV = useSharedValue(scrollY.value >= solidEnterY);

    const syncBarStyle = useCallback(
      (nextSolid: boolean) => {
        if (!isDark) {
          StatusBar.setBarStyle(nextSolid ? 'dark-content' : 'light-content', true);
        }
        setIsSolid(nextSolid);
      },
      [isDark]
    );

    useAnimatedReaction(
      () => {
        const y = scrollY.value;
        if (!isSolidSV.value && y >= solidEnterY) {
          return true;
        }
        if (isSolidSV.value && y <= solidExitY) {
          return false;
        }
        return isSolidSV.value;
      },
      (nextSolid, prevSolid) => {
        if (nextSolid !== prevSolid && (prevSolid !== null || nextSolid !== isSolidSV.value)) {
          isSolidSV.value = nextSolid;
          runOnJS(syncBarStyle)(nextSolid);
        }
      },
      [solidEnterY, solidExitY, syncBarStyle, isSolidSV]
    );

    const barStyle = isDark ? 'light-content' : isSolid ? 'dark-content' : 'light-content';
    return <StatusBar animated barStyle={barStyle} />;
  }
);

interface PropertyDetailContentProps {
  propertyId?: string;
  isRevealed: boolean;
  onContentReady: () => void;
  onBack: () => void;
}

const PropertyDetailContent = React.memo<PropertyDetailContentProps>(function PropertyDetailContent({
  propertyId,
  isRevealed,
  onContentReady,
  onBack,
}) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const effectiveUserId = getEffectiveProfileUserId(user?.id);
  const { idSet: savedPropertyIds } = useSavedProperties(effectiveUserId);
  const { colors, isDark, shadows } = useAppTheme();

  const initialProperty = useMemo(
    () => getPropertyPreview(propertyId) || findDemoPropertyById(propertyId) || null,
    [propertyId]
  );

  const [property, setProperty] = useState<any>(initialProperty);
  const [dataReady, setDataReady] = useState<boolean>(Boolean(initialProperty));
  const [belowFoldStage, setBelowFoldStage] = useState<0 | 1 | 2>(0);
  const targetSaveId = String(propertyId || property?.id || '');
  const isSaved = Boolean(targetSaveId && savedPropertyIds.has(targetSaveId));
  const [descExpanded, setDescExpanded] = useState(false);

  // PDP v2 Interactive State
  const [activeTab, setActiveTab] = useState<PropertyDetailTabKey>('overview');
  const [currency, setCurrency] = useState<DisplayCurrency>(() => getAppCurrencyPreference());
  const [recentViewed, setRecentViewed] = useState<RecentlyViewedProperty[]>(() =>
    getRecentlyViewedProperties()
  );
  const [chatLoading, setChatLoading] = useState(false);

  // On-demand Modals State
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryInitialIndex, setGalleryInitialIndex] = useState(0);
  const [videoModalVisible, setVideoModalVisible] = useState(false);
  const [panoramaModalVisible, setPanoramaModalVisible] = useState(false);
  const [virtualTourVisible, setVirtualTourVisible] = useState(false);
  const [reraModalVisible, setReraModalVisible] = useState(false);
  const [amenitiesModalVisible, setAmenitiesModalVisible] = useState(false);
  const [tourBookingVisible, setTourBookingVisible] = useState(false);
  const [contactModalVisible, setContactModalVisible] = useState(false);
  const [contactInitialMessage, setContactInitialMessage] = useState<string | undefined>(undefined);
  const [floorPlanModalVisible, setFloorPlanModalVisible] = useState(false);
  const [floorPlanInspectUrl, setFloorPlanInspectUrl] = useState<string | null>(null);
  const [unavailableToast, setUnavailableToast] = useState<MediaUnavailableToastState | null>(null);
  const toastCounterRef = useRef(0);
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [isAppActive, setIsAppActive] = useState(() => AppState.currentState === 'active');

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => setIsScreenFocused(false);
    }, [])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      setIsAppActive(nextState === 'active');
    });
    return () => sub.remove();
  }, []);

  const isHeroAutoPlayPaused =
    !isRevealed ||
    !isScreenFocused ||
    !isAppActive ||
    galleryVisible ||
    videoModalVisible ||
    panoramaModalVisible ||
    virtualTourVisible ||
    reraModalVisible ||
    amenitiesModalVisible ||
    tourBookingVisible ||
    contactModalVisible ||
    floorPlanModalVisible;

  // Scroll & Anchor Measurements
  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const [aiStripY, setAiStripY] = useState(0);
  const [tabBodyAnchorY, setTabBodyAnchorY] = useState(0);
  const [calcLocalY, setCalcLocalY] = useState(0);
  const [floorPlanLocalY, setFloorPlanLocalY] = useState(0);
  const pendingScrollTargetRef = useRef<'calculator' | 'floorPlan' | null>(null);
  const scrollY = useSharedValue(0);
  const tabBarAnchorY = useSharedValue(0);
  const tabBarAnchorYRef = useRef(0);

  const navTotalHeight = (insets.top > 0 ? insets.top : 12) + 54;
  const navTotalHeightSV = useSharedValue(navTotalHeight);
  const navFadeThreshold = Math.max(80, HERO_HEIGHT - navTotalHeight - 24);
  const statusSolidEnterY = navFadeThreshold - 18;
  const statusSolidExitY = navFadeThreshold - 32;

  useEffect(() => {
    navTotalHeightSV.value = navTotalHeight;
  }, [navTotalHeight, navTotalHeightSV]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  // Drive sticky tab bar pinning synchronously on the UI thread so it never lags or lingers at top
  const pinnedTabBarAnimatedStyle = useAnimatedStyle(() => {
    const anchorY = tabBarAnchorY.value;
    const navH = navTotalHeightSV.value;
    const isPinned = anchorY > navH && scrollY.value >= anchorY - navH;
    return {
      opacity: isPinned ? 1 : 0,
      transform: [{ translateY: isPinned ? 0 : -10000 }],
    };
  });

  const handleTabBarLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const nextY = e.nativeEvent.layout.y;
      if (nextY > 0 && Math.abs(tabBarAnchorYRef.current - nextY) > 0.5) {
        tabBarAnchorYRef.current = nextY;
        tabBarAnchorY.value = nextY;
      }
    },
    [tabBarAnchorY]
  );

  useEffect(() => {
    let active = true;
    async function loadData() {
      if (!propertyId) {
        if (active) setDataReady(true);
        return;
      }
      try {
        const propData = await getPropertyById(propertyId);
        if (!active) return;

        if (propData) {
          setProperty(propData);
        } else if (!initialProperty) {
          setProperty(FALLBACK_PROPERTY);
        }
      } catch (error) {
        console.error('Error fetching property data:', error);
        if (active && !initialProperty) {
          setProperty(FALLBACK_PROPERTY);
        }
      } finally {
        if (active) setDataReady(true);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [propertyId, initialProperty]);

  // Signal the Frame-1 fluid loader shell once above-the-fold data is ready
  useEffect(() => {
    if (!dataReady) return;
    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (!cancelled) {
        onContentReady();
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [dataReady, onContentReady]);

  // Progressive below-the-fold reveal
  useEffect(() => {
    if (!dataReady || !isRevealed) return;
    if (belowFoldStage === 0) {
      const timer = setTimeout(() => {
        startTransition(() => {
          setBelowFoldStage((prev) => (prev < 1 ? 1 : prev));
        });
      }, 65);
      return () => clearTimeout(timer);
    }
    if (belowFoldStage === 1) {
      const timer = setTimeout(() => {
        startTransition(() => {
          setBelowFoldStage((prev) => (prev < 2 ? 2 : prev));
        });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [dataReady, isRevealed, belowFoldStage]);

  // Track server view event cleanly after initial animation settles
  useEffect(() => {
    if (!propertyId) return;
    const timer = setTimeout(() => {
      trackPropertyView(propertyId, user?.id);
    }, 500);
    return () => clearTimeout(timer);
  }, [propertyId, user?.id]);

  const prop = property || FALLBACK_PROPERTY;
  const enriched = useMemo(() => getEnrichedPropertyDetails(prop), [prop]);
  const isRent = enriched.list_type === 'RENT';

  // Persist to Recently Viewed store once resolved
  useEffect(() => {
    if (!dataReady || !enriched?.id) return;
    const updated = recordRecentlyViewedProperty({
      id: enriched.id,
      title: enriched.title,
      price: enriched.price,
      list_type: enriched.list_type,
      prop_type: enriched.prop_type,
      bedrooms: enriched.bedrooms,
      bathrooms: enriched.bathrooms,
      area_sqft: enriched.area_sqft,
      address: enriched.address,
      city: enriched.city,
      imageUrl: enriched.categorizedMedia[0]?.url,
    });
    setRecentViewed(updated);
  }, [
    dataReady,
    enriched.id,
    enriched.title,
    enriched.price,
    enriched.list_type,
    enriched.prop_type,
    enriched.bedrooms,
    enriched.bathrooms,
    enriched.area_sqft,
    enriched.address,
    enriched.city,
    enriched.categorizedMedia,
  ]);

  const handleToggleSave = useCallback(async () => {
    const payload = property ?? (propertyId ? { ...enriched, id: propertyId } : null);
    if (!payload) return;
    await handleHeartTap(effectiveUserId, payload);
  }, [effectiveUserId, enriched, property, propertyId]);

  const handleLongPressSave = useCallback(() => {
    const payload = property ?? (propertyId ? { ...enriched, id: propertyId } : null);
    if (!payload) return;
    handleHeartLongPress(effectiveUserId, payload);
  }, [effectiveUserId, enriched, property, propertyId]);

  const priceFormatted = formatPriceInCurrency(enriched.price, currency, enriched.list_type, false);
  const compactPrice = formatPriceInCurrency(enriched.price, currency, enriched.list_type, true);
  const ratePerSqft = formatPerSqftInCurrency(
    enriched.price,
    enriched.area_sqft,
    currency,
    enriched.list_type
  );

  const estimatedMonthly = useMemo(
    () =>
      estimateMonthlyPayment(enriched.price, enriched.list_type, {
        downPaymentPercent: 20,
        annualInterestRate: 8.5,
        tenureYears: 20,
        hoaMonthly: enriched.hoaMonthly,
        annualTaxRate: enriched.annualTaxRate,
        annualInsurance: enriched.annualInsurance,
        bedrooms: enriched.bedrooms,
        parkingSpaces: enriched.parkingSpaces,
      }),
    [enriched]
  );

  const emiSubtext = isRent
    ? 'Zero Brokerage'
    : `Est. ${formatPriceInCurrency(estimatedMonthly, currency, 'RENT', true)}`;

  const handleSelectTab = useCallback(
    (nextTab: PropertyDetailTabKey) => {
      if (nextTab === activeTab) return;
      triggerSelectionHaptic();
      setActiveTab(nextTab);
      if (belowFoldStage < 1) {
        setBelowFoldStage(1);
      }
      const anchorY = tabBarAnchorYRef.current;
      const pinOffset = anchorY - navTotalHeight;
      if (anchorY > navTotalHeight && scrollY.value >= pinOffset) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, Math.ceil(pinOffset)),
          animated: true,
        });
      }
    },
    [activeTab, belowFoldStage, navTotalHeight, scrollY]
  );

  const handleScrollToAI = useCallback(() => {
    triggerSelectionHaptic();
    if (aiStripY > 0) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, aiStripY - (navTotalHeight + 12)),
        animated: true,
      });
    }
  }, [aiStripY, navTotalHeight]);

  const handleScrollToCalculator = useCallback(() => {
    triggerSelectionHaptic();
    if (activeTab !== 'overview') {
      setActiveTab('overview');
    }
    if (belowFoldStage < 1) {
      pendingScrollTargetRef.current = 'calculator';
      setBelowFoldStage(1);
      return;
    }
    if (activeTab === 'overview' && tabBodyAnchorY > 0 && calcLocalY > 0) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, tabBodyAnchorY + calcLocalY - (navTotalHeight + 52)),
        animated: true,
      });
    } else {
      pendingScrollTargetRef.current = 'calculator';
    }
  }, [activeTab, belowFoldStage, tabBodyAnchorY, calcLocalY, navTotalHeight]);

  const handleJumpToFloorPlan = useCallback(() => {
    triggerSelectionHaptic();
    if (activeTab !== 'property') {
      setActiveTab('property');
    }
    if (belowFoldStage < 1) {
      pendingScrollTargetRef.current = 'floorPlan';
      setBelowFoldStage(1);
      return;
    }
    if (activeTab === 'property' && tabBodyAnchorY > 0 && floorPlanLocalY > 0) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, tabBodyAnchorY + floorPlanLocalY - (navTotalHeight + 52)),
        animated: true,
      });
    } else {
      pendingScrollTargetRef.current = 'floorPlan';
    }
  }, [activeTab, belowFoldStage, tabBodyAnchorY, floorPlanLocalY, navTotalHeight]);

  // Execute deferred anchor scroll after tab switch or progressive mount finishes layout
  useEffect(() => {
    const target = pendingScrollTargetRef.current;
    if (!target || belowFoldStage < 1 || tabBodyAnchorY <= 0) return;

    if (target === 'calculator' && activeTab === 'overview' && calcLocalY > 0) {
      pendingScrollTargetRef.current = null;
      scrollRef.current?.scrollTo({
        y: Math.max(0, tabBodyAnchorY + calcLocalY - (navTotalHeight + 52)),
        animated: true,
      });
    } else if (target === 'floorPlan' && activeTab === 'property' && floorPlanLocalY > 0) {
      pendingScrollTargetRef.current = null;
      scrollRef.current?.scrollTo({
        y: Math.max(0, tabBodyAnchorY + floorPlanLocalY - (navTotalHeight + 52)),
        animated: true,
      });
    }
  }, [activeTab, belowFoldStage, tabBodyAnchorY, calcLocalY, floorPlanLocalY, navTotalHeight]);

  const buildMediaRequestDraft = useCallback(
    (kind: MediaPillKind) => {
      const advisorFirst = enriched.agent.name.split(' ')[0] || 'Advisor';
      switch (kind) {
        case 'video':
          return `Hi ${advisorFirst}, could you share a walkthrough video for ${enriched.title}?`;
        case '360':
          return `Hi ${advisorFirst}, could you share 360° room views for ${enriched.title}?`;
        case 'plan':
          return `Hi ${advisorFirst}, could you share the architectural floor plan for ${enriched.title}?`;
        case '3d':
          return `Hi ${advisorFirst}, could you share a 3D / VR virtual tour link for ${enriched.title}?`;
      }
    },
    [enriched.agent.name, enriched.title]
  );

  const handleUnavailableMediaPress = useCallback((kind: MediaPillKind) => {
    toastCounterRef.current += 1;
    setUnavailableToast({ id: toastCounterRef.current, kind });
  }, []);

  const handleDismissUnavailableToast = useCallback(() => {
    setUnavailableToast(null);
  }, []);

  const handleRequestUnavailableMedia = useCallback(
    (kind: MediaPillKind) => {
      setContactInitialMessage(buildMediaRequestDraft(kind));
      setContactModalVisible(true);
    },
    [buildMediaRequestDraft]
  );

  const handleOpenGallery = useCallback(
    (indexOrCategory: number | MediaCategory) => {
      if (typeof indexOrCategory === 'number') {
        setGalleryInitialIndex(Math.max(0, indexOrCategory));
      } else {
        const targetIdx = enriched.categorizedMedia.findIndex(
          (m) => indexOrCategory === 'All' || m.category === indexOrCategory
        );
        setGalleryInitialIndex(Math.max(0, targetIdx));
      }
      setGalleryVisible(true);
    },
    [enriched.categorizedMedia]
  );

  const handleCallAgent = useCallback(() => {
    triggerSelectionHaptic();
    const cleaned = enriched.agent.phone.replace(/[^\d+]/g, '');
    Linking.openURL(`tel:${cleaned}`).catch(() =>
      Alert.alert('Call Advisor', `Direct line: ${enriched.agent.phone}`)
    );
  }, [enriched.agent.phone]);

  const handleWhatsAppAgent = useCallback(() => {
    triggerSelectionHaptic();
    const digitsOnly = enriched.agent.phone.replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hi ${enriched.agent.name}, I am interested in ${enriched.title} (${compactPrice}) at ${enriched.address}.`
    );
    Linking.openURL(`whatsapp://send?phone=${digitsOnly}&text=${text}`).catch(() =>
      Alert.alert('WhatsApp Unavailable', 'WhatsApp is not installed on this device.')
    );
  }, [enriched.agent.phone, enriched.agent.name, enriched.title, enriched.address, compactPrice]);

  const handleMessageInApp = useCallback(async () => {
    triggerSelectionHaptic();
    const ownerId = (prop as any)?.owner_id;
    const targetPropertyId = propertyId || enriched.id;

    if (user?.id && ownerId && !chatLoading) {
      setChatLoading(true);
      try {
        const res = await getOrCreateConversation(targetPropertyId, user.id, ownerId);
        if (res.success && res.data?.id) {
          pushChatRouteSync(navigation, router, res.data.id);
          return;
        }
      } catch (err) {
        console.warn('Unable to open direct thread, falling back to enquiry modal:', err);
      } finally {
        setChatLoading(false);
      }
    }

    setContactInitialMessage(undefined);
    setContactModalVisible(true);
  }, [prop, propertyId, enriched.id, user?.id, chatLoading, navigation, router]);

  if (!dataReady) {
    return null;
  }

  const footerBottomPad = Math.max(insets.bottom, 12) + 6;
  const scrollBottomPad = 92 + footerBottomPad;
  const heroPhotoUrl = enriched.categorizedMedia[0]?.url;
  const activeFloorPlanImage = floorPlanInspectUrl || enriched.floorPlan.url;

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {isRevealed && (
        <PropertyDetailStatusBar
          scrollY={scrollY}
          solidEnterY={statusSolidEnterY}
          solidExitY={statusSolidExitY}
          isDark={isDark}
        />
      )}

      {/* Pinned Top Sticky NavBar */}
      <PropertyStickyNavBar
        scrollY={scrollY}
        title={enriched.title}
        price={enriched.price}
        formattedPrice={priceFormatted}
        compactPrice={compactPrice}
        propertyId={propertyId}
        isSaved={isSaved}
        onToggleSave={handleToggleSave}
        onLongPressSave={handleLongPressSave}
        onBack={onBack}
        onPressAI={handleScrollToAI}
        heroHeight={HERO_HEIGHT}
        pinToTop={false}
      />

      {/* Pinned Floating 3-Tab Sub-Nav (always mounted, toggled on UI thread) */}
      <Animated.View
        style={[
          shadows.card,
          styles.pinnedTabBarWrap,
          {
            top: navTotalHeight,
            backgroundColor: colors.surface,
          },
          pinnedTabBarAnimatedStyle,
        ]}
      >
        <PropertyStickyTabBar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          isRent={isRent}
        />
      </Animated.View>

      <Animated.ScrollView
        ref={scrollRef}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: colors.canvas, paddingBottom: scrollBottomPad },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Edge-to-Edge Flat Hero Photo Carousel with Dynamic Media Switchers */}
        <PropertyHeroParallaxCarousel
          media={enriched.categorizedMedia}
          title={enriched.title}
          price={enriched.price}
          formattedPrice={priceFormatted}
          compactPrice={compactPrice}
          propertyId={propertyId}
          isSaved={isSaved}
          onToggleSave={handleToggleSave}
          onLongPressSave={handleLongPressSave}
          onOpenGallery={(idx) => handleOpenGallery(idx)}
          onBack={onBack}
          onPressAI={handleScrollToAI}
          videoCount={enriched.videoTours.length}
          panoramaCount={enriched.panoramas360.length}
          hasFloorPlan={enriched.hasFloorPlan}
          has3DTour={enriched.hasReal3DTour}
          onOpenVideo={() => setVideoModalVisible(true)}
          onOpen360={() => setPanoramaModalVisible(true)}
          onOpenFloorPlan={handleJumpToFloorPlan}
          onOpen3DTour={() => {
            if (enriched.hasReal3DTour && enriched.virtualTour?.tourUrl) {
              setVirtualTourVisible(true);
            }
          }}
          onUnavailablePress={handleUnavailableMediaPress}
          scrollY={scrollY}
          showStickyNav={false}
          autoPlayPaused={isHeroAutoPlayPaused}
        />

        {/* 2. Rounded Overlap Overview Header + NRI Currency Switcher + Monochrome Specs */}
        <PropertyOverviewHeader
          isRent={isRent}
          propType={enriched.prop_type}
          isVerified={enriched.isVerified}
          price={enriched.price}
          priceFormatted={priceFormatted}
          estimatedMonthly={estimatedMonthly}
          ratePerSqft={ratePerSqft}
          title={enriched.title}
          address={enriched.address}
          bedrooms={enriched.bedrooms}
          bathrooms={enriched.bathrooms}
          areaSqft={enriched.area_sqft}
          carpetAreaSqft={enriched.carpetAreaSqft}
          parkingSpaces={enriched.parkingSpaces}
          yearBuilt={enriched.yearBuilt}
          floorNumber={enriched.floorNumber}
          totalFloors={enriched.totalFloors}
          possessionStatus={enriched.possessionStatus}
          facing={enriched.facing}
          furnishing={enriched.furnishing}
          reraId={enriched.reraId}
          listedDaysAgo={enriched.listedDaysAgo}
          viewsCount={enriched.viewsCount}
          savesCount={enriched.savesCount}
          deltaPercent={enriched.valuation.deltaPercent}
          currency={currency}
          onChangeCurrency={setCurrency}
          onPressEstimatedMonthly={handleScrollToCalculator}
          onPressRera={() => setReraModalVisible(true)}
          onPressCall={handleCallAgent}
          animateDetailsOnReveal={isRevealed}
          headlineAlreadyRevealed={Boolean(initialProperty)}
        />

        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]} />

        {/* 3. AI Concierge Interactive Strip */}
        <View
          style={{ backgroundColor: colors.surface }}
          onLayout={(e) => setAiStripY(e.nativeEvent.layout.y)}
        >
          <PropertyAIConciergeStrip
            property={enriched}
            currency={currency}
            onAskAdvisor={(prefillPrompt) => {
              setContactInitialMessage(prefillPrompt);
              setContactModalVisible(true);
            }}
          />
        </View>

        {/* 4. Inline Sticky 3-Tab Sub-Navigation Bar */}
        <View
          style={{ backgroundColor: colors.surface }}
          onLayout={handleTabBarLayout}
        >
          <PropertyStickyTabBar
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            isRent={isRent}
          />
        </View>

        {/* 5. Below-the-Fold Tab Content + Shared Bottom Conversion Stack */}
        {belowFoldStage === 0 ? (
          <PropertyBelowFoldSkeleton />
        ) : (
          <View
            style={{ backgroundColor: colors.surface }}
            onLayout={(e) => setTabBodyAnchorY(e.nativeEvent.layout.y)}
          >
            <FadeInSection translateYOffset={0} duration={160}>
              {activeTab === 'overview' && (
                <View>
                  <PropertyRarityCalloutCard
                    rarityHighlight={enriched.rarityHighlight}
                    whatsSpecialTags={enriched.whatsSpecialTags}
                    description={enriched.description}
                    expanded={descExpanded}
                    onToggleExpanded={() => setDescExpanded((prev) => !prev)}
                  />

                  <View
                    style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]}
                  />

                  <PropertyUnitsConfigTable
                    units={enriched.availableUnits}
                    isRent={isRent}
                    currency={currency}
                    floorPlanUrl={enriched.floorPlan.url}
                    onInspectFloorPlan={(url) => {
                      setFloorPlanInspectUrl(url);
                      setFloorPlanModalVisible(true);
                    }}
                    onMissingFloorPlan={() => handleUnavailableMediaPress('plan')}
                    onEnquireUnit={(unitLabel) => {
                      const advisorFirst = enriched.agent.name.split(' ')[0] || 'Advisor';
                      setContactInitialMessage(
                        `Hi ${advisorFirst}, please share availability and pricing details for ${unitLabel} at ${enriched.title}.`
                      );
                      setContactModalVisible(true);
                    }}
                  />

                  <View
                    style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]}
                  />

                  <PropertyValuationHistoryCard
                    valuation={enriched.valuation}
                    isRent={isRent}
                    currency={currency}
                    areaSqft={enriched.area_sqft}
                  />

                  <View
                    style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]}
                  />

                  <View
                    style={[styles.sectionBlock, { backgroundColor: colors.surface }]}
                    onLayout={(e) => setCalcLocalY(e.nativeEvent.layout.y)}
                  >
                    <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
                      Monthly Payment &amp; Expenses
                    </Text>
                    <InteractiveMortgageCalculator
                      property={enriched}
                      currency={currency}
                      defaultExpanded={false}
                    />
                  </View>
                </View>
              )}

              {activeTab === 'property' && (
                <View>
                  <PropertyRoomTourRail
                    media={enriched.categorizedMedia}
                    rooms={enriched.floorPlan.rooms}
                    onPressRoom={(category) => handleOpenGallery(category)}
                    onViewAllPhotos={() => handleOpenGallery(0)}
                  />

                  <View
                    style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]}
                  />

                  {/* Architectural Floor Plan CAD & Immersive 3-Tier Media Tours */}
                  <View
                    style={[styles.sectionBlock, { backgroundColor: colors.surface }]}
                    onLayout={(e) => setFloorPlanLocalY(e.nativeEvent.layout.y)}
                  >
                    <View style={styles.sectionHeaderSplit}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
                          Architectural Floor Plan
                        </Text>
                        <Text style={[styles.sectionSub, { color: colors.inkSecondary }]}>
                          {enriched.floorPlan.dimensions}
                        </Text>
                      </View>
                      {enriched.hasFloorPlan && Boolean(enriched.floorPlan.url) && (
                        <TouchableOpacity
                          style={[
                            styles.inspectChip,
                            {
                              backgroundColor: colors.surfaceSubtle,
                              borderColor: colors.borderHairline,
                            },
                          ]}
                          onPress={() => {
                            triggerSelectionHaptic();
                            setFloorPlanInspectUrl(enriched.floorPlan.url);
                            setFloorPlanModalVisible(true);
                          }}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="expand-outline" size={14} color={colors.inkPrimary} />
                          <Text style={[styles.inspectChipText, { color: colors.inkPrimary }]}>
                            Inspect CAD
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {enriched.hasFloorPlan && Boolean(enriched.floorPlan.url) ? (
                      <TouchableOpacity
                        activeOpacity={0.92}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setFloorPlanInspectUrl(enriched.floorPlan.url);
                          setFloorPlanModalVisible(true);
                        }}
                        style={[
                          styles.blueprintCard,
                          {
                            backgroundColor: colors.executiveBg,
                            borderColor: colors.borderHairline,
                          },
                        ]}
                      >
                        <Image
                          source={{ uri: enriched.floorPlan.url }}
                          style={styles.blueprintThumb}
                          resizeMode="cover"
                        />
                        <View
                          style={[
                            styles.blueprintBadge,
                            { backgroundColor: colors.glassDark, borderColor: colors.glassDarkBorder },
                          ]}
                        >
                          <Ionicons
                            name="checkmark-circle"
                            size={13}
                            color={colors.executiveAccent}
                          />
                          <Text style={[styles.blueprintBadgeText, { color: colors.executiveText }]}>
                            Verified Floor Plan · Tap to zoom
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ) : (
                      <View
                        style={[
                          styles.missingFloorPlanCard,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.borderHairline,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.missingFloorPlanIconWrap,
                            { backgroundColor: colors.brandSoft, borderColor: colors.brandBorder },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="floor-plan"
                            size={22}
                            color={colors.brandPrimary}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.missingFloorPlanTitle, { color: colors.inkPrimary }]}>
                            Floor plan not uploaded yet
                          </Text>
                          <Text style={[styles.missingFloorPlanSub, { color: colors.inkSecondary }]}>
                            Request the architectural layout directly from the advisor.
                          </Text>
                        </View>
                        <TouchableOpacity
                          activeOpacity={0.82}
                          onPress={() => {
                            triggerSelectionHaptic();
                            handleRequestUnavailableMedia('plan');
                          }}
                          style={[
                            styles.missingFloorPlanBtn,
                            { backgroundColor: colors.brandPrimary },
                          ]}
                        >
                          <Text style={[styles.missingFloorPlanBtnText, { color: colors.brandForeground }]}>
                            Request
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Compact 2-column room dimension grid */}
                    <View style={styles.roomsGrid}>
                      {enriched.floorPlan.rooms.map((room, idx) => (
                        <View
                          key={`cad-room-${idx}`}
                          style={[
                            styles.roomTile,
                            {
                              backgroundColor: colors.surfaceSubtle,
                              borderColor: colors.borderHairline,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.roomTileName, { color: colors.inkPrimary }]}
                            numberOfLines={1}
                          >
                            {room.name}
                          </Text>
                          <Text style={[styles.roomTileSize, { color: colors.inkSecondary }]}>
                            {room.size} · {room.sqft} sq.ft.
                          </Text>
                        </View>
                      ))}
                    </View>

                    {/* 3-Tier Immersive Tours Row (only renders available media) */}
                    {(enriched.videoTours.length > 0 ||
                      enriched.panoramas360.length > 0 ||
                      (enriched.hasReal3DTour && Boolean(enriched.virtualTour?.tourUrl))) && (
                      <View style={styles.mediaLaunchRow}>
                        {enriched.videoTours.length > 0 && (
                          <TouchableOpacity
                            style={[
                              styles.mediaLaunchChip,
                              {
                                backgroundColor: colors.brandSoft,
                                borderColor: colors.brandBorder,
                              },
                            ]}
                            onPress={() => {
                              triggerSelectionHaptic();
                              setVideoModalVisible(true);
                            }}
                            activeOpacity={0.82}
                          >
                            <Ionicons name="videocam" size={15} color={colors.brandPrimary} />
                            <Text
                              style={[styles.mediaLaunchText, { color: colors.brandPrimary }]}
                            >
                              Video Walkthrough ({enriched.videoTours.length})
                            </Text>
                          </TouchableOpacity>
                        )}

                        {enriched.panoramas360.length > 0 && (
                          <TouchableOpacity
                            style={[
                              styles.mediaLaunchChip,
                              {
                                backgroundColor: colors.surfaceSubtle,
                                borderColor: colors.borderHairline,
                              },
                            ]}
                            onPress={() => {
                              triggerSelectionHaptic();
                              setPanoramaModalVisible(true);
                            }}
                            activeOpacity={0.82}
                          >
                            <MaterialCommunityIcons
                              name="rotate-360"
                              size={16}
                              color={colors.inkPrimary}
                            />
                            <Text style={[styles.mediaLaunchText, { color: colors.inkPrimary }]}>
                              360° Rooms ({enriched.panoramas360.length})
                            </Text>
                          </TouchableOpacity>
                        )}

                        {enriched.hasReal3DTour && Boolean(enriched.virtualTour?.tourUrl) && (
                          <TouchableOpacity
                            style={[
                              styles.mediaLaunchChip,
                              {
                                backgroundColor: colors.surfaceSubtle,
                                borderColor: colors.borderHairline,
                              },
                            ]}
                            onPress={() => {
                              triggerSelectionHaptic();
                              setVirtualTourVisible(true);
                            }}
                            activeOpacity={0.82}
                          >
                            <Ionicons name="cube-outline" size={15} color={colors.inkPrimary} />
                            <Text style={[styles.mediaLaunchText, { color: colors.inkPrimary }]}>
                              3D / VR Tour
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>

                  <View
                    style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]}
                  />

                  {/* Calm Monochrome Top Amenities + Sheet Trigger */}
                  <View style={[styles.sectionBlock, { backgroundColor: colors.surface }]}>
                    <View style={styles.sectionHeaderSplit}>
                      <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
                        Society &amp; Home Amenities
                      </Text>
                      <Text style={[styles.sectionSub, { color: colors.inkSecondary }]}>
                        {enriched.amenities.length} included
                      </Text>
                    </View>

                    <View style={styles.amenitiesGrid}>
                      {enriched.amenities.slice(0, 6).map((item, idx) => (
                        <View
                          key={`amenity-${idx}`}
                          style={[
                            styles.amenityChip,
                            {
                              backgroundColor: colors.surfaceSubtle,
                              borderColor: colors.borderHairline,
                            },
                          ]}
                        >
                          <Ionicons
                            name={item.icon as any}
                            size={15}
                            color={colors.inkPrimary}
                            style={{ marginRight: 6 }}
                          />
                          <Text style={[styles.amenityChipText, { color: colors.inkPrimary }]}>
                            {item.label}
                          </Text>
                        </View>
                      ))}
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.showAllAmenitiesButton,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.borderHairline,
                        },
                      ]}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setAmenitiesModalVisible(true);
                      }}
                      activeOpacity={0.82}
                    >
                      <Text
                        style={[styles.showAllAmenitiesText, { color: colors.inkPrimary }]}
                      >
                        Show all amenities
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View
                    style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]}
                  />

                  <PropertyFactsAccordion
                    sections={enriched.factsSections}
                    livingEssentials={enriched.livingEssentials}
                  />

                  <View
                    style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]}
                  />

                  <PropertyRecentlyViewedCompare
                    currentProperty={enriched}
                    recentItems={recentViewed}
                    currency={currency}
                    onPressProperty={(p) => openPropertyInstant(navigation, router, p)}
                  />
                </View>
              )}

              {activeTab === 'location' && (
                <PropertyEmbeddedLocationCard
                  property={enriched}
                  onOpenFullMap={() => router.push('/(tabs)')}
                  onOpenReraModal={() => setReraModalVisible(true)}
                />
              )}

              {/* Shared Bottom Conversion Stack */}
              <View style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]} />

              <PropertyAdvisorTrustCard
                agent={enriched.agent}
                onMessageInApp={handleMessageInApp}
                onCall={handleCallAgent}
                onWhatsApp={handleWhatsAppAgent}
                loadingChat={chatLoading}
              />

              <View style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]} />

              <PropertySimilarHomesRail
                currentId={enriched.id}
                city={enriched.city}
                listType={isRent ? 'RENT' : 'SALE'}
                currency={currency}
                onPressProperty={(p) => openPropertyInstant(navigation, router, p)}
              />
            </FadeInSection>
          </View>
        )}
      </Animated.ScrollView>

      {/* Floating iOS-Smooth Unavailable Media Toast */}
      <MediaUnavailableToast
        toast={unavailableToast}
        bottomOffset={footerBottomPad + 70}
        onDismiss={handleDismissUnavailableToast}
        onRequestMedia={handleRequestUnavailableMedia}
      />

      {/* Clean Docked Footer */}
      <PropertyDockedFooter
        footerBottomPad={footerBottomPad}
        priceCompact={compactPrice}
        emiSubtext={emiSubtext}
        isRent={isRent}
        onPressContact={() => {
          triggerSelectionHaptic();
          setContactInitialMessage(undefined);
          setContactModalVisible(true);
        }}
        onPressTour={() => {
          triggerSelectionHaptic();
          setTourBookingVisible(true);
        }}
      />

      {/* Fullscreen OLED Photo Lightbox (on demand) */}
      {galleryVisible && (
        <FullScreenPhotoGalleryModal
          visible={galleryVisible}
          onClose={() => setGalleryVisible(false)}
          media={enriched.categorizedMedia}
          initialIndex={galleryInitialIndex}
        />
      )}

      {/* Fullscreen Video Walkthrough Modal (on demand) */}
      {videoModalVisible && (
        <FullScreenVideoTourModal
          visible={videoModalVisible}
          onClose={() => setVideoModalVisible(false)}
          videos={enriched.videoTours}
          propertyTitle={enriched.title}
          onScheduleTour={() => {
            setVideoModalVisible(false);
            setTourBookingVisible(true);
          }}
        />
      )}

      {/* Self-Hosted 360 Panorama Viewer Modal (on demand) */}
      {panoramaModalVisible && (
        <Panorama360ViewerModal
          visible={panoramaModalVisible}
          onClose={() => setPanoramaModalVisible(false)}
          panoramas={enriched.panoramas360}
          propertyTitle={enriched.title}
        />
      )}

      {/* Optional 3D / VR Virtual Tour Modal (guarded by real verified tour URL) */}
      {virtualTourVisible &&
        enriched.hasReal3DTour &&
        Boolean(enriched.virtualTour?.tourUrl) && (
          <VirtualTourEmbedModal
            visible={virtualTourVisible}
            onClose={() => setVirtualTourVisible(false)}
            tourUrl={enriched.virtualTour!.tourUrl}
            title={enriched.virtualTour?.title || '3D Virtual Walkthrough'}
          />
        )}

      {/* RERA Verification Modal (on demand) */}
      {reraModalVisible && (
        <ReraVerificationModal
          visible={reraModalVisible}
          onClose={() => setReraModalVisible(false)}
          property={enriched}
        />
      )}

      {/* Full Categorized Amenities Sheet Modal (on demand) */}
      {amenitiesModalVisible && (
        <AmenitiesSheetModal
          visible={amenitiesModalVisible}
          onClose={() => setAmenitiesModalVisible(false)}
          groups={enriched.categorizedAmenities}
        />
      )}

      {/* Tour Booking Bottom Sheet (on demand) */}
      {tourBookingVisible && (
        <TourBookingModal
          visible={tourBookingVisible}
          onClose={() => setTourBookingVisible(false)}
          propertyId={propertyId || enriched.id}
          propertyTitle={enriched.title}
          agentName={enriched.agent.name}
          agentAvatarUrl={enriched.agent.avatarUrl}
          agentAgency={enriched.agent.agency}
          ownerId={(prop as any)?.owner_id}
          onChatWithAgent={() => {
            setTourBookingVisible(false);
            router.push('/(tabs)/messages');
          }}
        />
      )}

      {/* Contact Advisor / Check Availability Bottom Sheet (on demand) */}
      {contactModalVisible && (
        <ContactAgentModal
          visible={contactModalVisible}
          onClose={() => {
            setContactModalVisible(false);
            setContactInitialMessage(undefined);
          }}
          mode={isRent ? 'availability' : 'contact'}
          listType={enriched.list_type}
          propertyId={propertyId || enriched.id}
          propertyTitle={enriched.title}
          propertyPriceFormatted={priceFormatted}
          propertyImageUrl={heroPhotoUrl}
          agentName={enriched.agent.name}
          agentAvatarUrl={enriched.agent.avatarUrl}
          agentAgency={enriched.agent.agency}
          ownerId={(prop as any)?.owner_id}
          initialMessage={contactInitialMessage}
          onChatWithAgent={() => {
            setContactModalVisible(false);
            router.push('/(tabs)/messages');
          }}
        />
      )}

      {/* Lightweight Fullscreen CAD Floor Plan Inspection Modal */}
      {floorPlanModalVisible && Boolean(activeFloorPlanImage) && (
        <Modal
          visible={floorPlanModalVisible}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setFloorPlanModalVisible(false)}
        >
          <View style={styles.cadModalBackdrop}>
            <TouchableOpacity
              style={[styles.cadModalCloseBtn, { top: Math.max(insets.top, 20) + 10 }]}
              onPress={() => setFloorPlanModalVisible(false)}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={23} color="#FFFFFF" />
            </TouchableOpacity>
            <Image
              source={{ uri: activeFloorPlanImage }}
              style={styles.cadModalImage}
              resizeMode="contain"
            />
          </View>
        </Modal>
      )}
    </View>
  );
});

/**
 * Featherweight Frame-1 Fluid Loader Shell:
 * - Opaque Warm Limestone / Espresso canvas with instant stack presentation prevents
 *   Android Mapbox WebView re-compositing jitter and keeps hardware Back navigation instantaneous.
 * - Brief fluid loader cross-dissolves cleanly (360ms hold -> 160ms fade) into PDP v2.
 */
export default function PropertyDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const propertyId = Array.isArray(id) ? id[0] : id;
  const { colors, isDark } = useAppTheme();

  const previewProperty = useMemo(
    () => getPropertyPreview(propertyId) || findDemoPropertyById(propertyId) || null,
    [propertyId]
  );
  const hasPreviewPhoto = Boolean(
    previewProperty?.property_media?.[0]?.url ||
      previewProperty?.imageUrl ||
      previewProperty?.thumbnailUrl
  );

  const [shouldMountContent, setShouldMountContent] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const skeletonOpacity = useSharedValue(1);
  const hasSignaledReadyRef = useRef(false);
  const hasNavigatedBackRef = useRef(false);
  const isMountedRef = useRef(true);
  const fadeRafRef = useRef<number | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (fadeRafRef.current !== null) {
        cancelAnimationFrame(fadeRafRef.current);
        fadeRafRef.current = null;
      }
      cancelAnimation(skeletonOpacity);
    };
  }, [skeletonOpacity]);

  useEffect(() => {
    hasSignaledReadyRef.current = false;
    hasNavigatedBackRef.current = false;
    setShouldMountContent(false);
    setShowSkeleton(true);
    setIsFadingOut(false);
    if (fadeRafRef.current !== null) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
    cancelAnimation(skeletonOpacity);
    skeletonOpacity.value = 1;

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      if (cancelled || !isMountedRef.current) return;
      timerId = setTimeout(() => {
        if (cancelled || !isMountedRef.current) return;
        startTransition(() => {
          setShouldMountContent(true);
        });
      }, 360);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
  }, [propertyId, skeletonOpacity]);

  const handleSkeletonDismissed = useCallback(() => {
    if (isMountedRef.current) {
      setShowSkeleton(false);
    }
  }, []);

  const handleContentReady = useCallback(() => {
    if (hasSignaledReadyRef.current || !isMountedRef.current) return;
    hasSignaledReadyRef.current = true;
    setIsFadingOut(true);

    fadeRafRef.current = requestAnimationFrame(() => {
      fadeRafRef.current = null;
      if (!isMountedRef.current) return;
      skeletonOpacity.value = withTiming(
        0,
        { duration: 160, easing: Easing.out(Easing.cubic) },
        (finished) => {
          'worklet';
          if (finished) {
            runOnJS(handleSkeletonDismissed)();
          }
        }
      );
    });
  }, [skeletonOpacity, handleSkeletonDismissed]);

  const handleBack = useCallback(() => {
    if (hasNavigatedBackRef.current) return;
    hasNavigatedBackRef.current = true;
    triggerSelectionHaptic();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }, [router]);

  const skeletonOverlayStyle = useAnimatedStyle(() => ({
    opacity: skeletonOpacity.value,
  }));

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {!isFadingOut && showSkeleton && (
        <StatusBar
          animated
          barStyle={hasPreviewPhoto ? 'light-content' : isDark ? 'light-content' : 'dark-content'}
        />
      )}

      {shouldMountContent && (
        <View style={styles.contentLayer}>
          <PropertyDetailContent
            key={propertyId ?? 'default'}
            propertyId={propertyId}
            isRevealed={!showSkeleton || isFadingOut}
            onContentReady={handleContentReady}
            onBack={handleBack}
          />
        </View>
      )}

      {showSkeleton && (
        <Animated.View
          pointerEvents={isFadingOut ? 'none' : 'auto'}
          style={[StyleSheet.absoluteFill, styles.skeletonOverlay, skeletonOverlayStyle]}
        >
          <PropertyFluidLoader
            property={previewProperty}
            onBack={handleBack}
            isFadingOut={isFadingOut}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  contentLayer: {
    flex: 1,
  },
  skeletonOverlay: {
    zIndex: 100,
    elevation: 30,
  },
  pinnedTabBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 15,
    elevation: 6,
  },
  scrollContent: {},
  hairlineDivider: {
    height: StyleSheet.hairlineWidth,
  },
  sectionBlock: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  sectionHeaderSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  inspectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  inspectChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  blueprintCard: {
    width: '100%',
    height: 196,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  blueprintThumb: {
    width: '100%',
    height: '100%',
  },
  blueprintBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  blueprintBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  missingFloorPlanCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  missingFloorPlanIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  missingFloorPlanTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  missingFloorPlanSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  missingFloorPlanBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    flexShrink: 0,
  },
  missingFloorPlanBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  roomsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  roomTile: {
    width: '48.6%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  roomTileName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  roomTileSize: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  mediaLaunchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  mediaLaunchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  mediaLaunchText: {
    fontSize: 12,
    fontWeight: '700',
  },
  amenitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  amenityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 18,
  },
  amenityChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  showAllAmenitiesButton: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  showAllAmenitiesText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  cadModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 10, 10, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cadModalCloseBtn: {
    position: 'absolute',
    right: 18,
    zIndex: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cadModalImage: {
    width: '100%',
    height: '80%',
  },
});
