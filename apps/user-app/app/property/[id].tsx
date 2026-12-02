import React, { useEffect, useState, useRef, useMemo, useCallback, type ComponentRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedReaction,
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

export default function PropertyDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const propertyId = Array.isArray(id) ? id[0] : id;
  const { user } = useAuth();

  const [property, setProperty] = useState<any>(null);
  const [loading, setLoading] = useState(true);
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
      if (!propertyId) return;
      try {
        // 1. Instant local lookup across all 5 Indian cities + For You spotlights
        const demoFound = findDemoPropertyById(propertyId);
        if (demoFound && active) {
          setProperty(demoFound);
          setLoading(false);
        }

        // 2. Online database lookup (merges or overrides when present)
        const propData = await getPropertyById(propertyId);
        if (!active) return;
        if (propData) {
          setProperty(propData);
        } else if (!demoFound) {
          setProperty(FALLBACK_PROPERTY);
        }

        // 3. Saved favorite state
        if (user) {
          const savedStatus = await checkIfSaved(user.id, propertyId);
          if (active) setIsSaved(savedStatus);
        }
      } catch (error) {
        console.error('Error fetching property data:', error);
        if (active) {
          const demoFound = findDemoPropertyById(propertyId);
          setProperty(demoFound || FALLBACK_PROPERTY);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [propertyId, user]);

  useEffect(() => {
    if (propertyId) {
      trackPropertyView(propertyId, user?.id);
    }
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
    if (calculatorY > 0) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, calculatorY - (navTotalHeight + 12)),
        animated: true,
      });
    }
  }, [calculatorY, navTotalHeight]);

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

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color="#e11d48" />
        <Text style={styles.loadingText}>Loading residence details...</Text>
      </View>
    );
  }

  const footerBottomPad = Math.max(insets.bottom, 12) + 6;
  const scrollBottomPad = 86 + footerBottomPad;
  const heroPhotoUrl = enriched.categorizedMedia[0]?.url;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle={isStickySolid ? 'dark-content' : 'light-content'} />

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
        <View style={styles.overviewBlock}>
          {/* Live Status & Trust Row */}
          <View style={styles.statusRow}>
            <View style={styles.statusPillGroup}>
              <View style={[styles.statusBadge, isRent ? styles.statusBadgeRent : styles.statusBadgeSale]}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isRent ? '#059669' : '#e11d48' },
                  ]}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: isRent ? '#065f46' : '#9f1239' },
                  ]}
                >
                  {isRent ? 'For Rent' : 'For Sale'}
                </Text>
              </View>

              {enriched.prop_type ? (
                <View style={styles.propTypePill}>
                  <Text style={styles.propTypePillText}>
                    {enriched.prop_type.replace('_', ' ')}
                  </Text>
                </View>
              ) : null}
            </View>

            {enriched.isVerified !== false && (
              <View style={styles.reraVerifiedBadge}>
                <Ionicons name="shield-checkmark" size={13} color="#059669" />
                <Text style={styles.reraVerifiedText}>RERA Verified</Text>
              </View>
            )}
          </View>

          {/* Zillow-Style Full Precision INR Price */}
          <Text style={styles.price}>{priceFormatted}</Text>

          {/* Tappable Est. Monthly Payment Jump Link + Rate / sq.ft. */}
          <View style={styles.estPaymentRow}>
            <TouchableOpacity
              onPress={handleScrollToCalculator}
              activeOpacity={0.75}
              style={styles.estPaymentLink}
            >
              <Ionicons
                name="calculator-outline"
                size={14}
                color="#e11d48"
                style={{ marginRight: 5 }}
              />
              <Text style={styles.estPaymentText}>
                Est. {formatINRFull(estimatedMonthly, 'RENT')}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={13}
                color="#e11d48"
                style={{ marginLeft: 2 }}
              />
            </TouchableOpacity>

            {ratePerSqft ? (
              <Text style={styles.ratePerSqftText}>• {ratePerSqft}</Text>
            ) : null}
          </View>

          <Text style={styles.title}>{enriched.title}</Text>

          <View style={styles.addressRow}>
            <Ionicons name="location" size={15} color="#e11d48" style={{ marginRight: 5 }} />
            <Text style={styles.addressText}>{enriched.address}</Text>
          </View>

          {/* 4-Metric Bento Bar */}
          <View style={styles.statsContainer}>
            <View style={styles.statBox}>
              <Ionicons name="bed-outline" size={20} color="#e11d48" style={styles.statIcon} />
              <Text style={styles.statValue}>{enriched.bedrooms}</Text>
              <Text style={styles.statLabel}>Beds</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="water-outline" size={20} color="#e11d48" style={styles.statIcon} />
              <Text style={styles.statValue}>{enriched.bathrooms}</Text>
              <Text style={styles.statLabel}>Baths</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="scan-outline" size={20} color="#e11d48" style={styles.statIcon} />
              <Text style={styles.statValue}>{enriched.area_sqft.toLocaleString('en-IN')}</Text>
              <Text style={styles.statLabel}>Sq.Ft.</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="car-outline" size={20} color="#e11d48" style={styles.statIcon} />
              <Text style={styles.statValue}>{enriched.parkingSpaces}</Text>
              <Text style={styles.statLabel}>Parking</Text>
            </View>
          </View>

          {/* Compact Key Facts Strip */}
          <View style={styles.keyFactsWrap}>
            <View style={styles.keyFactPill}>
              <Ionicons name="calendar-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>Built {enriched.yearBuilt}</Text>
            </View>
            <View style={styles.keyFactPill}>
              <Ionicons name="key-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>{enriched.possessionStatus}</Text>
            </View>
            <View style={styles.keyFactPill}>
              <Ionicons name="compass-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>{enriched.facing}</Text>
            </View>
            <View style={styles.keyFactPill}>
              <Ionicons name="sparkles-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>{enriched.furnishing}</Text>
            </View>
            <View style={styles.keyFactPill}>
              <Ionicons name="document-text-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>{enriched.reraId}</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionBandDivider} />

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

        {/* 5. Monthly Payment & Expenses Calculator */}
        <View
          style={styles.sectionBlock}
          onLayout={(e) => setCalculatorY(e.nativeEvent.layout.y)}
        >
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
      </Animated.ScrollView>

      {/* Clean Zillow 2-Button Docked Footer */}
      <View style={[styles.dockedFooter, { paddingBottom: footerBottomPad }]}>
        <TouchableOpacity
          style={styles.dockedSecondaryButton}
          onPress={() => {
            triggerSelectionHaptic();
            setContactModalVisible(true);
          }}
          activeOpacity={0.84}
        >
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={18}
            color="#0f172a"
            style={{ marginRight: 7 }}
          />
          <Text style={styles.dockedSecondaryText}>Contact Agent</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dockedPrimaryButton}
          onPress={() => {
            triggerSelectionHaptic();
            setTourBookingVisible(true);
          }}
          activeOpacity={0.86}
        >
          <Ionicons
            name="calendar-outline"
            size={18}
            color="#ffffff"
            style={{ marginRight: 7 }}
          />
          <Text style={styles.dockedPrimaryText}>Request a Tour</Text>
        </TouchableOpacity>
      </View>

      {/* Fullscreen OLED Photo Lightbox */}
      <FullScreenPhotoGalleryModal
        visible={galleryVisible}
        onClose={() => setGalleryVisible(false)}
        media={enriched.categorizedMedia}
        initialIndex={galleryInitialIndex}
      />

      {/* Tour Booking Bottom Sheet */}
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

      {/* Contact Agent Bottom Sheet */}
      <ContactAgentModal
        visible={contactModalVisible}
        onClose={() => setContactModalVisible(false)}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  scrollContent: {
    backgroundColor: '#ffffff',
  },
  overviewBlock: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 22,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  statusPillGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 16,
    borderWidth: 1,
  },
  statusBadgeSale: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  statusBadgeRent: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 6,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  propTypePill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 12,
  },
  propTypePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  reraVerifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 12,
    gap: 4,
  },
  reraVerifiedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065f46',
  },
  price: {
    fontSize: 30,
    color: '#0f172a',
    fontWeight: '900',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  estPaymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    marginBottom: 12,
  },
  estPaymentLink: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff1f2',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  estPaymentText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#be123c',
    fontVariant: ['tabular-nums'],
  },
  ratePerSqftText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748b',
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 27,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  addressText: {
    fontSize: 13.5,
    color: '#64748b',
    fontWeight: '500',
    flex: 1,
    lineHeight: 19,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 14,
    backgroundColor: '#f8fafc',
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statIcon: {
    marginBottom: 4,
  },
  statDivider: {
    width: 1,
    height: 34,
    backgroundColor: '#e2e8f0',
  },
  statValue: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 1,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  keyFactsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  keyFactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 5.5,
    borderRadius: 10,
    gap: 5,
  },
  keyFactText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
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
  dockedFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dockedSecondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#0f172a',
    height: 48,
    borderRadius: 14,
  },
  dockedSecondaryText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  dockedPrimaryButton: {
    flex: 1.25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e11d48',
    height: 48,
    borderRadius: 14,
    shadowColor: '#e11d48',
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  dockedPrimaryText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#ffffff',
  },
});
