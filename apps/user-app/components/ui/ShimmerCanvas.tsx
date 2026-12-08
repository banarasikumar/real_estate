import React, { useEffect } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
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
import { useAppTheme } from '../../theme/ThemeProvider';

const LIGHT_SHIMMER_COLORS = [
  'rgba(250, 249, 246, 0)',
  'rgba(255, 255, 255, 0.78)',
  'rgba(250, 249, 246, 0)',
] as const;

const DARK_SHIMMER_COLORS = [
  'rgba(18, 17, 16, 0)',
  'rgba(255, 255, 255, 0.08)',
  'rgba(18, 17, 16, 0)',
] as const;

export interface SkeletonBlockProps {
  width: DimensionValue;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonBlock: React.FC<SkeletonBlockProps> = ({
  width,
  height,
  borderRadius = 8,
  style,
}) => {
  const { isDark } = useAppTheme();
  return (
    <View
      style={[
        { width, height, borderRadius, backgroundColor: isDark ? '#26231F' : '#E7E5E0' },
        style,
      ]}
    />
  );
};

export interface ShimmerCanvasProps {
  respectTopInset?: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Single-sweep diagonal shimmer engine (<2ms mount) shared by per-tab skeletons.
 */
const ShimmerCanvasComponent: React.FC<ShimmerCanvasProps> = ({
  respectTopInset = false,
  children,
  style,
}) => {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const sweepWidth = Math.max(windowWidth, 320);
  const shimmerProgress = useSharedValue(0);

  useEffect(() => {
    shimmerProgress.value = withRepeat(
      withTiming(1, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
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
        {
          backgroundColor: colors.canvas,
          paddingTop: respectTopInset ? insets.top + 12 : 12,
        },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {children}

      <Animated.View
        pointerEvents="none"
        style={[styles.shimmerBand, { width: sweepWidth * 0.55 }, shimmerStyle]}
      >
        <LinearGradient
          colors={isDark ? DARK_SHIMMER_COLORS : LIGHT_SHIMMER_COLORS}
          start={{ x: 0, y: 0.4 }}
          end={{ x: 1, y: 0.6 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
};

export const ShimmerCanvas = React.memo(ShimmerCanvasComponent);
ShimmerCanvas.displayName = 'ShimmerCanvas';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  shimmerBand: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
});

export default ShimmerCanvas;
