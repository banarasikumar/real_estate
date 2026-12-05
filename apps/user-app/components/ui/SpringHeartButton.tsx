import React, { useCallback, useEffect } from 'react';
import { TouchableOpacity, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface SpringHeartButtonProps {
  isSaved: boolean;
  onToggle: () => void;
  variant?: 'glass' | 'surface';
  size?: number;
  accessibilityLabel?: string;
}

/**
 * UI-thread Reanimated favorite toggle with spring burst and Brand Rose halo ring.
 */
const SpringHeartButtonComponent: React.FC<SpringHeartButtonProps> = ({
  isSaved,
  onToggle,
  variant = 'glass',
  size = 36,
  accessibilityLabel,
}) => {
  const iconScale = useSharedValue(1);
  const haloScale = useSharedValue(0.85);
  const haloOpacity = useSharedValue(0);

  useEffect(() => {
    return () => {
      cancelAnimation(iconScale);
      cancelAnimation(haloScale);
      cancelAnimation(haloOpacity);
    };
  }, [iconScale, haloScale, haloOpacity]);

  const handlePress = useCallback(
    (e: any) => {
      e?.stopPropagation?.();
      triggerSelectionHaptic();

      iconScale.value = withSequence(
        withTiming(0.76, { duration: 75, easing: Easing.out(Easing.quad) }),
        withSpring(1.22, SPRINGS.heart),
        withSpring(1, SPRINGS.snappy)
      );

      if (!isSaved) {
        haloScale.value = 0.85;
        haloOpacity.value = 0.55;
        haloScale.value = withTiming(1.55, {
          duration: 320,
          easing: Easing.out(Easing.cubic),
        });
        haloOpacity.value = withTiming(0, {
          duration: 320,
          easing: Easing.out(Easing.cubic),
        });
      }

      onToggle();
    },
    [isSaved, onToggle, iconScale, haloScale, haloOpacity]
  );

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }));

  const haloAnimatedStyle = useAnimatedStyle(() => ({
    opacity: haloOpacity.value,
    transform: [{ scale: haloScale.value }],
  }));

  const isGlass = variant === 'glass';
  const containerBg = isGlass
    ? isSaved
      ? 'rgba(225, 29, 72, 0.92)'
      : 'rgba(15, 23, 42, 0.46)'
    : isSaved
      ? COLORS.brandRoseSoft
      : COLORS.surfaceSubtle;

  const containerBorder = isGlass
    ? isSaved
      ? '#fb7185'
      : 'rgba(255, 255, 255, 0.28)'
    : isSaved
      ? COLORS.brandRoseBorder
      : COLORS.borderLight;

  const iconColor = isGlass
    ? '#ffffff'
    : isSaved
      ? COLORS.brandRose
      : COLORS.inkSecondary;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityState={{ selected: isSaved }}
      accessibilityLabel={
        accessibilityLabel ?? (isSaved ? 'Remove from saved' : 'Save residence')
      }
      style={[
        styles.touchWrap,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.haloRing,
          { width: size, height: size, borderRadius: size / 2 },
          haloAnimatedStyle,
        ]}
      />
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: containerBg,
            borderColor: containerBorder,
          },
        ]}
      >
        <Animated.View style={iconAnimatedStyle}>
          <Ionicons
            name={isSaved ? 'heart' : 'heart-outline'}
            size={Math.round(size * 0.5)}
            color={iconColor}
          />
        </Animated.View>
      </View>
    </TouchableOpacity>
  );
};

export const SpringHeartButton = React.memo(SpringHeartButtonComponent);
SpringHeartButton.displayName = 'SpringHeartButton';

const styles = StyleSheet.create({
  touchWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  haloRing: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: COLORS.brandRose,
    backgroundColor: 'rgba(225, 29, 72, 0.14)',
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});

export default SpringHeartButton;
