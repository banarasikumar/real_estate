import React, { useEffect } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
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
  'rgba(248, 250, 252, 0)',
  'rgba(255, 255, 255, 0.72)',
  'rgba(248, 250, 252, 0)',
] as const;

export interface TabLoadingSkeletonProps {
  /** Adds top safe-area inset padding (true for tabs with headerShown: false). */
  respectTopInset?: boolean;
}

/**
 * Single-layer smooth diagonal shimmer skeleton (<2ms mount) shown while
 * transitioning into a lazily visited tab screen.
 */
export const TabLoadingSkeleton = React.memo<TabLoadingSkeletonProps>(
  ({ respectTopInset = false }) => {
    const insets = useSafeAreaInsets();
    const { width: windowWidth } = useWindowDimensions();
    const sweepWidth = Math.max(windowWidth, 320);

    const shimmerProgress = useSharedValue(0);

    useEffect(() => {
      shimmerProgress.value = withRepeat(
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        -1,
        false
      );

      return () => {
        cancelAnimation(shimmerProgress);
      };
    }, [shimmerProgress]);

    const shimmerStyle = useAnimatedStyle(() => ({
      transform: [
        {
          translateX: interpolate(
            shimmerProgress.value,
            [0, 1],
            [-sweepWidth * 0.65, sweepWidth * 1.15]
          ),
        },
      ],
    }));

    return (
      <View
        style={[
          styles.container,
          { paddingTop: respectTopInset ? insets.top + 14 : 16 },
        ]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {respectTopInset && (
          <View style={styles.headerRow}>
            <View>
              <View style={[styles.blockBase, styles.headerOverline]} />
              <View style={[styles.blockBase, styles.headerTitle]} />
            </View>
            <View style={[styles.blockBase, styles.headerChip]} />
          </View>
        )}

        <View style={styles.pillStrip}>
          <View style={[styles.blockBase, styles.pillShort]} />
          <View style={[styles.blockBase, styles.pillMedium]} />
          <View style={[styles.blockBase, styles.pillNarrow]} />
        </View>

        <View style={styles.heroCardWrap}>
          <View style={[styles.blockBase, styles.heroBlock]} />
          <View style={[styles.blockBase, styles.heroTitleBar]} />
          <View style={[styles.blockBase, styles.heroSubtitleBar]} />
        </View>

        <View style={styles.secondaryList}>
          {[0, 1].map((idx) => (
            <View key={idx} style={styles.secondaryCard}>
              <View style={[styles.blockBase, styles.secondaryThumb]} />
              <View style={styles.secondaryLines}>
                <View style={[styles.blockBase, styles.secondaryLinePrimary]} />
                <View style={[styles.blockBase, styles.secondaryLineSecondary]} />
                <View style={[styles.blockBase, styles.secondaryLineTertiary]} />
              </View>
            </View>
          ))}
        </View>

        <Animated.View
          pointerEvents="none"
          style={[styles.shimmerBand, { width: sweepWidth * 0.55 }, shimmerStyle]}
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

TabLoadingSkeleton.displayName = 'TabLoadingSkeleton';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    overflow: 'hidden',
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  headerOverline: {
    width: 108,
    height: 11,
    borderRadius: 6,
    marginBottom: 8,
  },
  headerTitle: {
    width: 190,
    height: 26,
    borderRadius: 8,
  },
  headerChip: {
    width: 78,
    height: 30,
    borderRadius: 15,
  },
  pillStrip: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  pillShort: {
    width: 84,
    height: 32,
    borderRadius: 16,
  },
  pillMedium: {
    width: 96,
    height: 32,
    borderRadius: 16,
  },
  pillNarrow: {
    width: 76,
    height: 32,
    borderRadius: 16,
  },
  heroCardWrap: {
    marginBottom: 20,
  },
  heroBlock: {
    width: '100%',
    height: 190,
    borderRadius: 18,
    marginBottom: 12,
  },
  heroTitleBar: {
    width: '72%',
    height: 16,
    borderRadius: 6,
    marginBottom: 8,
  },
  heroSubtitleBar: {
    width: '48%',
    height: 12,
    borderRadius: 6,
  },
  secondaryList: {
    gap: 12,
  },
  secondaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  secondaryThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    marginRight: 12,
  },
  secondaryLines: {
    flex: 1,
    gap: 8,
  },
  secondaryLinePrimary: {
    width: '78%',
    height: 14,
    borderRadius: 6,
  },
  secondaryLineSecondary: {
    width: '54%',
    height: 11,
    borderRadius: 5,
  },
  secondaryLineTertiary: {
    width: '36%',
    height: 11,
    borderRadius: 5,
  },
});

export default TabLoadingSkeleton;
