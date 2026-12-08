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
import { useAppTheme } from '../../theme/ThemeProvider';
import { HERO_HEIGHT } from './PropertyHeroParallaxCarousel';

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
      withTiming(0.84, { duration: 900, easing: Easing.inOut(Easing.ease) }),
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

export const PropertyDetailsFullSkeleton = React.memo<PropertyDetailsFullSkeletonProps>(
  ({ onBack }) => {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const pulseStyle = useCalmPulseStyle();

    const topInset = insets.top > 0 ? insets.top : 12;
    const footerBottomPad = Math.max(insets.bottom, 12) + 6;

    return (
      <View
        style={[styles.fullRoot, { backgroundColor: colors.surface }]}
        accessibilityElementsHidden={!onBack}
        importantForAccessibility={onBack ? 'auto' : 'no-hide-descendants'}
      >
        <View style={[styles.heroSkeleton, { backgroundColor: colors.surfaceSubtle }]}>
          <Animated.View
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.borderHairline }, pulseStyle]}
          />
          {onBack && (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[styles.backButton, { top: topInset + 6 }]}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={22} color="#1C1917" />
            </TouchableOpacity>
          )}
        </View>

        <Animated.View
          style={[styles.overviewWrap, { backgroundColor: colors.surface }, pulseStyle]}
        >
          <View style={styles.statusRow}>
            <View style={[styles.statusPill, { backgroundColor: colors.surfaceSubtle }]} />
            <View style={[styles.typePill, { backgroundColor: colors.surfaceSubtle }]} />
          </View>
          <View style={[styles.priceBar, { backgroundColor: colors.surfaceSubtle }]} />
          <View style={[styles.estPill, { backgroundColor: colors.surfaceSubtle }]} />
          <View style={[styles.titleBarWide, { backgroundColor: colors.surfaceSubtle }]} />
          <View style={[styles.titleBarShort, { backgroundColor: colors.surfaceSubtle }]} />
          <View style={styles.bentoRow}>
            {[0, 1, 2, 3].map((idx) => (
              <View
                key={idx}
                style={[styles.bentoCell, { backgroundColor: colors.surfaceSubtle }]}
              />
            ))}
          </View>
        </Animated.View>

        <View style={[styles.bandDivider, { backgroundColor: colors.borderHairline }]} />

        <View
          style={[
            styles.dockedFooterSkeleton,
            {
              paddingBottom: footerBottomPad,
              backgroundColor: colors.surface,
              borderTopColor: colors.borderHairline,
            },
          ]}
        >
          <Animated.View
            style={[styles.footerSecondaryBtn, { backgroundColor: colors.surfaceSubtle }, pulseStyle]}
          />
          <Animated.View
            style={[styles.footerPrimaryBtn, { backgroundColor: colors.brandSoft }, pulseStyle]}
          />
        </View>
      </View>
    );
  }
);

PropertyDetailsFullSkeleton.displayName = 'PropertyDetailsFullSkeleton';

export const PropertyBelowFoldSkeleton = React.memo(function PropertyBelowFoldSkeleton() {
  const { colors, isDark } = useAppTheme();
  const { width: windowWidth } = useWindowDimensions();
  const sweepWidth = Math.max(windowWidth, 320);
  const shimmerStyle = useDiagonalShimmerStyle(sweepWidth);

  const shimmerColors: readonly [string, string, string] = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.88)', 'rgba(255,255,255,0)'];

  return (
    <View
      style={[styles.belowRoot, { backgroundColor: colors.surface }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.belowSectionWrap}>
        <View style={[styles.sectionTitleBar, { backgroundColor: colors.surfaceSubtle }]} />
        <View style={[styles.mediaHeroTile, { backgroundColor: colors.surfaceSubtle }]} />
      </View>

      <View style={[styles.bandDivider, { backgroundColor: colors.borderHairline }]} />

      <View style={styles.belowSectionWrap}>
        <View style={[styles.sectionTitleBar, { backgroundColor: colors.surfaceSubtle }]} />
        <View style={[styles.descLine1, { backgroundColor: colors.surfaceSubtle }]} />
        <View style={[styles.descLine2, { backgroundColor: colors.surfaceSubtle }]} />
        <View style={[styles.descLine3, { backgroundColor: colors.surfaceSubtle }]} />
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
  );
});

PropertyBelowFoldSkeleton.displayName = 'PropertyBelowFoldSkeleton';

export const PropertySecondaryBelowFoldSkeleton = React.memo(
  function PropertySecondaryBelowFoldSkeleton() {
    const { colors, isDark } = useAppTheme();
    const { width: windowWidth } = useWindowDimensions();
    const sweepWidth = Math.max(windowWidth, 320);
    const shimmerStyle = useDiagonalShimmerStyle(sweepWidth);

    const shimmerColors: readonly [string, string, string] = isDark
      ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']
      : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.88)', 'rgba(255,255,255,0)'];

    return (
      <View
        style={[styles.belowRoot, { backgroundColor: colors.surface }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.belowSectionWrap}>
          <View style={[styles.sectionTitleBar, { backgroundColor: colors.surfaceSubtle }]} />
          <View style={[styles.calculatorPlaceholder, { backgroundColor: colors.surfaceSubtle }]} />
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
    );
  }
);

PropertySecondaryBelowFoldSkeleton.displayName = 'PropertySecondaryBelowFoldSkeleton';

const styles = StyleSheet.create({
  fullRoot: {
    flex: 1,
  },
  belowRoot: {
    overflow: 'hidden',
    position: 'relative',
  },
  shimmerBand: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  heroSkeleton: {
    width: '100%',
    height: HERO_HEIGHT,
    position: 'relative',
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
  overviewWrap: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 20,
    paddingTop: 22,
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
    borderRadius: 999,
  },
  typePill: {
    width: 88,
    height: 24,
    borderRadius: 999,
  },
  priceBar: {
    width: '56%',
    height: 32,
    borderRadius: 8,
    marginBottom: 10,
  },
  estPill: {
    width: '62%',
    height: 22,
    borderRadius: 8,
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
    marginBottom: 14,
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
  bandDivider: {
    height: 1,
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
  mediaHeroTile: {
    width: '100%',
    height: 164,
    borderRadius: 16,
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
    borderTopWidth: 1,
  },
  footerSecondaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
  },
  footerPrimaryBtn: {
    flex: 1.25,
    height: 46,
    borderRadius: 14,
  },
});

export default PropertyDetailsFullSkeleton;
