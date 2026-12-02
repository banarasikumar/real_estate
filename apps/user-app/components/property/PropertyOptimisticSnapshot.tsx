import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {
  formatINRFull,
  formatINRPerSqft,
  estimateMonthlyPayment,
} from '../../utils/currency';
import { HERO_HEIGHT } from './PropertyHeroParallaxCarousel';
import { PropertyBelowFoldSkeleton } from './PropertyDetailsSkeleton';

const DEFAULT_HERO_PHOTO =
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=85';

function resolveLightweightCityDefaults(rawProperty: Record<string, any>) {
  const haystack = `${rawProperty?.city || ''} ${rawProperty?.address || ''} ${rawProperty?.state || ''}`.toLowerCase();
  if (haystack.includes('bangalore') || haystack.includes('bengaluru') || haystack.includes('karnataka')) {
    return { city: 'Bangalore', reraId: 'PRM/KA/RERA/1251/446', facing: 'East Facing' };
  }
  if (haystack.includes('delhi') || haystack.includes('gurugram') || haystack.includes('gurgaon') || haystack.includes('ncr')) {
    return { city: 'New Delhi', reraId: 'DLRERA2024P0018', facing: 'North-East / Park' };
  }
  if (
    haystack.includes('goa') ||
    haystack.includes('assagao') ||
    haystack.includes('anjuna') ||
    haystack.includes('candolim') ||
    haystack.includes('vagator')
  ) {
    return { city: 'Goa', reraId: 'PRGO04241982', facing: 'West / Sunset' };
  }
  if (haystack.includes('ranchi') || haystack.includes('jharkhand') || haystack.includes('kanke')) {
    return { city: 'Ranchi', reraId: 'JHARERA/2024/0092', facing: 'East / Lakefront' };
  }
  return { city: 'Mumbai', reraId: 'MahaRERA #P51900018422', facing: 'Arabian Sea / West' };
}

export interface PropertyOverviewHeaderProps {
  isRent: boolean;
  propType?: string;
  isVerified?: boolean;
  priceFormatted: string;
  estimatedMonthly: number;
  ratePerSqft?: string | null;
  title: string;
  address: string;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  parkingSpaces: number;
  yearBuilt: number;
  possessionStatus: string;
  facing: string;
  furnishing: string;
  reraId: string;
  onPressEstimatedMonthly?: () => void;
  animateDetailsOnReveal?: boolean;
  headlineAlreadyRevealed?: boolean;
}

