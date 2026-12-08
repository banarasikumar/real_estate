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
import { useAppTheme } from '../../theme/ThemeProvider';
import { formatINRCompact, formatINRFull } from '../../utils/currency';
import { HERO_HEIGHT } from './PropertyHeroParallaxCarousel';
import { PropertyDockedFooter } from './PropertyOptimisticSnapshot';

export interface PropertyFluidLoaderProps {
  property?: Record<string, any> | null;
  onBack?: () => void;
  isFadingOut?: boolean;
}

export const PropertyFluidLoader = React.memo<PropertyFluidLoaderProps>(
  ({ property, onBack, isFadingOut = false }) => {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { width: windowWidth } = useWindowDimensions();
    const sweepWidth = Math.max(windowWidth, 320);

    const shimmerColors: readonly [string, string, string] = isDark
      ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.09)', 'rgba(255,255,255,0)']
      : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.88)', 'rgba(255,255,255,0)'];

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

        heroOpacity.value = withDelay(
          80,
          withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) })
        );
        priceOpacity.value = withDelay(
          115,
          withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) })
        );
        titleOpacity.value = withDelay(
          130,
          withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) })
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
        compactPrice: formatINRCompact(price, listType),
        title: property?.title || 'Sea-Facing Luxury Sky Residence',
        propType: property?.prop_type || 'APARTMENT',
        isVerified: property?.isVerified !== false,
      };
    }, [property]);

    return (
      <View
        style={[styles.root, { backgroundColor: colors.surface }]}
        accessibilityElementsHidden={!onBack}
        importantForAccessibility={onBack ? 'auto' : 'no-hide-descendants'}
      >
        {/* 1. Hero Canvas */}
        <View style={[styles.heroContainer, { backgroundColor: colors.surfaceSubtle }]}>
          <Animated.View
            pointerEvents="none"
            style={[styles.shimmerBand, { width: sweepWidth * 0.64 }, shimmerStyle]}
          >
            <LinearGradient
              colors={shimmerColors}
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
                colors={['rgba(28, 25, 23, 0.56)', 'rgba(28, 25, 23, 0.14)', 'rgba(28, 25, 23, 0)']}
                locations={[0, 0.55, 1]}
                style={styles.topScrim}
                pointerEvents="none"
              />
              <LinearGradient
                colors={['rgba(28, 25, 23, 0)', 'rgba(28, 25, 23, 0.28)', 'rgba(28, 25, 23, 0.72)']}
                locations={[0, 0.45, 1]}
                style={styles.bottomScrim}
                pointerEvents="none"
              />
            </Animated.View>
          )}

          {/* Top Floating Nav */}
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
                    <Ionicons name="chevron-back" size={22} color="#1C1917" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.ghostCircle} />
              )}

              <View style={styles.navRightActions} pointerEvents="none">
                <View style={styles.ghostPill} />
                <View style={styles.ghostCircle} />
              </View>
            </View>
          </View>
        </View>

        {/* 2. Overlapping Rounded Sheet */}
        <View style={[styles.topOverviewBlock, { backgroundColor: colors.surface }]}>
          <View style={styles.sheetHandleRow}>
            <View style={[styles.sheetHandle, { backgroundColor: colors.borderHairline }]} />
          </View>

          {preview.hasProperty ? (
            <>
              <View style={styles.crossfadeSlot}>
                <Animated.View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, styles.placeholderClip, pricePlaceholderStyle]}
                >
                  <View style={styles.placeholderStatusRow}>
                    <View style={styles.statusPillGroup}>
                      <View style={[styles.coldStatusPill, { backgroundColor: colors.surfaceSubtle }]} />
                      <View style={[styles.coldTypePill, { backgroundColor: colors.surfaceSubtle }]} />
                    </View>
                    <View style={[styles.coldReraPill, { backgroundColor: colors.surfaceSubtle }]} />
                  </View>
                  <View style={[styles.coldPriceBar, { backgroundColor: colors.surfaceSubtle }]} />
                </Animated.View>

                <Animated.View style={priceRevealStyle}>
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
                          {preview.isRent ? 'For Rent' : 'For Sale'}
                        </Text>
                      </View>

                      {preview.propType ? (
                        <View style={[styles.propTypePill, { backgroundColor: colors.surfaceSubtle }]}>
                          <Text style={[styles.propTypePillText, { color: colors.inkSecondary }]}>
                            {preview.propType.replace('_', ' ')}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {preview.isVerified && (
                      <View
                        style={[
                          styles.reraVerifiedBadge,
                          {
                            backgroundColor: colors.brandSoft,
                            borderColor: colors.brandBorder,
                          },
                        ]}
                      >
                        <Ionicons name="shield-checkmark" size={12} color={colors.brandPrimary} />
                        <Text style={[styles.reraVerifiedText, { color: colors.brandPrimary }]}>
                          RERA Verified
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text style={[styles.price, { color: colors.inkPrimary }]}>
                    {preview.priceFormatted}
                  </Text>
                </Animated.View>
              </View>

              <View style={styles.estShimmerWrap}>
                <View style={[styles.estBar, { backgroundColor: colors.surfaceSubtle }]} />
              </View>

              <View style={styles.crossfadeSlot}>
                <Animated.View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, styles.placeholderClip, titlePlaceholderStyle]}
                >
                  <View style={[styles.titlePlaceholderBar, { backgroundColor: colors.surfaceSubtle }]} />
                </Animated.View>

                <Animated.View style={titleRevealStyle}>
                  <Text style={[styles.title, { color: colors.inkPrimary }]}>{preview.title}</Text>
                </Animated.View>
              </View>
            </>
          ) : (
            <View style={styles.coldTopBlock}>
              <View style={styles.coldStatusRow}>
                <View style={[styles.coldStatusPill, { backgroundColor: colors.surfaceSubtle }]} />
                <View style={[styles.coldTypePill, { backgroundColor: colors.surfaceSubtle }]} />
              </View>
              <View style={[styles.coldPriceBar, { backgroundColor: colors.surfaceSubtle }]} />
              <View style={[styles.estBar, { backgroundColor: colors.surfaceSubtle, marginTop: 8 }]} />
              <View style={[styles.coldTitleWide, { backgroundColor: colors.surfaceSubtle, marginTop: 10 }]} />
              <View style={[styles.coldTitleShort, { backgroundColor: colors.surfaceSubtle }]} />
            </View>
          )}
        </View>

        {/* 3. Lower Shimmer + Imperial Emerald Arc */}
        <View style={[styles.shimmerBody, { backgroundColor: colors.surface }]} pointerEvents="none">
          <View style={[styles.lowerShimmerLayer, { paddingBottom: 72 + footerBottomPad }]}>
            <View style={styles.lowerOverviewPad}>
              <View style={[styles.addressBar, { backgroundColor: colors.surfaceSubtle }]} />
              <View style={styles.bentoRow}>
                {[0, 1, 2, 3].map((idx) => (
                  <View key={idx} style={[styles.bentoCell, { backgroundColor: colors.surfaceSubtle }]} />
                ))}
              </View>
            </View>

            <View style={[styles.hairlineDivider, { backgroundColor: colors.borderHairline }]} />

            <View style={styles.belowPreviewWrap}>
              <View style={[styles.belowTitleBar, { backgroundColor: colors.surfaceSubtle }]} />
              <View style={[styles.belowTileBar, { backgroundColor: colors.surfaceSubtle }]} />
            </View>

            <Animated.View
              pointerEvents="none"
              style={[styles.shimmerBand, { width: sweepWidth * 0.64 }, shimmerStyle]}
            >
              <LinearGradient
                colors={shimmerColors}
                start={{ x: 0, y: 0.4 }}
                end={{ x: 1, y: 0.6 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </View>

          <View style={styles.bentoArcSlot} pointerEvents="none">
            <Animated.View
              style={[
                styles.arcHalo,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.brandBorder,
                },
                spinnerContainerStyle,
              ]}
            >
              <View style={styles.arcSvgBox}>
                <View style={[styles.arcTrack, { borderColor: colors.brandSoft }]} />
                <Animated.View style={[StyleSheet.absoluteFill, orbitStyle]}>
                  <Svg width={34} height={34}>
                    <Circle
                      cx={17}
                      cy={17}
                      r={13.5}
                      stroke={colors.brandPrimary}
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

        <PropertyDockedFooter
          footerBottomPad={footerBottomPad}
          priceCompact={preview.hasProperty ? preview.compactPrice : undefined}
          isRent={preview.isRent}
        />
      </View>
    );
  }
);

