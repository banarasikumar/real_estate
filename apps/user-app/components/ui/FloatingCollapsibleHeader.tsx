import React, { useCallback, useEffect } from 'react';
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
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { COLORS } from '../../theme/tokens';

export const HEADER_EXPANDED_HEIGHT = 86;
export const HEADER_COLLAPSED_HEIGHT = 50;
export const HEADER_COLLAPSE_DISTANCE =
  HEADER_EXPANDED_HEIGHT - HEADER_COLLAPSED_HEIGHT; // 36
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
  /** Optional handler when tapping the collapsed bar title area (e.g. scroll to top). */
  onPressCollapsed?: () => void;
  collapseDistance?: number;
}

/**
 * Single-Element Transform Morph Header:
 * Renders exactly ONE title and ONE rightAction element in a sticky overlay above scroll content.
 * As scrollY advances from 0 -> collapseDistance (36px), the backdrop glides up cleanly into a
 * 50px frosted/elevated bar while the single title shrinks left-anchored (30px -> ~19px) and
 * the single rightAction glides into vertical alignment with zero duplicate elements.
 */
const FloatingCollapsibleHeaderComponent: React.FC<FloatingCollapsibleHeaderProps> = ({
  scrollY,
  title,
  eyebrow,
  subtitle,
  leftAction,
  rightAction,
  onPressCollapsed,
  collapseDistance = HEADER_COLLAPSE_DISTANCE,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const titleWidth = useSharedValue(0);
  const rightWidth = useSharedValue(0);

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
  const titleTargetDeltaY = eyebrow ? -22 : -13;
  const leftInset = leftAction ? 58 : 16;
  const titleMaxWidth = Math.max(160, windowWidth - leftInset - 124);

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
      [1, 0.633],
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
    const scale = interpolate(
      scrollY.value,
      [0, dist],
      [1, 0.92],
      Extrapolation.CLAMP
    );
    const translateX = (rightWidth.value * (1 - scale)) / 2;
    const translateY = interpolate(
      scrollY.value,
      [0, dist],
      [0, -15],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateX }, { translateY }, { scale }],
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
          style={[StyleSheet.absoluteFill, styles.canvasBase, canvasBaseStyle]}
        />

        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.frostedLayer, frostedOverlayStyle]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[
              'rgba(15, 23, 42, 0.06)',
              'rgba(15, 23, 42, 0.018)',
              'rgba(15, 23, 42, 0)',
            ]}
            locations={[0, 0.5, 1]}
            style={styles.ambientShadow}
          />
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.roundedSheet]}
          >
            {Platform.OS === 'ios' ? (
              <>
                <BlurView
                  intensity={88}
                  tint="systemChromeMaterialLight"
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.iosVeil]} />
              </>
            ) : (
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.androidVeil]} />
            )}
          </View>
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
              height: HEADER_COLLAPSED_HEIGHT,
            },
          ]}
        />
      ) : null}

      {/* Optional Left Action (e.g. Back Pill) */}
      {leftAction ? (
        <View
          pointerEvents="box-none"
          style={[styles.leftActionSlot, { top: insets.top + 5 }]}
        >
          {leftAction}
        </View>
      ) : null}

      {/* Single Eyebrow */}
      {eyebrow ? (
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          style={[
            styles.eyebrowText,
            { top: insets.top + 11, left: leftInset, maxWidth: titleMaxWidth },
            eyebrowAnimatedStyle,
          ]}
        >
          {eyebrow}
        </Animated.Text>
      ) : null}

      {/* Single Morphing Title */}
      <Animated.View
        pointerEvents="none"
        onLayout={handleTitleLayout}
        style={[
          styles.titleAnchor,
          { top: titleTop, left: leftInset, maxWidth: titleMaxWidth },
          titleAnimatedStyle,
        ]}
      >
        <Text style={styles.largeTitle} numberOfLines={1}>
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
            { top: insets.top + 58, left: leftInset, maxWidth: titleMaxWidth },
            subtitleAnimatedStyle,
          ]}
        >
          {subtitle}
        </Animated.Text>
      ) : null}

      {/* Single Right Action */}
      {rightAction ? (
        <Animated.View
          pointerEvents="box-none"
          onLayout={handleRightLayout}
          style={[
            styles.rightActionAnchor,
            { top: insets.top + 24 },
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
  },
  backdropBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  canvasBase: {
    backgroundColor: COLORS.canvas,
  },
  frostedLayer: {},
  ambientShadow: {
    position: 'absolute',
    bottom: -14,
    left: 0,
    right: 0,
    height: 28,
  },
  roundedSheet: {
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    ...(Platform.OS === 'android'
      ? {
          backgroundColor: '#ffffff',
          shadowColor: '#0f172a',
          elevation: 5,
        }
      : {
          shadowColor: '#0f172a',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.05,
          shadowRadius: 12,
        }),
  },
  iosVeil: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
  },
  androidVeil: {
    backgroundColor: '#ffffff',
  },
  collapsedTapZone: {
    position: 'absolute',
    right: 112,
    zIndex: 5,
  },
  leftActionSlot: {
    position: 'absolute',
    left: 12,
    height: 40,
    justifyContent: 'center',
    zIndex: 10,
  },
  eyebrowText: {
    position: 'absolute',
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkMuted,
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
    color: COLORS.inkPrimary,
    letterSpacing: -0.7,
  },
  subtitleText: {
    position: 'absolute',
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.inkMuted,
    zIndex: 6,
  },
  rightActionAnchor: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
  },
});

export default FloatingCollapsibleHeader;
