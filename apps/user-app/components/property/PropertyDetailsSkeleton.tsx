import React, { useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  type ViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const SHIMMER_COLORS = [
  'rgba(255, 255, 255, 0)',
  'rgba(255, 255, 255, 0.90)',
  'rgba(255, 255, 255, 0)',
] as const;

function useDiagonalShimmerStyle(sweepWidth: number) {
  const shimmerProgress = useSharedValue(0);

  useEffect(() => {
    shimmerProgress.value = withRepeat(
      withTiming(1, { duration: 650, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );
    return () => {
      cancelAnimation(shimmerProgress);
    };
  }, [shimmerProgress]);

  return useAnimatedStyle(() => ({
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
}

function useCalmPulseStyle() {
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.86, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    return () => {
      cancelAnimation(pulse);
    };
  }, [pulse]);

  return useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));
}

export interface FadeInSectionProps {
  children: React.ReactNode;
  duration?: number;
  translateYOffset?: number;
  onLayout?: ViewProps['onLayout'];
}

/**
 * Cleanly fades lazily mounted below-the-fold sections in on the GPU thread
 * so chunks transition naturally without abrupt pops or jumpy vertical slides.
 */
export const FadeInSection = React.memo<FadeInSectionProps>(
  ({ children, duration = 160, translateYOffset = 0, onLayout }) => {
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(translateYOffset);

    useEffect(() => {
      opacity.value = withTiming(1, {
        duration,
        easing: Easing.out(Easing.cubic),
      });
      if (translateYOffset !== 0) {
        translateY.value = withTiming(0, {
          duration,
          easing: Easing.out(Easing.cubic),
        });
      }
      return () => {
        cancelAnimation(opacity);
        cancelAnimation(translateY);
      };
    }, [opacity, translateY, duration, translateYOffset]);

    const animatedStyle = useAnimatedStyle(() =>
      translateYOffset === 0
        ? { opacity: opacity.value }
        : {
            opacity: opacity.value,
            transform: [{ translateY: translateY.value }],
          }
    );

    return (
      <Animated.View onLayout={onLayout} style={animatedStyle}>
        {children}
      </Animated.View>
    );
  }
);

FadeInSection.displayName = 'FadeInSection';

export interface PropertyDetailsFullSkeletonProps {
  onBack?: () => void;
}

/**
 * Calm breathing placeholder layout reserved for cold deep links when no
 * cached preview photo or price exists on Frame 1.
 */
export const PropertyDetailsFullSkeleton = React.memo<PropertyDetailsFullSkeletonProps>(
  ({ onBack }) => {
    const insets = useSafeAreaInsets();
    const pulseStyle = useCalmPulseStyle();

    const topInset = insets.top > 0 ? insets.top : 12;
    const footerBottomPad = Math.max(insets.bottom, 12) + 6;

    return (
      <View
        style={styles.fullRoot}
        accessibilityElementsHidden={!onBack}
        importantForAccessibility={onBack ? 'auto' : 'no-hide-descendants'}
      >
        {/* Hero Placeholder */}
        <View style={styles.heroSkeleton}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.heroPulseFill, pulseStyle]} />
          {onBack && (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[styles.backButton, { top: topInset + 6 }]}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={22} color="#0f172a" />
            </TouchableOpacity>
          )}
          <Animated.View
            style={[styles.rightGhostActions, { top: topInset + 6 }, pulseStyle]}
            pointerEvents="none"
          >
            <View style={styles.ghostActionCircle} />
            <View style={styles.ghostActionCircle} />
          </Animated.View>
        </View>

        {/* Overview Placeholder */}
        <Animated.View style={[styles.overviewWrap, pulseStyle]}>
          <View style={styles.statusRow}>
            <View style={[styles.blockBase, styles.statusPill]} />
            <View style={[styles.blockBase, styles.typePill]} />
          </View>

          <View style={[styles.blockBase, styles.priceBar]} />
          <View style={[styles.blockBase, styles.estPill]} />
          <View style={[styles.blockBase, styles.titleBarWide]} />
          <View style={[styles.blockBase, styles.titleBarShort]} />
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

        <View style={styles.bandDivider} />

        {/* Below-Fold Preview Placeholder */}
        <Animated.View style={[styles.belowSectionWrap, pulseStyle]}>
          <View style={[styles.blockBase, styles.sectionTitleBar]} />
          <View style={[styles.blockBase, styles.segmentedBar]} />
          <View style={[styles.blockBase, styles.mediaHeroTile]} />
        </Animated.View>

        {/* Docked 2-Button Footer Placeholder */}
        <View style={[styles.dockedFooterSkeleton, { paddingBottom: footerBottomPad }]}>
          <Animated.View style={[styles.blockBase, styles.footerSecondaryBtn, pulseStyle]} />
          <Animated.View style={[styles.blockBase, styles.footerPrimaryBtn, pulseStyle]} />
        </View>
      </View>
    );
  }
);

