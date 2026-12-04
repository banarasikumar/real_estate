import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { COLORS } from '../../theme/tokens';

export const COLLAPSIBLE_BAR_HEIGHT = 52;

export interface FloatingCollapsibleHeaderProps {
  scrollY: SharedValue<number>;
  title: string;
  subtitle?: string;
  leftAction?: React.ReactNode;
  rightAction?: React.ReactNode;
  collapseStart?: number;
  collapseEnd?: number;
}

/**
 * Scroll-linked sticky translucent bar that reveals smoothly as the in-flow
 * editorial large title scrolls beneath it.
 */
const FloatingCollapsibleHeaderComponent: React.FC<FloatingCollapsibleHeaderProps> = ({
  scrollY,
  title,
  subtitle,
  leftAction,
  rightAction,
  collapseStart = 24,
  collapseEnd = 64,
}) => {
  const insets = useSafeAreaInsets();

  const surfaceAnimatedStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      scrollY.value,
      [collapseStart, collapseEnd],
      [0, 1],
      Extrapolation.CLAMP
    );
    return { opacity: progress };
  });

  const titleAnimatedStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      scrollY.value,
      [collapseStart + 6, collapseEnd],
      [0, 1],
      Extrapolation.CLAMP
    );
    const translateY = interpolate(
      scrollY.value,
      [collapseStart + 6, collapseEnd],
      [6, 0],
      Extrapolation.CLAMP
    );
    return {
      opacity: progress,
      transform: [{ translateY }],
    };
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { paddingTop: insets.top }]}
    >
      {/* Translucent frosted / elevated sticky backdrop */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.backdropLayer, surfaceAnimatedStyle]}
      >
        {Platform.OS === 'ios' ? (
          <>
            <BlurView
              intensity={86}
              tint="systemChromeMaterialLight"
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.iosVeil]} />
          </>
        ) : (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.androidVeil]} />
        )}
        <View pointerEvents="none" style={styles.hairlineDivider} />
      </Animated.View>

      {/* Compact bar content row */}
      <View pointerEvents="box-none" style={styles.barRow}>
        <View style={styles.leftSlot}>{leftAction}</View>

        <Animated.View pointerEvents="none" style={[styles.centerSlot, titleAnimatedStyle]}>
          <Text style={styles.compactTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.compactSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </Animated.View>

        <View style={styles.rightSlot}>{rightAction}</View>
      </View>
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
  backdropLayer: {
    shadowColor: COLORS.inkPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: Platform.OS === 'ios' ? 0.05 : 0.08,
    shadowRadius: 8,
    elevation: Platform.OS === 'android' ? 4 : 0,
  },
  iosVeil: {
    backgroundColor: 'rgba(248, 250, 252, 0.78)',
  },
  androidVeil: {
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
  },
  hairlineDivider: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.borderHairline,
  },
  barRow: {
    height: COLLAPSIBLE_BAR_HEIGHT,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftSlot: {
    minWidth: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  compactTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.inkPrimary,
    letterSpacing: -0.25,
  },
  compactSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.inkMuted,
  },
  rightSlot: {
    minWidth: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});

export default FloatingCollapsibleHeader;