PropertyFluidLoader.displayName = 'PropertyFluidLoader';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  heroContainer: {
    width: '100%',
    height: HERO_HEIGHT,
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
    height: 116,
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
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1C1917',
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
  arcTrack: {
    width: 29.5,
    height: 29.5,
    borderRadius: 14.75,
    borderWidth: 2.5,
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
  ghostPill: {
    width: 76,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  ghostCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  topOverviewBlock: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 20,
    paddingTop: 10,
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
    borderRadius: 999,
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
  price: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.7,
    fontVariant: ['tabular-nums'],
  },
  estShimmerWrap: {
    position: 'relative',
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 12,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 27,
    letterSpacing: -0.35,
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
    borderRadius: 999,
  },
  coldTypePill: {
    width: 88,
    height: 24,
    borderRadius: 999,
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
  },
  lowerShimmerLayer: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  bentoArcSlot: {
    position: 'absolute',
    top: 30,
    left: 0,
    right: 0,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 25,
  },
  lowerOverviewPad: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  estBar: {
    width: '56%',
    height: 22,
    borderRadius: 8,
  },
  addressBar: {
    width: '74%',
    height: 14,
    borderRadius: 5,
    marginBottom: 16,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bentoCell: {
    flex: 1,
    height: 62,
    borderRadius: 14,
  },
  hairlineDivider: {
    height: 1,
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
  belowTileBar: {
    width: '100%',
    height: 160,
    borderRadius: 16,
  },
});

export default PropertyFluidLoader;
