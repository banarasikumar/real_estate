import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { formatINRFull } from '../../utils/currency';
import { HERO_HEIGHT } from './PropertyHeroParallaxCarousel';
import { PropertyDockedFooter } from './PropertyOptimisticSnapshot';

export interface PropertyHybridHeroLoaderProps {
  property?: Record<string, any> | null;
  onBack?: () => void;
  isFadingOut?: boolean;
}

/**
 * Hybrid Hero + Frosted Brand Rose Pill Loader (Option 4):
 * - Displays the tapped listing's cached hero photo under a soft veil with a
 *   centered Frosted Dark Brand Rose spinner pill ("Loading details") and live Back button.
 * - Shows exact 1:1 aligned live status badges, INR price, and listing title above
 *   calm breathing spec placeholders and the shared PropertyDockedFooter.
 */
export const PropertyHybridHeroLoader = React.memo<PropertyHybridHeroLoaderProps>(
  ({ property, onBack, isFadingOut = false }) => {
    const insets = useSafeAreaInsets();
    const topInset = insets.top > 0 ? insets.top : 12;
    const footerBottomPad = Math.max(insets.bottom, 12) + 6;

    const orbitAngle = useSharedValue(0);
    const pulse = useSharedValue(1);
    const pillScale = useSharedValue(1);

    useEffect(() => {
      orbitAngle.value = withRepeat(
        withTiming(360, { duration: 850, easing: Easing.linear }),
        -1,
        false
      );
      pulse.value = withRepeat(
        withTiming(0.52, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
      return () => {
        cancelAnimation(orbitAngle);
        cancelAnimation(pulse);
        cancelAnimation(pillScale);
      };
    }, [orbitAngle, pulse, pillScale]);

    useEffect(() => {
      if (isFadingOut) {
        pillScale.value = withTiming(0.92, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        });
      } else {
        pillScale.value = 1;
      }
    }, [isFadingOut, pillScale]);

    const orbitStyle = useAnimatedStyle(() => ({
      transform: [{ rotate: `${orbitAngle.value}deg` }],
    }));

    const pulseStyle = useAnimatedStyle(() => ({
      opacity: pulse.value,
    }));

    const pillExitStyle = useAnimatedStyle(() => ({
      transform: [{ scale: pillScale.value }],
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
      const priceFormatted = formatINRFull(price, listType);
      const title = property?.title || 'Sea-Facing Luxury Sky Residence';
      const propType = property?.prop_type || 'APARTMENT';
      const isVerified = property?.isVerified !== false;

      return {
        heroPhotoUrl,
        hasProperty,
        isRent,
        priceFormatted,
        title,
        propType,
        isVerified,
      };
    }, [property]);

    return (
      <View
        style={styles.root}
        accessibilityElementsHidden={!onBack}
        importantForAccessibility={onBack ? 'auto' : 'no-hide-descendants'}
      >
        {/* 1. Top 320px Hero Area */}
        <View
          style={[
            styles.heroContainer,
            { backgroundColor: preview.heroPhotoUrl ? '#0f172a' : '#f1f5f9' },
          ]}
        >
          {preview.heroPhotoUrl ? (
            <>
              <Image
                source={{ uri: preview.heroPhotoUrl }}
                style={styles.heroImage}
                resizeMode="cover"
              />
              <View style={[StyleSheet.absoluteFill, styles.heroVeil]} pointerEvents="none" />
            </>
          ) : (
            <Animated.View style={[StyleSheet.absoluteFill, styles.heroPulseFill, pulseStyle]} />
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
                    activeOpacity={0.72}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                  >
                    <Ionicons name="chevron-back" size={22} color="#0f172a" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View />
              )}

              <View style={styles.navRightActions} pointerEvents="none">
                <View style={styles.ghostCircle} />
                <View style={styles.ghostCircle} />
              </View>
            </View>
          </View>

          {/* Centered Frosted Dark Brand Rose Pill */}
          <View style={[StyleSheet.absoluteFill, styles.centeredPillWrap]} pointerEvents="none">
            <Animated.View style={[styles.frostedPill, pillExitStyle]}>
              <View style={styles.orbitalWrap}>
                <Svg width={22} height={22}>
                  <Circle
                    cx={11}
                    cy={11}
                    r={8.5}
                    stroke="rgba(255, 228, 230, 0.28)"
                    strokeWidth={2.2}
                    fill="none"
                  />
                </Svg>
                <Animated.View style={[StyleSheet.absoluteFill, orbitStyle]}>
                  <Svg width={22} height={22}>
                    <Circle
                      cx={11}
                      cy={11}
                      r={8.5}
                      stroke="#f43f5e"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeDasharray="18 36"
                      fill="none"
                    />
                  </Svg>
                </Animated.View>
              </View>
              <Text style={styles.pillText}>Loading details</Text>
            </Animated.View>
          </View>
        </View>

        {/* 2. Overview Area aligned 1:1 with PropertyOverviewHeader */}
        <View style={styles.overviewBlock}>
          {preview.hasProperty ? (
            <>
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

              <Animated.View style={[styles.blockBase, styles.estBar, pulseStyle]} />

              <Text style={styles.title}>{preview.title}</Text>

              <Animated.View style={pulseStyle}>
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
              </Animated.View>
            </>
          ) : (
            <Animated.View style={pulseStyle}>
              <View style={styles.coldStatusRow}>
                <View style={[styles.blockBase, styles.coldStatusPill]} />
                <View style={[styles.blockBase, styles.coldTypePill]} />
              </View>
              <View style={[styles.blockBase, styles.coldPriceBar]} />
              <View style={[styles.blockBase, styles.estBar]} />
              <View style={[styles.blockBase, styles.coldTitleWide]} />
              <View style={[styles.blockBase, styles.coldTitleShort]} />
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
            </Animated.View>
          )}
        </View>

        <View style={styles.sectionBandDivider} />

        {/* 3. Below-Fold Preview Placeholder */}
        <Animated.View style={[styles.belowPreviewWrap, pulseStyle]}>
          <View style={[styles.blockBase, styles.belowTitleBar]} />
          <View style={[styles.blockBase, styles.belowTileBar]} />
        </Animated.View>

        {/* 4. Shared Docked 2-Button Footer */}
        <PropertyDockedFooter footerBottomPad={footerBottomPad} />
      </View>
    );
  }
);

PropertyHybridHeroLoader.displayName = 'PropertyHybridHeroLoader';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  heroContainer: {
    width: '100%',
    height: HERO_HEIGHT,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: HERO_HEIGHT,
  },
  heroVeil: {
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
  },
  heroPulseFill: {
    backgroundColor: '#e2e8f0',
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
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
  },
  centeredPillWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  frostedPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.74)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 6,
  },
  orbitalWrap: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pillText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.1,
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
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 27,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  blockBase: {
    backgroundColor: '#e2e8f0',
  },
  estBar: {
    width: '58%',
    height: 24,
    borderRadius: 10,
    marginTop: 4,
    marginBottom: 12,
  },
  addressBar: {
    width: '70%',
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
    marginBottom: 10,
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
  belowTileBar: {
    width: '100%',
    height: 160,
    borderRadius: 14,
  },
});

export default PropertyHybridHeroLoader;