export const PropertyOverviewHeader = React.memo<PropertyOverviewHeaderProps>(
  ({
    isRent,
    propType,
    isVerified,
    priceFormatted,
    estimatedMonthly,
    ratePerSqft,
    title,
    address,
    bedrooms,
    bathrooms,
    areaSqft,
    parkingSpaces,
    yearBuilt,
    possessionStatus,
    facing,
    furnishing,
    reraId,
    onPressEstimatedMonthly,
    animateDetailsOnReveal,
    headlineAlreadyRevealed = false,
  }) => {
    const headlineOpacity = useSharedValue(
      animateDetailsOnReveal === false && !headlineAlreadyRevealed ? 0 : 1
    );
    const detailsOpacity = useSharedValue(animateDetailsOnReveal === false ? 0 : 1);

    useEffect(() => {
      if (animateDetailsOnReveal === undefined) {
        headlineOpacity.value = 1;
        detailsOpacity.value = 1;
        return;
      }

      if (headlineAlreadyRevealed) {
        // Cached card: Status, INR Price & Title already revealed by PropertyFluidLoader -> lock rock-solid
        headlineOpacity.value = 1;

        if (!animateDetailsOnReveal) {
          detailsOpacity.value = 0;
          return;
        }

        detailsOpacity.value = withTiming(1, {
          duration: 160,
          easing: Easing.out(Easing.cubic),
        });

        return () => {
          cancelAnimation(detailsOpacity);
        };
      }

      if (!animateDetailsOnReveal) {
        headlineOpacity.value = 0;
        detailsOpacity.value = 0;
        return;
      }

      // Cold deep link: clean opacity stagger for Headline -> Details (zero bounce)
      headlineOpacity.value = withTiming(1, {
        duration: 160,
        easing: Easing.out(Easing.cubic),
      });

      detailsOpacity.value = withDelay(
        35,
        withTiming(1, {
          duration: 160,
          easing: Easing.out(Easing.cubic),
        })
      );

      return () => {
        cancelAnimation(headlineOpacity);
        cancelAnimation(detailsOpacity);
      };
    }, [
      animateDetailsOnReveal,
      headlineAlreadyRevealed,
      headlineOpacity,
      detailsOpacity,
    ]);

    const headlineRevealStyle = useAnimatedStyle(() => ({
      opacity: headlineOpacity.value,
    }));

    const detailsRevealStyle = useAnimatedStyle(() => ({
      opacity: detailsOpacity.value,
    }));

    return (
      <View style={styles.overviewBlock}>
        {/* Live Status & Trust Row + Price (Wave 1) */}
        <Animated.View style={headlineRevealStyle}>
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

              {propType ? (
                <View style={styles.propTypePill}>
                  <Text style={styles.propTypePillText}>{propType.replace('_', ' ')}</Text>
                </View>
              ) : null}
            </View>

            {isVerified !== false && (
              <View style={styles.reraVerifiedBadge}>
                <Ionicons name="shield-checkmark" size={13} color="#059669" />
                <Text style={styles.reraVerifiedText}>RERA Verified</Text>
              </View>
            )}
          </View>

          {/* Zillow-Style Full Precision INR Price */}
          <Text style={styles.price}>{priceFormatted}</Text>
        </Animated.View>

        {/* Tappable Est. Monthly Payment Jump Link + Rate / sq.ft. (Wave 2) */}
        <Animated.View style={[styles.estPaymentRow, detailsRevealStyle]}>
          <TouchableOpacity
            onPress={onPressEstimatedMonthly}
            disabled={!onPressEstimatedMonthly}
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

          {ratePerSqft ? <Text style={styles.ratePerSqftText}>• {ratePerSqft}</Text> : null}
        </Animated.View>

        <Animated.View style={headlineRevealStyle}>
          <Text style={styles.title}>{title}</Text>
        </Animated.View>

        <Animated.View style={detailsRevealStyle}>
          <View style={styles.addressRow}>
            <Ionicons name="location" size={15} color="#e11d48" style={{ marginRight: 5 }} />
            <Text style={styles.addressText}>{address}</Text>
          </View>

          {/* 4-Metric Bento Bar */}
          <View style={styles.statsContainer}>
            <View style={styles.statBox}>
              <Ionicons name="bed-outline" size={20} color="#e11d48" style={styles.statIcon} />
              <Text style={styles.statValue}>{bedrooms}</Text>
              <Text style={styles.statLabel}>Beds</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="water-outline" size={20} color="#e11d48" style={styles.statIcon} />
              <Text style={styles.statValue}>{bathrooms}</Text>
              <Text style={styles.statLabel}>Baths</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="scan-outline" size={20} color="#e11d48" style={styles.statIcon} />
              <Text style={styles.statValue}>{areaSqft.toLocaleString('en-IN')}</Text>
              <Text style={styles.statLabel}>Sq.Ft.</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="car-outline" size={20} color="#e11d48" style={styles.statIcon} />
              <Text style={styles.statValue}>{parkingSpaces}</Text>
              <Text style={styles.statLabel}>Parking</Text>
            </View>
          </View>

          {/* Compact Key Facts Strip */}
          <View style={styles.keyFactsWrap}>
            <View style={styles.keyFactPill}>
              <Ionicons name="calendar-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>Built {yearBuilt}</Text>
            </View>
            <View style={styles.keyFactPill}>
              <Ionicons name="key-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>{possessionStatus}</Text>
            </View>
            <View style={styles.keyFactPill}>
              <Ionicons name="compass-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>{facing}</Text>
            </View>
            <View style={styles.keyFactPill}>
              <Ionicons name="sparkles-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>{furnishing}</Text>
            </View>
            <View style={styles.keyFactPill}>
              <Ionicons name="document-text-outline" size={13} color="#475569" />
              <Text style={styles.keyFactText}>{reraId}</Text>
            </View>
          </View>
        </Animated.View>
      </View>
    );
  }
);

PropertyOverviewHeader.displayName = 'PropertyOverviewHeader';

export interface PropertyDockedFooterProps {
  footerBottomPad: number;
  onPressContact?: () => void;
  onPressTour?: () => void;
}