PropertyDetailsFullSkeleton.displayName = 'PropertyDetailsFullSkeleton';

/**
 * Brisk liquid diagonal shimmer placeholder shown below the overview divider
 * while Media, Description, Calculator, and Neighborhood sections mount quietly.
 */
export const PropertyBelowFoldSkeleton = React.memo(function PropertyBelowFoldSkeleton() {
  const { width: windowWidth } = useWindowDimensions();
  const sweepWidth = Math.max(windowWidth, 320);
  const shimmerStyle = useDiagonalShimmerStyle(sweepWidth);

  return (
    <View
      style={styles.belowRoot}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.belowSectionWrap}>
        <View style={[styles.blockBase, styles.sectionTitleBar]} />
        <View style={[styles.blockBase, styles.segmentedBar]} />
        <View style={[styles.blockBase, styles.mediaHeroTile]} />

        <View style={styles.mosaicRow}>
          <View style={[styles.blockBase, styles.mosaicHalf]} />
          <View style={[styles.blockBase, styles.mosaicHalf]} />
        </View>
      </View>

      <View style={styles.bandDivider} />

      <View style={styles.belowSectionWrap}>
        <View style={[styles.blockBase, styles.sectionTitleBar]} />
        <View style={[styles.blockBase, styles.descLine1]} />
        <View style={[styles.blockBase, styles.descLine2]} />
        <View style={[styles.blockBase, styles.descLine3]} />
      </View>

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
  );
});

PropertyBelowFoldSkeleton.displayName = 'PropertyBelowFoldSkeleton';

/**
 * Brisk liquid diagonal shimmer placeholder below Section 4 while Stage 2
 * (calculator, neighborhood scores, and representative card) finishes mounting.
 */
export const PropertySecondaryBelowFoldSkeleton = React.memo(
  function PropertySecondaryBelowFoldSkeleton() {
    const { width: windowWidth } = useWindowDimensions();
    const sweepWidth = Math.max(windowWidth, 320);
    const shimmerStyle = useDiagonalShimmerStyle(sweepWidth);

    return (
      <View
        style={styles.belowRoot}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.belowSectionWrap}>
          <View style={[styles.blockBase, styles.sectionTitleBar]} />
          <View style={[styles.blockBase, styles.calculatorPlaceholder]} />
        </View>
        <View style={styles.bandDivider} />
        <View style={styles.belowSectionWrap}>
          <View style={[styles.blockBase, styles.sectionTitleBar]} />
          <View style={[styles.blockBase, styles.descLine1]} />
          <View style={[styles.blockBase, styles.descLine2]} />
        </View>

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
    );
  }
);

PropertySecondaryBelowFoldSkeleton.displayName = 'PropertySecondaryBelowFoldSkeleton';

const styles = StyleSheet.create({
  fullRoot: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  belowRoot: {
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    position: 'relative',
  },
  shimmerBand: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  blockBase: {
    backgroundColor: '#e2e8f0',
  },
  heroSkeleton: {
    width: '100%',
    height: 320,
    backgroundColor: '#f1f5f9',
    position: 'relative',
  },
  heroPulseFill: {
    backgroundColor: '#e2e8f0',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightGhostActions: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ghostActionCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
  },
  overviewWrap: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  statusPill: {
    width: 78,
    height: 24,
    borderRadius: 12,
  },
  typePill: {
    width: 88,
    height: 24,
    borderRadius: 12,
  },
  priceBar: {
    width: '56%',
    height: 32,
    borderRadius: 8,
    marginBottom: 10,
  },
  estPill: {
    width: '62%',
    height: 24,
    borderRadius: 10,
    marginBottom: 14,
  },
  titleBarWide: {
    width: '92%',
    height: 20,
    borderRadius: 6,
    marginBottom: 6,
  },
  titleBarShort: {
    width: '64%',
    height: 20,
    borderRadius: 6,
    marginBottom: 10,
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
  bandDivider: {
    height: 8,
    backgroundColor: '#f1f5f9',
  },
  belowSectionWrap: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  sectionTitleBar: {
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
  mediaHeroTile: {
    width: '100%',
    height: 196,
    borderRadius: 14,
    marginBottom: 10,
  },
  mosaicRow: {
    flexDirection: 'row',
    gap: 10,
  },
  mosaicHalf: {
    flex: 1,
    height: 120,
    borderRadius: 14,
  },
  descLine1: {
    width: '100%',
    height: 14,
    borderRadius: 5,
    marginBottom: 8,
  },
  descLine2: {
    width: '92%',
    height: 14,
    borderRadius: 5,
    marginBottom: 8,
  },
  descLine3: {
    width: '70%',
    height: 14,
    borderRadius: 5,
  },
  calculatorPlaceholder: {
    width: '100%',
    height: 124,
    borderRadius: 16,
  },
  dockedFooterSkeleton: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  footerSecondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
  },
  footerPrimaryBtn: {
    flex: 1.25,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#fecdd3',
  },
});

export default PropertyDetailsFullSkeleton;
