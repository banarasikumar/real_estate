import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Platform,
} from 'react-native';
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
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  DISPLAY_CURRENCY_OPTIONS,
  estimateMonthlyPayment,
  formatINRCompact,
  formatINRFull,
  formatINRPerSqft,
  formatPerSqftInCurrency,
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';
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
  price: number;
  priceFormatted: string;
  estimatedMonthly: number;
  ratePerSqft?: string | null;
  title: string;
  address: string;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  carpetAreaSqft?: number;
  parkingSpaces: number;
  yearBuilt: number;
  floorNumber?: number;
  totalFloors?: number;
  possessionStatus: string;
  facing: string;
  furnishing: string;
  reraId: string;
  listedDaysAgo?: number;
  viewsCount?: number;
  savesCount?: number;
  deltaPercent?: number;
  currency?: DisplayCurrency;
  onChangeCurrency?: (next: DisplayCurrency) => void;
  onPressEstimatedMonthly?: () => void;
  onPressRera?: () => void;
  onPressCall?: () => void;
  animateDetailsOnReveal?: boolean;
  headlineAlreadyRevealed?: boolean;
}

export const PropertyOverviewHeader = React.memo<PropertyOverviewHeaderProps>(
  ({
    isRent,
    propType,
    isVerified,
    price,
    priceFormatted,
    estimatedMonthly,
    ratePerSqft,
    title,
    address,
    bedrooms,
    bathrooms,
    areaSqft,
    carpetAreaSqft,
    parkingSpaces,
    floorNumber,
    totalFloors,
    possessionStatus,
    facing,
    listedDaysAgo = 5,
    viewsCount = 418,
    savesCount = 64,
    deltaPercent,
    currency = 'INR',
    onChangeCurrency,
    onPressEstimatedMonthly,
    onPressRera,
    onPressCall,
    animateDetailsOnReveal,
    headlineAlreadyRevealed = false,
  }) => {
    const { colors } = useAppTheme();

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
    }, [animateDetailsOnReveal, headlineAlreadyRevealed, headlineOpacity, detailsOpacity]);

    const headlineRevealStyle = useAnimatedStyle(() => ({
      opacity: headlineOpacity.value,
    }));

    const detailsRevealStyle = useAnimatedStyle(() => ({
      opacity: detailsOpacity.value,
    }));

    const displayPrice =
      currency === 'INR'
        ? priceFormatted
        : formatPriceInCurrency(price, currency, isRent ? 'RENT' : 'SALE', false);

    const displayRate =
      currency === 'INR'
        ? ratePerSqft
        : formatPerSqftInCurrency(price, areaSqft, currency, isRent ? 'RENT' : 'SALE');

    const displayEmi = formatPriceInCurrency(estimatedMonthly, currency, 'RENT', false);

    const effectiveCarpet = carpetAreaSqft ?? Math.round(areaSqft * 0.74);

    return (
      <View
        style={[
          styles.overviewSheet,
          { backgroundColor: colors.surface },
        ]}
      >
        {/* Subtle Airbnb/Zillow Rounded Sheet Handle */}
        <View style={styles.sheetHandleRow}>
          <View style={[styles.sheetHandle, { backgroundColor: colors.borderHairline }]} />
        </View>

        {/* Status, RERA Verified & NRI Currency Switcher */}
        <Animated.View style={headlineRevealStyle}>
          <View style={styles.statusRow}>
            <View style={styles.statusPillGroup}>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: colors.brandSoft,
                    borderColor: colors.brandBorder,
                  },
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: colors.brandPrimary }]} />
                <Text style={[styles.statusBadgeText, { color: colors.brandPrimary }]}>
                  {isRent ? 'For Rent' : 'For Sale'}
                </Text>
              </View>

              {propType ? (
                <View style={[styles.propTypePill, { backgroundColor: colors.surfaceSubtle }]}>
                  <Text style={[styles.propTypePillText, { color: colors.inkSecondary }]}>
                    {propType.replace('_', ' ')}
                  </Text>
                </View>
              ) : null}
            </View>

            {isVerified !== false && (
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={!onPressRera}
                onPress={() => {
                  triggerSelectionHaptic();
                  onPressRera?.();
                }}
                style={[
                  styles.reraVerifiedBadge,
                  { backgroundColor: colors.brandSoft, borderColor: colors.brandBorder },
                ]}
              >
                <Ionicons name="shield-checkmark" size={12} color={colors.brandPrimary} />
                <Text style={[styles.reraVerifiedText, { color: colors.brandPrimary }]}>
                  RERA Verified
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Price + Quick 1-Tap Call Button */}
          <View style={styles.priceTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.price, { color: colors.inkPrimary }]}>{displayPrice}</Text>
            </View>

            {onPressCall && (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={onPressCall}
                accessibilityLabel="Call property advisor"
                style={[
                  styles.quickCallCircle,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderHairline,
                  },
                ]}
              >
                <Ionicons name="call-outline" size={17} color={colors.inkPrimary} />
              </TouchableOpacity>
            )}
          </View>

          {/* NRI Display Currency Switcher */}
          {onChangeCurrency && (
            <View style={styles.currencySwitchRow}>
              {DISPLAY_CURRENCY_OPTIONS.map((opt) => {
                const active = opt.code === currency;
                return (
                  <TouchableOpacity
                    key={opt.code}
                    activeOpacity={0.8}
                    onPress={() => {
                      triggerSelectionHaptic();
                      onChangeCurrency(opt.code);
                    }}
                    style={[
                      styles.currencyPill,
                      {
                        backgroundColor: active ? colors.brandSoft : colors.surfaceSubtle,
                        borderColor: active ? colors.brandPrimary : colors.borderHairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.currencyPillText,
                        { color: active ? colors.brandPrimary : colors.inkSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {typeof deltaPercent === 'number' && deltaPercent < 0 && (
                <View style={[styles.valueBadge, { backgroundColor: colors.luxurySoft }]}>
                  <Text style={[styles.valueBadgeText, { color: colors.luxuryAccent }]}>
                    ↓ {Math.abs(deltaPercent)}% vs locality
                  </Text>
                </View>
              )}
            </View>
          )}
        </Animated.View>

        {/* Tappable Est. Monthly Payment Jump Link + Rate / sq.ft. */}
        <Animated.View style={[styles.estPaymentRow, detailsRevealStyle]}>
          <TouchableOpacity
            onPress={onPressEstimatedMonthly}
            disabled={!onPressEstimatedMonthly}
            activeOpacity={0.75}
            style={styles.estPaymentLink}
          >
            <Text style={[styles.estPaymentText, { color: colors.brandPrimary }]}>
              Est. {displayEmi}
            </Text>
            <Ionicons name="chevron-forward" size={13} color={colors.brandPrimary} />
          </TouchableOpacity>

          {displayRate ? (
            <Text style={[styles.ratePerSqftText, { color: colors.inkSecondary }]}>
              · {displayRate}
            </Text>
          ) : null}
        </Animated.View>

        <Animated.View style={headlineRevealStyle}>
          <Text style={[styles.title, { color: colors.inkPrimary }]}>{title}</Text>
        </Animated.View>

        <Animated.View style={detailsRevealStyle}>
          <Text style={[styles.addressText, { color: colors.inkSecondary }]}>
            {address} · Listed {listedDaysAgo}d ago · {viewsCount} views · {savesCount} saves
          </Text>

          {/* Calm Monochrome Airbnb-Style 4-Metric Spec Strip */}
          <View
            style={[
              styles.monochromeSpecsBar,
              {
                borderTopColor: colors.borderHairline,
                borderBottomColor: colors.borderHairline,
              },
            ]}
          >
            <View style={styles.specCell}>
              <Ionicons name="bed-outline" size={18} color={colors.inkPrimary} />
              <Text style={[styles.specValue, { color: colors.inkPrimary }]}>{bedrooms}</Text>
              <Text style={[styles.specLabel, { color: colors.inkSecondary }]}>Beds</Text>
            </View>
            <View style={[styles.specDivider, { backgroundColor: colors.borderHairline }]} />
            <View style={styles.specCell}>
              <Ionicons name="water-outline" size={18} color={colors.inkPrimary} />
              <Text style={[styles.specValue, { color: colors.inkPrimary }]}>{bathrooms}</Text>
              <Text style={[styles.specLabel, { color: colors.inkSecondary }]}>Baths</Text>
            </View>
            <View style={[styles.specDivider, { backgroundColor: colors.borderHairline }]} />
            <View style={styles.specCell}>
              <Ionicons name="scan-outline" size={18} color={colors.inkPrimary} />
              <Text style={[styles.specValue, { color: colors.inkPrimary }]}>
                {areaSqft.toLocaleString('en-IN')}
              </Text>
              <Text style={[styles.specLabel, { color: colors.inkSecondary }]}>Sq.Ft.</Text>
            </View>
            <View style={[styles.specDivider, { backgroundColor: colors.borderHairline }]} />
            <View style={styles.specCell}>
              <Ionicons name="car-outline" size={18} color={colors.inkPrimary} />
              <Text style={[styles.specValue, { color: colors.inkPrimary }]}>{parkingSpaces}</Text>
              <Text style={[styles.specLabel, { color: colors.inkSecondary }]}>Parking</Text>
            </View>
          </View>

          {/* Compact Architectural Metadata Line */}
          <Text style={[styles.carpetSummaryLine, { color: colors.inkSecondary }]}>
            {effectiveCarpet.toLocaleString('en-IN')} sq.ft. Carpet
            {floorNumber && totalFloors ? ` · Floor ${floorNumber}/${totalFloors}` : ''}
            {` · ${facing.split('/')[0].trim()} · ${possessionStatus}`}
          </Text>
        </Animated.View>
      </View>
    );
  }
);

PropertyOverviewHeader.displayName = 'PropertyOverviewHeader';

export interface PropertyDockedFooterProps {
  footerBottomPad: number;
  priceCompact?: string;
  emiSubtext?: string;
  isRent?: boolean;
  onPressContact?: () => void;
  onPressTour?: () => void;
}

/**
 * Airbnb × Zillow Frosted Docked Footer:
 * Live Price + EMI on the left, crisp outlined Message button, and single solid
 * Imperial Emerald Schedule Tour CTA on the right.
 */
export const PropertyDockedFooter = React.memo<PropertyDockedFooterProps>(
  ({ footerBottomPad, priceCompact, emiSubtext, isRent, onPressContact, onPressTour }) => {
    const { colors, isDark } = useAppTheme();

    return (
      <View
        style={[
          styles.dockedFooter,
          {
            paddingBottom: footerBottomPad,
            backgroundColor: colors.surface,
            borderTopColor: colors.borderHairline,
            shadowColor: isDark ? '#000000' : '#1C1917',
          },
        ]}
      >
        {priceCompact ? (
          <View style={styles.footerPriceCol}>
            <Text style={[styles.footerPrice, { color: colors.inkPrimary }]} numberOfLines={1}>
              {priceCompact}
            </Text>
            {emiSubtext ? (
              <Text style={[styles.footerSub, { color: colors.inkSecondary }]} numberOfLines={1}>
                {emiSubtext}
              </Text>
            ) : null}
          </View>
        ) : null}

        <TouchableOpacity
          style={[
            styles.dockedSecondaryButton,
            !priceCompact && { flex: 1 },
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderHairline,
            },
          ]}
          onPress={onPressContact}
          disabled={!onPressContact}
          activeOpacity={0.82}
        >
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={17}
            color={colors.inkPrimary}
            style={{ marginRight: 5 }}
          />
          <Text style={[styles.dockedSecondaryText, { color: colors.inkPrimary }]}>
            {isRent ? 'Check' : 'Message'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.dockedPrimaryButton,
            !priceCompact && { flex: 1.25 },
            {
              backgroundColor: colors.brandPrimary,
              shadowColor: colors.brandPrimary,
            },
          ]}
          onPress={onPressTour}
          disabled={!onPressTour}
          activeOpacity={0.86}
        >
          <Text style={[styles.dockedPrimaryText, { color: colors.brandForeground }]}>
            Schedule Tour
          </Text>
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

export const PropertyOptimisticSnapshot = React.memo<PropertyOptimisticSnapshotProps>(
  ({ property, onBack, openProgress }) => {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const topInset = insets.top > 0 ? insets.top : 12;
    const footerBottomPad = Math.max(insets.bottom, 12) + 6;
    const fallbackProgress = useSharedValue(1);
    const activeProgress = openProgress ?? fallbackProgress;

    const navCascadeStyle = useAnimatedStyle(() => {
      const p = activeProgress.value;
      return {
        opacity: interpolate(p, [0.35, 0.85], [0, 1], Extrapolation.CLAMP),
        transform: [{ translateY: interpolate(p, [0.35, 0.9], [-8, 0], Extrapolation.CLAMP) }],
      };
    });

    const bodyCascadeStyle = useAnimatedStyle(() => {
      const p = activeProgress.value;
      return {
        opacity: interpolate(p, [0.16, 0.78], [0, 1], Extrapolation.CLAMP),
        transform: [{ translateY: interpolate(p, [0.12, 0.9], [22, 0], Extrapolation.CLAMP) }],
      };
    });

    const footerCascadeStyle = useAnimatedStyle(() => {
      const p = activeProgress.value;
      return {
        opacity: interpolate(p, [0.3, 0.88], [0, 1], Extrapolation.CLAMP),
        transform: [{ translateY: interpolate(p, [0.24, 0.94], [28, 0], Extrapolation.CLAMP) }],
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

      const estimatedMonthly = estimateMonthlyPayment(price, listType, {
        downPaymentPercent: 20,
        annualInterestRate: 8.5,
        tenureYears: 20,
        hoaMonthly,
        annualTaxRate: 0.004,
        annualInsurance: Math.round(price * 0.001),
        bedrooms,
        parkingSpaces,
      });

      return {
        isRent,
        price,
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
        compactPrice: formatINRCompact(price, listType),
        ratePerSqft: formatINRPerSqft(price, areaSqft, listType),
        estimatedMonthly,
      };
    }, [property]);

    return (
      <View style={[styles.snapshotRoot, { backgroundColor: colors.surface }]}>
        <View style={styles.heroContainer}>
          <Image
            source={{ uri: snapshot.heroPhotoUrl }}
            style={styles.heroImage}
            resizeMode="cover"
          />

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
                  <Ionicons name="chevron-back" size={22} color="#1C1917" />
                </TouchableOpacity>
              </View>

              <View style={styles.navRightActions} pointerEvents="none">
                <View style={styles.navButtonFrame}>
                  <Ionicons name="heart-outline" size={19} color="#1C1917" />
                </View>
                <View style={styles.navButtonFrame}>
                  <Ionicons
                    name={Platform.OS === 'ios' ? 'share-outline' : 'share-social-outline'}
                    size={18}
                    color="#1C1917"
                  />
                </View>
              </View>
            </View>
          </Animated.View>
        </View>

        <Animated.View style={bodyCascadeStyle}>
          <PropertyOverviewHeader
            isRent={snapshot.isRent}
            propType={snapshot.propType}
            isVerified={snapshot.isVerified}
            price={snapshot.price}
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

          <View style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]} />
          <PropertyBelowFoldSkeleton />
        </Animated.View>

        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, footerCascadeStyle]}>
          <PropertyDockedFooter
            footerBottomPad={footerBottomPad}
            priceCompact={snapshot.compactPrice}
            emiSubtext={`Est. ${formatINRCompact(snapshot.estimatedMonthly, 'RENT')}`}
            isRent={snapshot.isRent}
          />
        </Animated.View>
      </View>
    );
  }
);

PropertyOptimisticSnapshot.displayName = 'PropertyOptimisticSnapshot';

const styles = StyleSheet.create({
  snapshotRoot: {
    flex: 1,
    overflow: 'hidden',
  },
  heroContainer: {
    width: '100%',
    height: HERO_HEIGHT,
    backgroundColor: '#1C1917',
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
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(28, 25, 23, 0.12)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1C1917',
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
  overviewSheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 18,
  },
  sheetHandleRow: {
    alignItems: 'center',
    marginBottom: 12,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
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
    gap: 7,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
    marginRight: 6,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  propTypePill: {
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 999,
  },
  propTypePillText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  reraVerifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 999,
    borderWidth: 1,
    gap: 4,
  },
  reraVerifiedText: {
    fontSize: 11,
    fontWeight: '700',
  },
  priceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  price: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.7,
    fontVariant: ['tabular-nums'],
  },
  quickCallCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencySwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  currencyPill: {
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  currencyPillText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  valueBadge: {
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
    borderRadius: 8,
    marginLeft: 'auto',
  },
  valueBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  estPaymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    marginBottom: 12,
  },
  estPaymentLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  estPaymentText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ratePerSqftText: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 27,
    letterSpacing: -0.35,
    marginBottom: 5,
  },
  addressText: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
    marginBottom: 16,
  },
  monochromeSpecsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 13,
  },
  specCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  specDivider: {
    width: 1,
    height: 30,
  },
  specValue: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  specLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  carpetSummaryLine: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
    fontVariant: ['tabular-nums'],
  },
  hairlineDivider: {
    height: 1,
  },
  dockedFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 11,
    borderTopWidth: 1,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  footerPriceCol: {
    flex: 1.05,
    minWidth: 0,
  },
  footerPrice: {
    fontSize: 16,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  footerSub: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dockedSecondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  dockedSecondaryText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  dockedPrimaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 14,
    shadowOpacity: 0.24,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  dockedPrimaryText: {
    fontSize: 14,
    fontWeight: '800',
  },
});

export default PropertyOptimisticSnapshot;
