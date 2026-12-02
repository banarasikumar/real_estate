import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { formatINRFull } from '../../utils/currency';
import { HERO_HEIGHT } from './PropertyHeroParallaxCarousel';
import { PropertyDockedFooter } from './PropertyOptimisticSnapshot';

const SHIMMER_COLORS = [
  'rgba(255, 255, 255, 0)',
  'rgba(255, 255, 255, 0.90)',
  'rgba(255, 255, 255, 0)',
] as const;

export interface PropertyFluidLoaderProps {
  property?: Record<string, any> | null;
  onBack?: () => void;
  isFadingOut?: boolean;
}

/**
 * Authentic 5G-Fast Natural Cross-Fade + Bento-Anchored Minimal Brand Rose Arc:
 * - Paired with Stack `animation: 'none'` and launched 1 frame later (`requestAnimationFrame`)
 *   from `opacity: 0` so Android Fabric renders the full shimmer-to-real transition.
 * - Brief 80ms shimmer yields cleanly to a pure opacity cross-fade (`0 -> 1` in 150ms)
 *   on the cached Hero photo (`fadeDuration={0}`), with zero zoom, bounce, or sheen flash.
 * - Status, Full INR Price (+115ms) and Title (+130ms) cross-fade directly over matching
 *   shimmer bars in 140ms — finishing ahead of the lower lazy shimmer.
 * - Ultra-minimal 34px Brand Rose arc (48px frosted halo, zero icon/text) floats neatly
 *   centered over the 4-Metric Bento Specs shimmer cells (~45px below Title).
 */
