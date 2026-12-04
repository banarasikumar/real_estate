import React, { useCallback, useEffect, useMemo } from 'react';
import type { AccessibilityRole, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { TIMINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';

type HitSlop =
  | number
  | { top?: number; bottom?: number; left?: number; right?: number };

export interface TactilePressableProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  /** Delays press-down visual by 80ms so horizontal carousels & vertical scrolls show zero press flash. */
  swipeSafe?: boolean;
  scaleTo?: number;
  opacityTo?: number;
  haptic?: 'selection' | 'none';
  style?: StyleProp<ViewStyle>;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  hitSlop?: HitSlop;
}

/**
 * UI-thread Gesture.Tap() surface with critically-damped micro-dip and swipe-safe hold delay.
 */
const TactilePressableComponent: React.FC<TactilePressableProps> = ({
  children,
  onPress,
  disabled = false,
  swipeSafe = false,
  scaleTo = 0.98,
  opacityTo = 0.92,
  haptic = 'selection',
  style,
  accessibilityRole = 'button',
  accessibilityLabel,
  hitSlop,
}) => {
  const pressScale = useSharedValue(1);
  const pressOpacity = useSharedValue(1);

  useEffect(() => {
    return () => {
      cancelAnimation(pressScale);
      cancelAnimation(pressOpacity);
    };
  }, [pressScale, pressOpacity]);

  const handleTrigger = useCallback(() => {
    if (disabled) return;
    if (haptic === 'selection') {
      triggerSelectionHaptic();
    }
    onPress?.();
  }, [disabled, haptic, onPress]);

  const tapGesture = useMemo(() => {
    const gesture = Gesture.Tap()
      .enabled(!disabled)
      .maxDuration(60000)
      .maxDistance(10)
      .shouldCancelWhenOutside(true);

    if (hitSlop !== undefined) {
      gesture.hitSlop(hitSlop);
    }

    return gesture
      .onBegin(() => {
        'worklet';
        if (swipeSafe) {
          pressScale.value = withDelay(
            TIMINGS.swipeHoldDelay,
            withTiming(scaleTo, { duration: 85, easing: Easing.out(Easing.quad) })
          );
          pressOpacity.value = withDelay(
            TIMINGS.swipeHoldDelay,
            withTiming(opacityTo, { duration: 85, easing: Easing.out(Easing.quad) })
          );
        } else {
          pressScale.value = withTiming(scaleTo, {
            duration: TIMINGS.micro,
            easing: Easing.out(Easing.quad),
          });
          pressOpacity.value = withTiming(opacityTo, {
            duration: TIMINGS.micro,
            easing: Easing.out(Easing.quad),
          });
        }
      })
      .onEnd((_event, success) => {
        'worklet';
        cancelAnimation(pressScale);
        cancelAnimation(pressOpacity);

        if (pressScale.value < 0.995) {
          pressScale.value = withTiming(1, {
            duration: 110,
            easing: Easing.out(Easing.cubic),
          });
          pressOpacity.value = withTiming(1, {
            duration: 110,
            easing: Easing.out(Easing.cubic),
          });
        } else if (swipeSafe) {
          pressScale.value = withSequence(
            withTiming(scaleTo, { duration: 40, easing: Easing.out(Easing.quad) }),
            withTiming(1, { duration: 75, easing: Easing.out(Easing.cubic) })
          );
          pressOpacity.value = withSequence(
            withTiming(opacityTo, { duration: 40, easing: Easing.out(Easing.quad) }),
            withTiming(1, { duration: 75, easing: Easing.out(Easing.cubic) })
          );
        } else {
          pressScale.value = withTiming(1, { duration: 80 });
          pressOpacity.value = withTiming(1, { duration: 80 });
        }

        if (success) {
          runOnJS(handleTrigger)();
        }
      })
      .onFinalize((_event, success) => {
        'worklet';
        if (!success) {
          cancelAnimation(pressScale);
          cancelAnimation(pressOpacity);
          if (pressScale.value !== 1) {
            pressScale.value = withTiming(1, {
              duration: 90,
              easing: Easing.out(Easing.cubic),
            });
          }
          if (pressOpacity.value !== 1) {
            pressOpacity.value = withTiming(1, {
              duration: 90,
              easing: Easing.out(Easing.cubic),
            });
          }
        }
      });
  }, [
    disabled,
    hitSlop,
    swipeSafe,
    scaleTo,
    opacityTo,
    pressScale,
    pressOpacity,
    handleTrigger,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
    opacity: pressOpacity.value,
  }));

  return (
    <GestureDetector gesture={tapGesture}>
      <Animated.View
        accessible
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        style={[style, animatedStyle]}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
};

export const TactilePressable = React.memo(TactilePressableComponent);
TactilePressable.displayName = 'TactilePressable';

export default TactilePressable;
