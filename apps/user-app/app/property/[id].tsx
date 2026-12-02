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
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  cancelAnimation,
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedReaction,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import {
  getPropertyById,
  checkIfSaved,
  toggleSavedProperty,
  useAuth,
  trackPropertyView,
} from '@repo/api';
import { findDemoPropertyById } from '../../data/mockProperties';
import { getPropertyPreview } from '../../services/propertyPreviewCache';
import { getEnrichedPropertyDetails, MediaCategory } from '../../types/propertyDetails';
import {
  HERO_HEIGHT,
  PropertyHeroParallaxCarousel,
  PropertyStickyNavBar,
  FullScreenPhotoGalleryModal,
  InteractiveMortgageCalculator,
  TabbedMediaViewer,
  NeighborhoodScoresSection,
  TourBookingModal,
  ContactAgentModal,
  FadeInSection,
  PropertyFluidLoader,
  PropertyBelowFoldSkeleton,
  PropertySecondaryBelowFoldSkeleton,
  PropertyOverviewHeader,
  PropertyDockedFooter,
} from '../../components/property';
import {
  formatINRFull,
  formatINRCompact,
  formatINRPerSqft,
  estimateMonthlyPayment,
} from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';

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
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const initialProperty = useMemo(
    () => getPropertyPreview(propertyId) || findDemoPropertyById(propertyId) || null,
    [propertyId]
  );

  const [property, setProperty] = useState<any>(initialProperty);
  const [dataReady, setDataReady] = useState<boolean>(Boolean(initialProperty));
  const [belowFoldStage, setBelowFoldStage] = useState<0 | 1 | 2>(0);
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [isStickySolid, setIsStickySolid] = useState(false);

  // Modals state
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryInitialIndex, setGalleryInitialIndex] = useState(0);
  const [tourBookingVisible, setTourBookingVisible] = useState(false);
  const [contactModalVisible, setContactModalVisible] = useState(false);

  // Scroll & anchor measurements
  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const [calculatorY, setCalculatorY] = useState(0);
  const pendingScrollToCalcRef = useRef(false);
  const scrollY = useSharedValue(0);

  const navTotalHeight = (insets.top > 0 ? insets.top : 12) + 54;
  const stickyThreshold = Math.max(80, HERO_HEIGHT - navTotalHeight);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  useAnimatedReaction(
    () => scrollY.value > stickyThreshold - 12,
    (solid, prevSolid) => {
      if (solid !== prevSolid && prevSolid !== null) {
        runOnJS(setIsStickySolid)(solid);
      }
    },
    [stickyThreshold]
  );

  useEffect(() => {
    let active = true;
    async function loadData() {
      if (!propertyId) {
        if (active) setDataReady(true);
        return;
      }
      try {
        const [propData, savedStatus] = await Promise.all([
          getPropertyById(propertyId),
          user ? checkIfSaved(user.id, propertyId) : Promise.resolve(false),
        ]);
        if (!active) return;

        if (propData) {
          setProperty(propData);
        } else if (!initialProperty) {
          setProperty(FALLBACK_PROPERTY);
        }

        if (user) {
          setIsSaved(savedStatus);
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
  }, [propertyId, user, initialProperty]);

  // Signal the Frame-1 skeleton shell once above-the-fold data has mounted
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

  // Chunked progressive mounting of below-the-fold sections after reveal
  useEffect(() => {
    if (!dataReady || !isRevealed) return;
    if (belowFoldStage === 0) {
      const timer = setTimeout(() => {
        startTransition(() => {
          setBelowFoldStage((prev) => (prev < 1 ? 1 : prev));
        });
      }, 70);
      return () => {
        clearTimeout(timer);
      };
    }
    if (belowFoldStage === 1) {
      const timer = setTimeout(() => {
        startTransition(() => {
          setBelowFoldStage((prev) => (prev < 2 ? 2 : prev));
        });
      }, 105);
      return () => {
        clearTimeout(timer);
      };
    }
  }, [dataReady, isRevealed, belowFoldStage]);

  useEffect(() => {
    if (!propertyId) return;
    const timer = setTimeout(() => {
      trackPropertyView(propertyId, user?.id);
    }, 500);
    return () => {
      clearTimeout(timer);
    };
  }, [propertyId, user?.id]);

  const handleToggleSave = useCallback(async () => {
    if (!user) {
      setIsSaved((prev) => !prev);
      return;
    }
    if (saving || !propertyId) return;

    setSaving(true);
    try {
      const result = await toggleSavedProperty(user.id, propertyId);
      if (result.success) {
        setIsSaved(result.isSaved);
      } else {
        setIsSaved((prev) => !prev);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  }, [user, saving, propertyId]);

  const prop = property || FALLBACK_PROPERTY;
  const enriched = useMemo(() => getEnrichedPropertyDetails(prop), [prop]);
  const isRent = enriched.list_type === 'RENT';

  const priceFormatted = formatINRFull(enriched.price, enriched.list_type);
  const compactPrice = formatINRCompact(enriched.price, enriched.list_type);
  const ratePerSqft = formatINRPerSqft(
    enriched.price,
    enriched.area_sqft,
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

  const handleScrollToCalculator = useCallback(() => {
    triggerSelectionHaptic();
    if (belowFoldStage < 2) {
      pendingScrollToCalcRef.current = true;
      setBelowFoldStage(2);
      return;
    }
    if (calculatorY > 0) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, calculatorY - (navTotalHeight + 12)),
        animated: true,
      });
    }
  }, [belowFoldStage, calculatorY, navTotalHeight]);

  useEffect(() => {
    if (pendingScrollToCalcRef.current && belowFoldStage >= 2 && calculatorY > 0) {
      pendingScrollToCalcRef.current = false;
      scrollRef.current?.scrollTo({
        y: Math.max(0, calculatorY - (navTotalHeight + 12)),
        animated: true,
      });
    }
  }, [belowFoldStage, calculatorY, navTotalHeight]);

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

  if (!dataReady) {
    return null;
  }

  const footerBottomPad = Math.max(insets.bottom, 12) + 6;
  const scrollBottomPad = 86 + footerBottomPad;
  const heroPhotoUrl = enriched.categorizedMedia[0]?.url;

  return (
    <View style={styles.container}>
      {isRevealed && <StatusBar barStyle={isStickySolid ? 'dark-content' : 'light-content'} />}

      {/* Pinned Sibling Sticky NavBar (always stays cleanly above scroll content on Android) */}
      <PropertyStickyNavBar
        scrollY={scrollY}
        title={enriched.title}
        price={enriched.price}
        formattedPrice={priceFormatted}
        compactPrice={compactPrice}
        propertyId={propertyId}
        isSaved={isSaved}
        onToggleSave={handleToggleSave}
        onBack={onBack}
        heroHeight={HERO_HEIGHT}
        pinToTop={false}
      />

      <Animated.ScrollView
        ref={scrollRef}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollBottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Edge-to-Edge Flat Hero Photo Carousel */}
        <PropertyHeroParallaxCarousel
          media={enriched.categorizedMedia}
          title={enriched.title}
          price={enriched.price}
          formattedPrice={priceFormatted}
          compactPrice={compactPrice}
          propertyId={propertyId}
          isSaved={isSaved}
          onToggleSave={handleToggleSave}
          onOpenGallery={(idx) => handleOpenGallery(idx)}
          scrollY={scrollY}
          showStickyNav={false}
        />

        {/* 2. Above-the-Fold Zillow × Luxury Overview */}
        <PropertyOverviewHeader
          isRent={isRent}
          propType={enriched.prop_type}
          isVerified={enriched.isVerified}
          priceFormatted={priceFormatted}
          estimatedMonthly={estimatedMonthly}
          ratePerSqft={ratePerSqft}
          title={enriched.title}
          address={enriched.address}
          bedrooms={enriched.bedrooms}
          bathrooms={enriched.bathrooms}
          areaSqft={enriched.area_sqft}
          parkingSpaces={enriched.parkingSpaces}
          yearBuilt={enriched.yearBuilt}
          possessionStatus={enriched.possessionStatus}
          facing={enriched.facing}
          furnishing={enriched.furnishing}
          reraId={enriched.reraId}
          onPressEstimatedMonthly={handleScrollToCalculator}
          animateDetailsOnReveal={isRevealed}
          headlineAlreadyRevealed={Boolean(initialProperty)}
        />

        <View style={styles.sectionBandDivider} />

        {/* Wave 1 & Wave 2 as direct siblings under Animated.ScrollView for exact calculatorY */}
        {belowFoldStage === 0 ? (
          <PropertyBelowFoldSkeleton />
        ) : (
          <FadeInSection translateYOffset={0} duration={160}>
            {/* 3. Tabbed Media Viewer (Photos | Floor Plan | 3D Tour) */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeader}>Media &amp; Architectural Layout</Text>
              <TabbedMediaViewer
                categorizedMedia={enriched.categorizedMedia}
                floorPlan={enriched.floorPlan}
                virtualTour={enriched.virtualTour}
                onOpenGallery={handleOpenGallery}
                onLaunchVirtualTour={(url: string) => {
                  Linking.openURL(url).catch(() =>
                    Alert.alert('3D Virtual Tour', 'Could not open virtual tour link.')
                  );
                }}
              />
            </View>

            <View style={styles.sectionBandDivider} />

            {/* 4. Expandable Description & Curated Amenities */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeader}>About this Property</Text>
              <Text
                style={styles.description}
                numberOfLines={descExpanded ? undefined : 4}
              >
                {enriched.description}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  triggerSelectionHaptic();
                  setDescExpanded((prev) => !prev);
                }}
                activeOpacity={0.75}
                style={styles.readMoreButton}
              >
                <Text style={styles.readMoreText}>
                  {descExpanded ? 'Show less' : 'Read full description'}
                </Text>
                <Ionicons
                  name={descExpanded ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color="#e11d48"
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>

              <View style={styles.amenitiesGrid}>
                {enriched.amenities.map((item, idx) => (
                  <View key={`amenity-${idx}`} style={styles.amenityChip}>
                    <Ionicons
                      name={item.icon as any}
                      size={15}
                      color="#475569"
                      style={{ marginRight: 6 }}
                    />
                    <Text style={styles.amenityChipText}>{item.label}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.sectionBandDivider} />
          </FadeInSection>
        )}

        {belowFoldStage === 1 && <PropertySecondaryBelowFoldSkeleton />}

        {belowFoldStage >= 2 && (
          <FadeInSection
            translateYOffset={0}
            duration={160}
            onLayout={(e) => setCalculatorY(e.nativeEvent.layout.y)}
          >
            {/* 5. Monthly Payment & Expenses Calculator */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeader}>Monthly Payment &amp; Expenses</Text>
              <InteractiveMortgageCalculator property={enriched} defaultExpanded={false} />
            </View>

            <View style={styles.sectionBandDivider} />

            {/* 6. Neighborhood & Local Schools */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeader}>Neighborhood &amp; Schools</Text>
              <NeighborhoodScoresSection
                neighborhood={enriched.neighborhood}
                schools={enriched.schools}
                address={enriched.address}
                city={enriched.city}
                onExploreMap={() => router.push('/(tabs)')}
              />
            </View>

            <View style={styles.sectionBandDivider} />

            {/* 7. Listing Representative with Direct Call & WhatsApp Actions */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeader}>Listing Representative</Text>
              <View style={styles.agentCard}>
                <View style={styles.agentHeaderRow}>
                  <View style={styles.agentAvatarWrap}>
                    <Image source={{ uri: enriched.agent.avatarUrl }} style={styles.agentAvatar} />
                    <View style={styles.agentVerifiedDot}>
                      <Ionicons name="checkmark" size={10} color="#ffffff" />
                    </View>
                  </View>

                  <View style={styles.agentInfo}>
                    <View style={styles.agentNameRow}>
                      <Text style={styles.agentName} numberOfLines={1}>
                        {enriched.agent.name}
                      </Text>
                      <View style={styles.superAgentPill}>
                        <Ionicons
                          name="checkmark-circle"
                          size={11}
                          color="#ffffff"
                          style={{ marginRight: 3 }}
                        />
                        <Text style={styles.superAgentText}>Premier Advisor</Text>
                      </View>
                    </View>

                    <Text style={styles.agentAgency} numberOfLines={1}>
                      {enriched.agent.agency}
                    </Text>

                    <View style={styles.agentRatingRow}>
                      <Ionicons name="star" size={13} color="#f59e0b" />
                      <Text style={styles.agentRatingText} numberOfLines={1}>
                        {enriched.agent.rating} ({enriched.agent.reviewCount} reviews) •{' '}
                        {enriched.agent.license}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.agentActionsRow}>
                  <TouchableOpacity
                    style={styles.agentCallButton}
                    onPress={handleCallAgent}
                    activeOpacity={0.82}
                  >
                    <Ionicons name="call-outline" size={16} color="#0f172a" />
                    <Text style={styles.agentCallText}>Call Advisor</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.agentWhatsappButton}
                    onPress={handleWhatsAppAgent}
                    activeOpacity={0.82}
                  >
                    <Ionicons name="logo-whatsapp" size={17} color="#15803d" />
                    <Text style={styles.agentWhatsappText}>WhatsApp</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </FadeInSection>
        )}
      </Animated.ScrollView>

      {/* Clean Zillow 2-Button Docked Footer */}
      <PropertyDockedFooter
        footerBottomPad={footerBottomPad}
        onPressContact={() => {
          triggerSelectionHaptic();
          setContactModalVisible(true);
        }}
        onPressTour={() => {
          triggerSelectionHaptic();
          setTourBookingVisible(true);
        }}
      />

      {/* Fullscreen OLED Photo Lightbox (mounted strictly on demand) */}
      {galleryVisible && (
        <FullScreenPhotoGalleryModal
          visible={galleryVisible}
          onClose={() => setGalleryVisible(false)}
          media={enriched.categorizedMedia}
          initialIndex={galleryInitialIndex}
        />
      )}

      {/* Tour Booking Bottom Sheet (mounted strictly on demand) */}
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

      {/* Contact Agent Bottom Sheet (mounted strictly on demand) */}
      {contactModalVisible && (
        <ContactAgentModal
          visible={contactModalVisible}
          onClose={() => setContactModalVisible(false)}
          mode="contact"
          propertyId={propertyId || enriched.id}
          propertyTitle={enriched.title}
          propertyPriceFormatted={priceFormatted}
          propertyImageUrl={heroPhotoUrl}
          agentName={enriched.agent.name}
          agentAvatarUrl={enriched.agent.avatarUrl}
          agentAgency={enriched.agent.agency}
          ownerId={(prop as any)?.owner_id}
          onChatWithAgent={() => {
            setContactModalVisible(false);
            router.push('/(tabs)/messages');
          }}
        />
      )}
    </View>
  );
});