export const PropertyFluidLoader = React.memo<PropertyFluidLoaderProps>(
  ({ property, onBack, isFadingOut = false }) => {
    const insets = useSafeAreaInsets();
    const { width: windowWidth } = useWindowDimensions();
    const sweepWidth = Math.max(windowWidth, 320);

    const topInset = insets.top > 0 ? insets.top : 12;
    const footerBottomPad = Math.max(insets.bottom, 12) + 6;

    const heroOpacity = useSharedValue(0);
    const priceOpacity = useSharedValue(0);
    const titleOpacity = useSharedValue(0);

    const shimmerProgress = useSharedValue(0);
    const orbitAngle = useSharedValue(0);
    const spinnerScale = useSharedValue(0.86);
    const spinnerOpacity = useSharedValue(0);

    useEffect(() => {
      shimmerProgress.value = withRepeat(
        withTiming(1, { duration: 650, easing: Easing.inOut(Easing.ease) }),
        -1,
        false
      );
      orbitAngle.value = withRepeat(
        withTiming(360, { duration: 620, easing: Easing.linear }),
        -1,
        false
      );

      let cancelled = false;
      const rafId = requestAnimationFrame(() => {
        if (cancelled) return;

        // Pure opacity cross-fade on Hero photo (80ms delay -> 150ms fade, zero zoom/bounce/sheen)
        heroOpacity.value = withDelay(
          80,
          withTiming(1, {
            duration: 150,
            easing: Easing.out(Easing.cubic),
          })
        );

        // Status + Full INR Price cross-fade (115ms delay -> 140ms fade, faster than lower shimmer)
        priceOpacity.value = withDelay(
          115,
          withTiming(1, {
            duration: 140,
            easing: Easing.out(Easing.cubic),
          })
        );

        // Title cross-fade (130ms delay -> 140ms fade)
        titleOpacity.value = withDelay(
          130,
          withTiming(1, {
            duration: 140,
            easing: Easing.out(Easing.cubic),
          })
        );
      });

      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
        cancelAnimation(heroOpacity);
        cancelAnimation(priceOpacity);
        cancelAnimation(titleOpacity);
        cancelAnimation(shimmerProgress);
        cancelAnimation(orbitAngle);
        cancelAnimation(spinnerScale);
        cancelAnimation(spinnerOpacity);
      };
    }, [
      heroOpacity,
      priceOpacity,
      titleOpacity,
      shimmerProgress,
      orbitAngle,
      spinnerScale,
      spinnerOpacity,
    ]);

    useEffect(() => {
      if (isFadingOut) {
        spinnerScale.value = withTiming(0.82, {
          duration: 140,
          easing: Easing.out(Easing.cubic),
        });
        spinnerOpacity.value = withTiming(0, {
          duration: 140,
          easing: Easing.out(Easing.cubic),
        });
      } else {
        spinnerScale.value = withTiming(1, {
          duration: 120,
          easing: Easing.out(Easing.cubic),
        });
        spinnerOpacity.value = withTiming(1, {
          duration: 120,
          easing: Easing.out(Easing.cubic),
        });
      }
    }, [isFadingOut, spinnerScale, spinnerOpacity]);

    const heroRevealStyle = useAnimatedStyle(() => ({
      opacity: heroOpacity.value,
    }));

    const priceRevealStyle = useAnimatedStyle(() => ({
      opacity: priceOpacity.value,
    }));

    const pricePlaceholderStyle = useAnimatedStyle(() => ({
      opacity: 1 - priceOpacity.value,
    }));

    const titleRevealStyle = useAnimatedStyle(() => ({
      opacity: titleOpacity.value,
    }));

    const titlePlaceholderStyle = useAnimatedStyle(() => ({
      opacity: 1 - titleOpacity.value,
    }));

    const shimmerStyle = useAnimatedStyle(() => ({
      transform: [
        {
          translateX: interpolate(
            shimmerProgress.value,
            [0, 1],
            [-sweepWidth * 0.7, sweepWidth * 1.15]
          ),
        },
      ],
    }));

    const orbitStyle = useAnimatedStyle(() => ({
      transform: [{ rotate: `${orbitAngle.value}deg` }],
    }));

    const spinnerContainerStyle = useAnimatedStyle(() => ({
      opacity: spinnerOpacity.value,
      transform: [{ scale: spinnerScale.value }],
    }));

    const preview = useMemo(() => {
      const heroPhotoUrl =
        property?.property_media?.[0]?.url ||
        property?.imageUrl ||
        property?.thumbnailUrl ||
        null;
      const hasProperty = Boolean(property);
      const isRent = property?.list_type === 'RENT';
      const listType: 'RENT' | 'SALE' = isRent ? 'RENT' : 'SALE';
      const price = property?.price || (isRent ? 185000 : 42500000);

      return {
        heroPhotoUrl,
        hasProperty,
        isRent,
        priceFormatted: formatINRFull(price, listType),
        title: property?.title || 'Sea-Facing Luxury Sky Residence',
        propType: property?.prop_type || 'APARTMENT',
        isVerified: property?.isVerified !== false,
      };
    }, [property]);

    return (
      <View
        style={styles.root}
        accessibilityElementsHidden={!onBack}
        importantForAccessibility={onBack ? 'auto' : 'no-hide-descendants'}
      >
        {/* 1. Top 320px Hero Canvas: Brief Shimmer -> Pure Opacity Cross-Fade */}
        <View style={styles.heroContainer}>
          {/* Continuous 650ms shimmer behind the hero photo (serves cold links too) */}
          <Animated.View
            pointerEvents="none"
            style={[styles.shimmerBand, { width: sweepWidth * 0.64 }, shimmerStyle]}
          >
            <LinearGradient
              colors={SHIMMER_COLORS}
              start={{ x: 0, y: 0.4 }}
              end={{ x: 1, y: 0.6 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          {preview.heroPhotoUrl && (
            <Animated.View style={[StyleSheet.absoluteFill, heroRevealStyle]}>
              <Image
                source={{ uri: preview.heroPhotoUrl }}
                fadeDuration={0}
                style={styles.heroImage}
                resizeMode="cover"
              />
              <LinearGradient
                colors={['rgba(15, 23, 42, 0.56)', 'rgba(15, 23, 42, 0.16)', 'rgba(15, 23, 42, 0)']}
                locations={[0, 0.55, 1]}
                style={styles.topScrim}
                pointerEvents="none"
              />
              <LinearGradient
                colors={['rgba(15, 23, 42, 0)', 'rgba(15, 23, 42, 0.24)', 'rgba(15, 23, 42, 0.64)']}
                locations={[0, 0.5, 1]}
                style={styles.bottomScrim}
                pointerEvents="none"
              />
            </Animated.View>
          )}

          {/* Top Floating Nav Bar aligned 1:1 with PropertyStickyNavBar */}
          <View
            pointerEvents="box-none"
            style={[styles.stickyNavBar, { paddingTop: topInset, height: topInset + 54 }]}
          >
            <View style={styles.navBarInner} pointerEvents="box-none">
              {onBack ? (
                <View style={styles.navButtonFrame}>
                  <TouchableOpacity
                    onPress={onBack}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={styles.touchableButton}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                  >
                    <Ionicons name="chevron-back" size={22} color="#0f172a" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.ghostCircle} />
              )}

              <View style={styles.navRightActions} pointerEvents="none">
                <View style={styles.ghostCircle} />
                <View style={styles.ghostCircle} />
              </View>
            </View>
          </View>
        </View>

        {/* 2. Top Overview Block: Shimmer-to-Real Cross-Fade on Status, Full INR Price & Title */}
        <View style={styles.topOverviewBlock}>
          {preview.hasProperty ? (
            <>
              <View style={styles.crossfadeSlot}>
                <Animated.View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, styles.placeholderClip, pricePlaceholderStyle]}
                >
                  <View style={styles.placeholderStatusRow}>
                    <View style={styles.statusPillGroup}>
                      <View style={[styles.blockBase, styles.coldStatusPill]} />
                      <View style={[styles.blockBase, styles.coldTypePill]} />
                    </View>
                    <View style={[styles.blockBase, styles.coldReraPill]} />
                  </View>
                  <View style={[styles.blockBase, styles.coldPriceBar]} />
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.shimmerBand, { width: sweepWidth * 0.64 }, shimmerStyle]}
                  >
                    <LinearGradient
                      colors={SHIMMER_COLORS}
                      start={{ x: 0, y: 0.4 }}
                      end={{ x: 1, y: 0.6 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </Animated.View>
                </Animated.View>

                <Animated.View style={priceRevealStyle}>
                  <View style={styles.statusRow}>
                    <View style={styles.statusPillGroup}>
                      <View
                        style={[
                          styles.statusBadge,
                          preview.isRent ? styles.statusBadgeRent : styles.statusBadgeSale,
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: preview.isRent ? '#059669' : '#e11d48' },
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: preview.isRent ? '#065f46' : '#9f1239' },
                          ]}
                        >
                          {preview.isRent ? 'For Rent' : 'For Sale'}
                        </Text>
                      </View>

                      {preview.propType ? (
                        <View style={styles.propTypePill}>
                          <Text style={styles.propTypePillText}>
                            {preview.propType.replace('_', ' ')}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {preview.isVerified && (
                      <View style={styles.reraVerifiedBadge}>
                        <Ionicons name="shield-checkmark" size={13} color="#059669" />
                        <Text style={styles.reraVerifiedText}>RERA Verified</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.price}>{preview.priceFormatted}</Text>
                </Animated.View>
              </View>

              {/* Shimmering Est. Monthly spacer aligned 1:1 with live estPaymentRow */}
              <View style={styles.estShimmerWrap}>
                <View style={[styles.blockBase, styles.estBar]} />
                <Animated.View
                  pointerEvents="none"
                  style={[styles.shimmerBand, { width: sweepWidth * 0.64 }, shimmerStyle]}
                >
                  <LinearGradient
                    colors={SHIMMER_COLORS}
                    start={{ x: 0, y: 0.4 }}
                    end={{ x: 1, y: 0.6 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              </View>

              <View style={styles.crossfadeSlot}>
                <Animated.View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, styles.placeholderClip, titlePlaceholderStyle]}
                >
                  <View style={[styles.blockBase, styles.titlePlaceholderBar]} />
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.shimmerBand, { width: sweepWidth * 0.64 }, shimmerStyle]}
                  >
                    <LinearGradient
                      colors={SHIMMER_COLORS}
                      start={{ x: 0, y: 0.4 }}
                      end={{ x: 1, y: 0.6 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </Animated.View>
                </Animated.View>

                <Animated.View style={titleRevealStyle}>
                  <Text style={styles.title}>{preview.title}</Text>
                </Animated.View>
              </View>
            </>
          ) : (
            <View style={styles.coldTopBlock}>
              <View style={styles.coldStatusRow}>
                <View style={[styles.blockBase, styles.coldStatusPill]} />
                <View style={[styles.blockBase, styles.coldTypePill]} />
              </View>
              <View style={[styles.blockBase, styles.coldPriceBar]} />
              <View style={[styles.blockBase, styles.estBar]} />
              <View style={[styles.blockBase, styles.coldTitleWide]} />
              <View style={[styles.blockBase, styles.coldTitleShort]} />
              <Animated.View
                pointerEvents="none"
                style={[styles.shimmerBand, { width: sweepWidth * 0.64 }, shimmerStyle]}
              >
                <LinearGradient
                  colors={SHIMMER_COLORS}
                  start={{ x: 0, y: 0.4 }}
                  end={{ x: 1, y: 0.6 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            </View>
          )}
        </View>

        {/* 3. Lower Shimmering Specs / Bento / Media Zone + Bento-Anchored Brand Rose Arc */}
        <View style={styles.shimmerBody} pointerEvents="none">
          <View style={[styles.lowerShimmerLayer, { paddingBottom: 72 + footerBottomPad }]}>
            <View style={styles.lowerOverviewPad}>
              <View style={[styles.blockBase, styles.addressBar]} />
              <View style={styles.bentoRow}>
                {[0, 1, 2, 3].map((idx) => (
                  <View key={idx} style={[styles.blockBase, styles.bentoCell]} />
                ))}
              </View>
              <View style={styles.factsRow}>
                <View style={[styles.blockBase, styles.factChipMedium]} />
                <View style={[styles.blockBase, styles.factChipWide]} />
                <View style={[styles.blockBase, styles.factChipShort]} />
              </View>
            </View>

            <View style={styles.sectionBandDivider} />

            <View style={styles.belowPreviewWrap}>
              <View style={[styles.blockBase, styles.belowTitleBar]} />
              <View style={[styles.blockBase, styles.segmentedBar]} />
              <View style={[styles.blockBase, styles.belowTileBar]} />
            </View>

            {/* Brisk 650ms liquid diagonal shimmer wave across lower specs & media */}
            <Animated.View
              pointerEvents="none"
              style={[styles.shimmerBand, { width: sweepWidth * 0.64 }, shimmerStyle]}
            >
              <LinearGradient
                colors={SHIMMER_COLORS}
                start={{ x: 0, y: 0.4 }}
                end={{ x: 1, y: 0.6 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </View>

          {/* Ultra-Minimal 34px Brand Rose Arc centered directly over Bento Specs (~45px below Title) */}
          <View style={styles.bentoArcSlot} pointerEvents="none">
            <Animated.View style={[styles.arcHalo, spinnerContainerStyle]}>
              <View style={styles.arcSvgBox}>
                <Svg width={34} height={34}>
                  <Circle
                    cx={17}
                    cy={17}
                    r={13.5}
                    stroke="#ffe4e6"
                    strokeWidth={2.5}
                    fill="none"
                  />
                </Svg>
                <Animated.View style={[StyleSheet.absoluteFill, orbitStyle]}>
                  <Svg width={34} height={34}>
                    <Circle
                      cx={17}
                      cy={17}
                      r={13.5}
                      stroke="#e11d48"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeDasharray="28 57"
                      fill="none"
                    />
                  </Svg>
                </Animated.View>
              </View>
            </Animated.View>
          </View>
        </View>

        {/* 4. Exact Pinned Docked Footer */}
        <PropertyDockedFooter footerBottomPad={footerBottomPad} />
      </View>
    );
  }
);

PropertyFluidLoader.displayName = 'PropertyFluidLoader';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  heroContainer: {
    width: '100%',
    height: HERO_HEIGHT,
    backgroundColor: '#e2e8f0',
    position: 'relative',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: HERO_HEIGHT,
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 112,
  },
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 92,
  },
  shimmerBand: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
  arcHalo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(225, 29, 72, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },
  arcSvgBox: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  stickyNavBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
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
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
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
  ghostCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  topOverviewBlock: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  crossfadeSlot: {
    position: 'relative',
  },
  placeholderClip: {
    overflow: 'hidden',
  },
  placeholderStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  coldReraPill: {
    width: 92,
    height: 24,
    borderRadius: 12,
  },
  titlePlaceholderBar: {
    width: '86%',
    height: 22,
    borderRadius: 6,
    marginTop: 2,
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
  estShimmerWrap: {
    position: 'relative',
    overflow: 'hidden',
    marginTop: 4,
    marginBottom: 12,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 27,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  coldTopBlock: {
    position: 'relative',
    overflow: 'hidden',
  },
  coldStatusRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  coldStatusPill: {
    width: 78,
    height: 24,
    borderRadius: 12,
  },
  coldTypePill: {
    width: 88,
    height: 24,
    borderRadius: 12,
  },
  coldPriceBar: {
    width: '56%',
    height: 32,
    borderRadius: 8,
    marginBottom: 4,
  },
  coldTitleWide: {
    width: '90%',
    height: 20,
    borderRadius: 6,
    marginBottom: 6,
  },
  coldTitleShort: {
    width: '62%',
    height: 20,
    borderRadius: 6,
    marginBottom: 8,
  },
  shimmerBody: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  lowerShimmerLayer: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  bentoArcSlot: {
    position: 'absolute',
    top: 31, // exact height of addressBar (15) + marginBottom (16)
    left: 0,
    right: 0,
    height: 68, // exact height of bentoCell / bentoRow
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 25,
  },
  lowerOverviewPad: {
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  blockBase: {
    backgroundColor: '#e2e8f0',
  },
  estBar: {
    width: '58%',
    height: 26,
    borderRadius: 10,
  },
  addressBar: {
    width: '72%',
    height: 15,
    borderRadius: 5,
    marginBottom: 16,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  bentoCell: {
    flex: 1,
    height: 68,
    borderRadius: 14,
  },
  factsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  factChipMedium: {
    width: 90,
    height: 28,
    borderRadius: 10,
  },
  factChipWide: {
    width: 112,
    height: 28,
    borderRadius: 10,
  },
  factChipShort: {
    width: 78,
    height: 28,
    borderRadius: 10,
  },
  sectionBandDivider: {
    height: 8,
    backgroundColor: '#f1f5f9',
  },
  belowPreviewWrap: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  belowTitleBar: {
    width: '54%',
    height: 20,
    borderRadius: 6,
    marginBottom: 14,
  },
  segmentedBar: {
    width: '100%',
    height: 42,
    borderRadius: 14,
    marginBottom: 14,
  },
  belowTileBar: {
    width: '100%',
    height: 160,
    borderRadius: 14,
  },
});

export default PropertyFluidLoader;