/**
 * Shared safe-area-aware 2-button bottom CTA bar (Contact Agent + Request a Tour).
 */
export const PropertyDockedFooter = React.memo<PropertyDockedFooterProps>(
  ({ footerBottomPad, onPressContact, onPressTour }) => {
    return (
      <View style={[styles.dockedFooter, { paddingBottom: footerBottomPad }]}>
        <TouchableOpacity
          style={styles.dockedSecondaryButton}
          onPress={onPressContact}
          disabled={!onPressContact}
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
          onPress={onPressTour}
          disabled={!onPressTour}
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
    );
  }
);

PropertyDockedFooter.displayName = 'PropertyDockedFooter';

export interface PropertyOptimisticSnapshotProps {
  property: Record<string, any>;
  onBack: () => void;
  openProgress?: SharedValue<number>;
}

/**
 * Featherweight (<4ms) Frame-1 Optimistic Paint shell shown immediately as the
 * card expands into view, choreographing nav controls, price/specs, and docked
 * footer on the UI thread while keeping the hero photo sharp from Frame 1.
 */
export const PropertyOptimisticSnapshot = React.memo<PropertyOptimisticSnapshotProps>(
  ({ property, onBack, openProgress }) => {
    const insets = useSafeAreaInsets();
    const topInset = insets.top > 0 ? insets.top : 12;
    const footerBottomPad = Math.max(insets.bottom, 12) + 6;
    const fallbackProgress = useSharedValue(1);
    const activeProgress = openProgress ?? fallbackProgress;

    const navCascadeStyle = useAnimatedStyle(() => {
      const p = activeProgress.value;
      return {
        opacity: interpolate(p, [0.35, 0.85], [0, 1], Extrapolation.CLAMP),
        transform: [
          {
            translateY: interpolate(p, [0.35, 0.9], [-8, 0], Extrapolation.CLAMP),
          },
        ],
      };
    });

    const bodyCascadeStyle = useAnimatedStyle(() => {
      const p = activeProgress.value;
      return {
        opacity: interpolate(p, [0.16, 0.78], [0, 1], Extrapolation.CLAMP),
        transform: [
          {
            translateY: interpolate(p, [0.12, 0.9], [22, 0], Extrapolation.CLAMP),
          },
        ],
      };
    });

    const footerCascadeStyle = useAnimatedStyle(() => {
      const p = activeProgress.value;
      return {
        opacity: interpolate(p, [0.3, 0.88], [0, 1], Extrapolation.CLAMP),
        transform: [
          {
            translateY: interpolate(p, [0.24, 0.94], [28, 0], Extrapolation.CLAMP),
          },
        ],
      };
    });

    const snapshot = useMemo(() => {
      const isRent = property?.list_type === 'RENT';
      const listType: 'RENT' | 'SALE' = isRent ? 'RENT' : 'SALE';
      const price = property?.price || (isRent ? 185000 : 42500000);
      const bedrooms = property?.bedrooms ?? 3;
      const bathrooms = property?.bathrooms ?? 3;
      const areaSqft = property?.area_sqft || 2250;
      const parkingSpaces = property?.parkingSpaces ?? (bedrooms >= 4 ? 3 : 2);
      const hoaMonthly = isRent
        ? 0
        : property?.hoaMonthly ?? Math.min(45000, Math.max(6000, Math.round(price * 0.00035)));
      const cityDefaults = resolveLightweightCityDefaults(property);
      const city = property?.city || cityDefaults.city;

      const heroPhotoUrl =
        property?.property_media?.[0]?.url ||
        property?.imageUrl ||
        property?.thumbnailUrl ||
        DEFAULT_HERO_PHOTO;

      return {
        isRent,
        propType: property?.prop_type || 'APARTMENT',
        isVerified: property?.isVerified ?? true,
        title: property?.title || 'Sea-Facing Luxury Sky Residence',
        address: property?.address || `Worli Sea Face, ${city}`,
        bedrooms,
        bathrooms,
        areaSqft,
        parkingSpaces,
        yearBuilt: property?.yearBuilt ?? 2024,
        possessionStatus:
          property?.possessionStatus || (isRent ? 'Immediate Move-In' : 'Ready to Move'),
        facing: property?.facing || cityDefaults.facing,
        furnishing:
          property?.furnishing || (isRent ? 'Fully Furnished' : 'Designer Semi-Furnished'),
        reraId: property?.reraId || cityDefaults.reraId,
        heroPhotoUrl,
        priceFormatted: formatINRFull(price, listType),
        ratePerSqft: formatINRPerSqft(price, areaSqft, listType),
        estimatedMonthly: estimateMonthlyPayment(price, listType, {
          downPaymentPercent: 20,
          annualInterestRate: 8.5,
          tenureYears: 20,
          hoaMonthly,
          annualTaxRate: 0.004,
          annualInsurance: Math.round(price * 0.001),
          bedrooms,
          parkingSpaces,
        }),
      };
    }, [property]);

    return (
      <View style={styles.snapshotRoot}>
        {/* Instant Cached Hero Photo */}
        <View style={styles.heroContainer}>
          <Image
            source={{ uri: snapshot.heroPhotoUrl }}
            style={styles.heroImage}
            resizeMode="cover"
          />

          {/* Top Floating Nav Controls aligned identically to PropertyStickyNavBar */}
          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.stickyNavBar,
              { paddingTop: topInset, height: topInset + 54 },
              navCascadeStyle,
            ]}
          >
            <View style={styles.navBarInner} pointerEvents="box-none">
              <View style={styles.navButtonFrame}>
                <TouchableOpacity
                  onPress={onBack}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.touchableButton}
                  activeOpacity={0.72}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                >
                  <Ionicons name="chevron-back" size={22} color="#0f172a" />
                </TouchableOpacity>
              </View>

              <View style={styles.navRightActions} pointerEvents="none">
                <View style={styles.navButtonFrame}>
                  <Ionicons
                    name={Platform.OS === 'ios' ? 'share-outline' : 'share-social-outline'}
                    size={19}
                    color="#0f172a"
                  />
                </View>
                <View style={styles.navButtonFrame}>
                  <Ionicons name="heart-outline" size={20} color="#0f172a" />
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Subtle Bottom Room Pill matching PropertyHeroParallaxCarousel */}
          <Animated.View style={[styles.bottomOverlayRow, navCascadeStyle]} pointerEvents="none">
            <View style={styles.roomCategoryPill}>
              <Text style={styles.roomCategoryText}>Exterior</Text>
            </View>
          </Animated.View>
        </View>

        <Animated.View style={bodyCascadeStyle}>
          {/* Immediate Above-the-Fold Overview */}
          <PropertyOverviewHeader
            isRent={snapshot.isRent}
            propType={snapshot.propType}
            isVerified={snapshot.isVerified}
            priceFormatted={snapshot.priceFormatted}
            estimatedMonthly={snapshot.estimatedMonthly}
            ratePerSqft={snapshot.ratePerSqft}
            title={snapshot.title}
            address={snapshot.address}
            bedrooms={snapshot.bedrooms}
            bathrooms={snapshot.bathrooms}
            areaSqft={snapshot.areaSqft}
            parkingSpaces={snapshot.parkingSpaces}
            yearBuilt={snapshot.yearBuilt}
            possessionStatus={snapshot.possessionStatus}
            facing={snapshot.facing}
            furnishing={snapshot.furnishing}
            reraId={snapshot.reraId}
          />

          <View style={styles.sectionBandDivider} />

          {/* Calm below-the-fold breathing placeholder */}
          <PropertyBelowFoldSkeleton />
        </Animated.View>

        {/* Docked 2-Button Footer */}
        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, footerCascadeStyle]}>
          <PropertyDockedFooter footerBottomPad={footerBottomPad} />
        </Animated.View>
      </View>
    );
  }
);

PropertyOptimisticSnapshot.displayName = 'PropertyOptimisticSnapshot';

const styles = StyleSheet.create({
  snapshotRoot: {
    flex: 1,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  heroContainer: {
    width: '100%',
    height: HERO_HEIGHT,
    backgroundColor: '#0f172a',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: HERO_HEIGHT,
  },
  stickyNavBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    justifyContent: 'center',
  },
  navBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 48,
  },
  navButtonFrame: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  touchableButton: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bottomOverlayRow: {
    position: 'absolute',
    bottom: 14,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  roomCategoryPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  roomCategoryText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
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

export default PropertyOptimisticSnapshot;
