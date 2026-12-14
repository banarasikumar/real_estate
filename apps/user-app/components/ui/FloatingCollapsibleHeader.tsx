import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Extrapolation,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useAppTheme } from '../../theme/ThemeProvider';

const LIGHT_MIST_COLORS = [
  'rgba(250, 247, 242, 0.86)',
  'rgba(250, 247, 242, 0.50)',
  'rgba(250, 247, 242, 0.16)',
  'rgba(250, 247, 242, 0)',
] as const;

const DARK_MIST_COLORS = [
  'rgba(14, 20, 23, 0.88)',
  'rgba(14, 20, 23, 0.52)',
  'rgba(14, 20, 23, 0.16)',
  'rgba(14, 20, 23, 0)',
] as const;

const MIST_LOCATIONS = [0, 0.36, 0.72, 1] as const;

export const HEADER_EXPANDED_HEIGHT = 86;
export const HEADER_COLLAPSED_HEIGHT = 42;
export const HEADER_COLLAPSE_DISTANCE =
  HEADER_EXPANDED_HEIGHT - HEADER_COLLAPSED_HEIGHT; // 44
export const COLLAPSIBLE_BAR_HEIGHT = HEADER_COLLAPSED_HEIGHT;

export interface FloatingCollapsibleHeaderProps {
  scrollY: SharedValue<number>;
  /** Single title element that fluidly scales and translates into the compact bar. */
  title: string;
  /** Optional uppercase eyebrow above the expanded title; fades out on scroll. */
  eyebrow?: string;
  /** Optional subtext below the expanded title (used when eyebrow is omitted); fades out on scroll. */
  subtitle?: string;
  leftAction?: React.ReactNode;
  /** Single right action element that glides cleanly into the compact bar without duplication. */
  rightAction?: React.ReactNode;
  /** When true, rightAction fades out on scroll and disables touches once collapsed. */
  hideRightActionOnCollapse?: boolean;
  /** Optional handler when tapping the collapsed bar title area. */
  onPressCollapsed?: () => void;
  collapseDistance?: number;
}

/**
 * Single-Element Transform Morph Header:
 * Renders exactly ONE title and ONE rightAction element in a sticky overlay above scroll content.
 * As scrollY advances from 0 -> collapseDistance (44px), the backdrop glides up cleanly into a
 * 42px frosted/elevated bar while the single title shrinks left-anchored (30px -> 18px) and
 * the single rightAction glides into vertical alignment with zero duplicate elements.
 */
