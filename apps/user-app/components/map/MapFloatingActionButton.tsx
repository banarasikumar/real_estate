import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SPRINGS, TIMINGS } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface MapFloatingActionButtonProps {
  onPress: () => void;
  active?: boolean;
  showActiveDot?: boolean;
  /** Increment this number to launch an expanding radar sonar ring behind the button. */
  rippleTrigger?: number;
  rippleColor?: string;
  size?: number;
  accessibilityLabel: string;
  accessibilityHint?: string;
  children: React.ReactNode;
}

const DEFAULT_BUTTON_SIZE = 46;
const BUTTON_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

/**
 * Sculpted floating circular map control with UI-thread spring press physics,
 * sonar ripple ring, and breathing active status dot.
 */
const MapFloatingActionButtonComponent: React.FC<MapFloatingActionButtonProps> = ({
  onPress,
  active = false,
  showActiveDot = false,
  rippleTrigger = 0,
  rippleColor,
  size = DEFAULT_BUTTON_SIZE,
  accessibilityLabel,
  accessibilityHint,
  children,
}) => {
  const { colors, isDark } = useAppTheme();

  const pressScale = useSharedValue(1);
  const rippleScale = useSharedValue(1);
  const rippleOpacity = useSharedValue(0);
  const dotScale = useSharedValue(1);

  useEffect(() => {
    return () => {
      cancelAnimation(pressScale);
      cancelAnimation(rippleScale);
      cancelAnimation(rippleOpacity);
      cancelAnimation(dotScale);
    };
  }, [pressScale, rippleScale, rippleOpacity, dotScale]);

  useEffect(() => {
    if (rippleTrigger <= 0) return;
    cancelAnimation(rippleScale);
    cancelAnimation(rippleOpacity);
    rippleScale.value = 0.96;
    rippleOpacity.value = 0.42;
    rippleScale.value = withTiming(1.62, {
      duration: 440,
      easing: Easing.out(Easing.cubic),
    });
    rippleOpacity.value = withTiming(0, {
      duration: 440,
      easing: Easing.out(Easing.cubic),
    });
  }, [rippleTrigger, rippleScale, rippleOpacity]);

  useEffect(() => {
    if (showActiveDot) {
      dotScale.value = withRepeat(
        withSequence(
          withTiming(1.16, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else {
      cancelAnimation(dotScale);
      dotScale.value = 1;
    }
  }, [showActiveDot, dotScale]);

  const handleConfirmedPress = useCallback(() => {
    triggerSelectionHaptic();
    onPress();
  }, [onPress]);

  const tapGesture = useMemo(() => {
    return Gesture.Tap()
      .maxDistance(10)
      .maxDuration(60000)
      .shouldCancelWhenOutside(true)
      .hitSlop(BUTTON_HIT_SLOP)
      .onBegin(() => {
        'worklet';
        pressScale.value = withTiming(0.89, {
          duration: TIMINGS.micro,
          easing: Easing.out(Easing.quad),
        });
      })
      .onEnd((_event, success) => {
        'worklet';
        pressScale.value = withSpring(1, SPRINGS.iosButtonPress);
        if (success) {
          runOnJS(handleConfirmedPress)();
        }
      })
      .onFinalize((_event, success) => {
        'worklet';
        if (!success) {
          pressScale.value = withSpring(1, SPRINGS.iosButtonPress);
        }
      });
  }, [pressScale, handleConfirmedPress]);

  const pressAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const rippleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: rippleOpacity.value,
    transform: [{ scale: rippleScale.value }],
  }));

  const dotAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: dotScale.value }],
  }));

  const radius = size / 2;
  const surfaceShadowStyle = isDark
    ? {
        backgroundColor: '#1B252A',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.14)',
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.38,
        shadowRadius: 14,
        elevation: 7,
      }
    : {
        backgroundColor: '#FFFFFF',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: 'rgba(15, 23, 42, 0.08)',
        shadowColor: '#0E1417',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.13,
        shadowRadius: 12,
        elevation: 6,
      };

  return (
    <View style={[styles.root, { width: size, height: size }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.rippleRing,
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderColor: rippleColor || colors.brandPrimary,
          },
          rippleAnimatedStyle,
        ]}
      />

      <GestureDetector gesture={tapGesture}>
        <Animated.View
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={accessibilityHint}
          accessibilityState={{ selected: active }}
          style={[
            styles.circleButton,
            {
              width: size,
              height: size,
              borderRadius: radius,
            },
            surfaceShadowStyle,
            pressAnimatedStyle,
          ]}
        >
          {children}
          {showActiveDot && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.activeDot,
                {
                  backgroundColor: '#E8B86D',
                  borderColor: colors.surface,
                },
                dotAnimatedStyle,
              ]}
            />
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

export const MapFloatingActionButton = React.memo(MapFloatingActionButtonComponent);
MapFloatingActionButton.displayName = 'MapFloatingActionButton';

const styles = StyleSheet.create({
  root: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  rippleRing: {
    position: 'absolute',
    borderWidth: 2,
    backgroundColor: 'transparent',
  },
  circleButton: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  activeDot: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.8,
  },
});

export default MapFloatingActionButton;
