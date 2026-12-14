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
import { SPRINGS } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface SpringHeartButtonProps {
  isSaved: boolean;
  onToggle: () => void;
  onLongPress?: () => void;
  variant?: 'glass' | 'surface';
  size?: number;
  accessibilityLabel?: string;
}

/**
 * UI-thread Reanimated favorite toggle with spring burst and Heart Active halo ring.
 */
const SpringHeartButtonComponent: React.FC<SpringHeartButtonProps> = ({
  isSaved,
  onToggle,
  onLongPress,
  variant = 'glass',
  size = 36,
  accessibilityLabel,
}) => {
  const { colors, isDark } = useAppTheme();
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

  const handleLongPress = useCallback(
    (e: any) => {
      if (!onLongPress) return;
      e?.stopPropagation?.();
      triggerSelectionHaptic();
      onLongPress();
    },
    [onLongPress]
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
      ? colors.heartActive
      : colors.glassDark
    : isSaved
      ? isDark
        ? 'rgba(244, 63, 94, 0.18)'
        : 'rgba(225, 29, 72, 0.10)'
      : colors.surfaceSubtle;

  const containerBorder = isGlass
    ? isSaved
      ? colors.heartActive
      : colors.glassDarkBorder
    : isSaved
      ? isDark
        ? 'rgba(244, 63, 94, 0.42)'
        : 'rgba(225, 29, 72, 0.28)'
      : colors.borderHairline;

  const iconColor = isGlass
    ? '#FFFFFF'
    : isSaved
      ? colors.heartActive
      : colors.inkSecondary;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      onLongPress={onLongPress ? handleLongPress : undefined}
      delayLongPress={300}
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
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: colors.heartActive,
            backgroundColor: isDark
              ? 'rgba(244, 63, 94, 0.18)'
              : 'rgba(225, 29, 72, 0.14)',
          },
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
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});

export default SpringHeartButton;