const FloatingCollapsibleHeaderComponent: React.FC<FloatingCollapsibleHeaderProps> = ({
  scrollY,
  title,
  eyebrow,
  subtitle,
  leftAction,
  rightAction,
  hideRightActionOnCollapse = false,
  onPressCollapsed,
  collapseDistance = HEADER_COLLAPSE_DISTANCE,
}) => {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const titleWidth = useSharedValue(0);
  const rightWidth = useSharedValue(0);
  const [rightActionInteractive, setRightActionInteractive] = useState(true);

  useEffect(() => {
    return () => {
      cancelAnimation(titleWidth);
      cancelAnimation(rightWidth);
    };
  }, [titleWidth, rightWidth]);

  const handleTitleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      titleWidth.value = e.nativeEvent.layout.width;
    },
    [titleWidth]
  );

  const handleRightLayout = useCallback(
    (e: LayoutChangeEvent) => {
      rightWidth.value = e.nativeEvent.layout.width;
    },
    [rightWidth]
  );

  const dist = Math.max(1, collapseDistance);
  const titleTop = insets.top + (eyebrow ? 29 : 20);
  const titleTargetDeltaY = eyebrow ? -26 : -17;
  const leftInset = leftAction ? 58 : 16;
  const titleMaxWidth = Math.max(160, windowWidth - leftInset - 116);

  useEffect(() => {
    if (!hideRightActionOnCollapse) {
      setRightActionInteractive(true);
    }
  }, [hideRightActionOnCollapse]);

  useAnimatedReaction(
    () => hideRightActionOnCollapse && scrollY.value > dist * 0.45,
    (collapsed, prevCollapsed) => {
      if (collapsed !== prevCollapsed) {
        runOnJS(setRightActionInteractive)(!collapsed);
      }
    },
    [hideRightActionOnCollapse, dist]
  );

  const backdropContainerStyle = useAnimatedStyle(() => {
    const translateY = interpolate(
      scrollY.value,
      [0, dist],
      [0, -dist],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateY }],
    };
  });

  const canvasBaseStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      scrollY.value,
      [6, dist],
      [1, 0],
      Extrapolation.CLAMP
    );
    return { opacity };
  });

  const frostedOverlayStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      scrollY.value,
      [6, dist],
      [0, 1],
      Extrapolation.CLAMP
    );
    return { opacity };
  });

  const eyebrowAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      scrollY.value,
      [0, dist * 0.6],
      [1, 0],
      Extrapolation.CLAMP
    );
    const translateY = interpolate(
      scrollY.value,
      [0, dist * 0.75],
      [0, -10],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const subtitleAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      scrollY.value,
      [0, dist * 0.55],
      [1, 0],
      Extrapolation.CLAMP
    );
    const translateY = interpolate(
      scrollY.value,
      [0, dist * 0.75],
      [0, -8],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const titleAnimatedStyle = useAnimatedStyle(() => {
    const scale = interpolate(
      scrollY.value,
      [0, dist],
      [1, 0.6],
      Extrapolation.CLAMP
    );
    const translateX = (-titleWidth.value * (1 - scale)) / 2;
    const translateY = interpolate(
      scrollY.value,
      [0, dist],
      [0, titleTargetDeltaY],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateX }, { translateY }, { scale }],
    };
  });

  const rightAnimatedStyle = useAnimatedStyle(() => {
    if (hideRightActionOnCollapse) {
      const opacity = interpolate(
        scrollY.value,
        [0, dist * 0.55],
        [1, 0],
        Extrapolation.CLAMP
      );
      const scale = interpolate(
        scrollY.value,
        [0, dist * 0.6],
        [1, 0.94],
        Extrapolation.CLAMP
      );
      const translateX = (rightWidth.value * (1 - scale)) / 2;
      const translateY = interpolate(
        scrollY.value,
        [0, dist * 0.7],
        [0, -10],
        Extrapolation.CLAMP
      );
      return {
        opacity,
        transform: [{ translateX }, { translateY }, { scale }],
      };
    }

    const scale = interpolate(
      scrollY.value,
      [0, dist],
      [1, 0.88],
      Extrapolation.CLAMP
    );
    const translateX = (rightWidth.value * (1 - scale)) / 2;
    const translateY = interpolate(
      scrollY.value,
      [0, dist],
      [0, titleTargetDeltaY],
      Extrapolation.CLAMP
    );
    return {
      opacity: 1,
      transform: [{ translateX }, { translateY }, { scale }],
    };
  });

  const leftActionAnimatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(
      scrollY.value,
      [0, dist],
      [0, titleTargetDeltaY],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateY }],
    };
  });

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { height: insets.top + HEADER_EXPANDED_HEIGHT },
      ]}
    >
      {/* Morphing Header Backdrop */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.backdropBox,
          { height: insets.top + HEADER_EXPANDED_HEIGHT },
          backdropContainerStyle,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.canvas },
            canvasBaseStyle,
          ]}
        />

        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.frostedLayer, frostedOverlayStyle]}
        >
          {Platform.OS === 'ios' ? (
            <>
              <BlurView
                intensity={72}
                tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: isDark
                      ? 'rgba(18, 17, 16, 0.68)'
                      : 'rgba(250, 249, 246, 0.66)',
                  },
                ]}
              />
            </>
          ) : (
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: isDark
                    ? 'rgba(18, 17, 16, 0.90)'
                    : 'rgba(250, 249, 246, 0.90)',
                },
              ]}
            />
          )}
          <LinearGradient
            pointerEvents="none"
            colors={isDark ? DARK_MIST_COLORS : LIGHT_MIST_COLORS}
            locations={MIST_LOCATIONS}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.mistSkirt}
          />
        </Animated.View>
      </Animated.View>

      {/* Optional Tap-to-Scroll-Top Zone over Compact Bar Title */}
      {onPressCollapsed ? (
        <Pressable
          onPress={onPressCollapsed}
          accessibilityRole="button"
          accessibilityLabel="Scroll to top"
          style={[
            styles.collapsedTapZone,
            {
              top: insets.top,
              left: leftAction ? 56 : 0,
              right: rightAction && !hideRightActionOnCollapse ? 112 : 16,
              height: HEADER_COLLAPSED_HEIGHT,
            },
          ]}
        />
      ) : null}

      {/* Optional Left Action (e.g. Back Pill) */}
      {leftAction ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.leftActionSlot, { top: titleTop }, leftActionAnimatedStyle]}
        >
          {leftAction}
        </Animated.View>
      ) : null}

      {/* Single Eyebrow */}
      {eyebrow ? (
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          style={[
            styles.eyebrowText,
            { top: insets.top + 11, left: leftInset, maxWidth: titleMaxWidth, color: colors.inkMuted },
            eyebrowAnimatedStyle,
          ]}
        >
          {eyebrow}
        </Animated.Text>
      ) : null}

      {/* Single Morphing Title */}
      <Animated.View
        pointerEvents="none"
        renderToHardwareTextureAndroid
        onLayout={handleTitleLayout}
        style={[
          styles.titleAnchor,
          { top: titleTop, left: leftInset, maxWidth: titleMaxWidth },
          titleAnimatedStyle,
        ]}
      >
        <Text style={[styles.largeTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
          {title}
        </Text>
      </Animated.View>

      {/* Optional Subtitle (when eyebrow is omitted) */}
      {subtitle && !eyebrow ? (
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          style={[
            styles.subtitleText,
            { top: insets.top + 58, left: leftInset, maxWidth: titleMaxWidth, color: colors.inkMuted },
            subtitleAnimatedStyle,
          ]}
        >
          {subtitle}
        </Animated.Text>
      ) : null}

      {/* Single Right Action */}
      {rightAction ? (
        <Animated.View
          pointerEvents={hideRightActionOnCollapse && !rightActionInteractive ? 'none' : 'box-none'}
          accessibilityElementsHidden={hideRightActionOnCollapse && !rightActionInteractive}
          importantForAccessibility={
            hideRightActionOnCollapse && !rightActionInteractive ? 'no-hide-descendants' : 'auto'
          }
          onLayout={handleRightLayout}
          style={[
            styles.rightActionAnchor,
            { top: titleTop },
            rightAnimatedStyle,
          ]}
        >
          {rightAction}
        </Animated.View>
      ) : null}
    </View>
  );
};

export const FloatingCollapsibleHeader = React.memo(FloatingCollapsibleHeaderComponent);
FloatingCollapsibleHeader.displayName = 'FloatingCollapsibleHeader';

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    overflow: 'visible',
  },
  backdropBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'visible',
  },
  frostedLayer: {
    overflow: 'visible',
  },
  mistSkirt: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -12,
    height: 12,
  },
  collapsedTapZone: {
    position: 'absolute',
    right: 112,
    zIndex: 5,
  },
  leftActionSlot: {
    position: 'absolute',
    left: 14,
    height: 36,
    justifyContent: 'center',
    zIndex: 10,
  },
  eyebrowText: {
    position: 'absolute',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    zIndex: 6,
  },
  titleAnchor: {
    position: 'absolute',
    zIndex: 6,
  },
  largeTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  subtitleText: {
    position: 'absolute',
    fontSize: 13,
    fontWeight: '500',
    zIndex: 6,
  },
  rightActionAnchor: {
    position: 'absolute',
    right: 16,
    height: 36,
    justifyContent: 'center',
    zIndex: 10,
  },
});

export default FloatingCollapsibleHeader;