/**
 * Featherweight Frame-1 Fluid Loader Shell:
 * - Opaque white canvas with instant stack presentation prevents Android Mapbox WebView
 *   re-compositing jitter and keeps hardware Back navigation rock-solid.
 * - Brief 80ms shimmer yields cleanly via pure opacity fades to the cached Hero photo
 *   (fadeDuration={0}, zero zoom/sheen) followed by Status, Full INR Price (+115ms) and
 *   Title (+130ms), while an ultra-minimal 34px Brand Rose arc spins over the Bento Specs
 *   shimmer below (~360ms hold -> 160ms cross-dissolve).
 */
export default function PropertyDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const propertyId = Array.isArray(id) ? id[0] : id;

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
    <View style={styles.container}>
      {!isFadingOut && showSkeleton && (
        <StatusBar barStyle={hasPreviewPhoto ? 'light-content' : 'dark-content'} />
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
    backgroundColor: '#ffffff',
  },
  contentLayer: {
    flex: 1,
  },
  skeletonOverlay: {
    zIndex: 100,
    elevation: 30,
  },
  scrollContent: {
    backgroundColor: '#ffffff',
  },
  sectionBandDivider: {
    height: 8,
    backgroundColor: '#f1f5f9',
  },
  sectionBlock: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 14,
    letterSpacing: -0.3,
  },
  description: {
    fontSize: 14.5,
    lineHeight: 22.5,
    color: '#334155',
  },
  readMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 6,
    marginTop: 4,
    marginBottom: 14,
  },
  readMoreText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#e11d48',
  },
  amenitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  amenityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 18,
  },
  amenityChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  agentCard: {
    backgroundColor: '#f8fafc',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 14,
  },
  agentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  agentAvatarWrap: {
    position: 'relative',
    marginRight: 13,
  },
  agentAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e2e8f0',
  },
  agentVerifiedDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10b981',
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentInfo: {
    flex: 1,
  },
  agentNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  agentName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    flexShrink: 1,
  },
  superAgentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e11d48',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  superAgentText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  agentAgency: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    marginBottom: 4,
  },
  agentRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  agentRatingText: {
    fontSize: 11.5,
    color: '#475569',
    fontWeight: '600',
    marginLeft: 4,
    flexShrink: 1,
  },
  agentActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  agentCallButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  agentCallText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  agentWhatsappButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  agentWhatsappText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803d',
  },
});
