import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { RADII, SPRINGS, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface SegmentedOption {
  key: string;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  count?: number;
}

export interface AnimatedSegmentedControlProps {
  options: readonly SegmentedOption[];
  selectedKey: string;
  onSelect: (key: string) => void;
  scrollProgress?: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
}

const TRACK_PADDING = 4;

/**
 * Pure UI-thread Reanimated segmented control with measured spring pill glide.
 */
const AnimatedSegmentedControlComponent: React.FC<AnimatedSegmentedControlProps> = ({
  options,
  selectedKey,
  onSelect,
  scrollProgress,
  style,
}) => {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const [trackWidth, setTrackWidth] = useState(0);
  const pillX = useSharedValue(0);
  const segmentWidthSV = useSharedValue(0);
  const hasInitializedRef = useRef(false);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.key === selectedKey)
  );
  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2);
  const segmentWidth = options.length > 0 ? innerWidth / options.length : 0;

  useEffect(() => {
    segmentWidthSV.value = segmentWidth;
  }, [segmentWidth, segmentWidthSV]);

  useEffect(() => {
    return () => {
      cancelAnimation(pillX);
      cancelAnimation(segmentWidthSV);
    };
  }, [pillX, segmentWidthSV]);

  useEffect(() => {
    if (scrollProgress || segmentWidth <= 0) return;
    const targetX = selectedIndex * segmentWidth;
    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;
      pillX.value = targetX;
    } else {
      pillX.value = withSpring(targetX, SPRINGS.snappy);
    }
  }, [selectedIndex, segmentWidth, pillX, scrollProgress]);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    setTrackWidth((prev) => (Math.abs(prev - nextWidth) > 0.5 ? nextWidth : prev));
  }, []);

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: scrollProgress
          ? scrollProgress.value * segmentWidthSV.value
          : pillX.value,
      },
    ],
  }));

  const handlePress = useCallback(
    (key: string) => {
      if (key === selectedKey) return;
      triggerSelectionHaptic();
      onSelect(key);
    },
    [selectedKey, onSelect]
  );

  return (
    <View
      onLayout={handleLayout}
      accessibilityRole="tablist"
      style={[styles.track, style]}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activePill,
            { width: segmentWidth },
            pillAnimatedStyle,
          ]}
        />
      )}

      {options.map((opt) => {
        const isActive = opt.key === selectedKey;
        return (
          <TouchableOpacity
            key={opt.key}
            style={styles.segmentButton}
            activeOpacity={0.85}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => handlePress(opt.key)}
          >
            {opt.icon ? (
              <Ionicons
                name={opt.icon}
                size={14}
                color={isActive ? colors.inkPrimary : colors.inkMuted}
                style={styles.icon}
              />
            ) : null}
            <Text
              numberOfLines={1}
              style={[styles.label, isActive && styles.labelActive]}
            >
              {opt.label}
            </Text>
            {typeof opt.count === 'number' && (
              <View style={[styles.countPill, isActive && styles.countPillActive]}>
                <Text
                  style={[styles.countText, isActive && styles.countTextActive]}
                >
                  {opt.count}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export const AnimatedSegmentedControl = React.memo(AnimatedSegmentedControlComponent);
AnimatedSegmentedControl.displayName = 'AnimatedSegmentedControl';

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    track: {
      width: '100%',
      flexDirection: 'row',
      backgroundColor: colors.surfaceSubtle,
      borderRadius: RADII.segmented,
      padding: TRACK_PADDING,
      position: 'relative',
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    activePill: {
      position: 'absolute',
      top: TRACK_PADDING,
      bottom: TRACK_PADDING,
      left: TRACK_PADDING,
      backgroundColor: colors.surface,
      borderRadius: RADII.segmented - 3,
      ...shadows.floating,
      shadowOpacity: isDark ? 0.24 : 0.06,
      shadowRadius: 6,
      elevation: 2,
    },
    segmentButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 9,
      paddingHorizontal: 6,
      zIndex: 2,
    },
    icon: {
      marginRight: 5,
    },
    label: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkMuted,
      flexShrink: 1,
    },
    labelActive: {
      color: colors.inkPrimary,
      fontWeight: '700',
    },
    countPill: {
      marginLeft: 6,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 26, 27, 0.07)',
      paddingHorizontal: 6,
      paddingVertical: 1.5,
      borderRadius: RADII.pill,
    },
    countPillActive: {
      backgroundColor: colors.brandSoft,
    },
    countText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.inkMuted,
    },
    countTextActive: {
      color: colors.brandPrimary,
    },
  });

export default AnimatedSegmentedControl;
