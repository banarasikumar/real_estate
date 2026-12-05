import React, { useCallback, useEffect, useRef, useState } from 'react';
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
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS, SPRINGS } from '../../theme/tokens';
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
  style,
}) => {
  const [trackWidth, setTrackWidth] = useState(0);
  const pillX = useSharedValue(0);
  const hasInitializedRef = useRef(false);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.key === selectedKey)
  );
  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2);
  const segmentWidth = options.length > 0 ? innerWidth / options.length : 0;

  useEffect(() => {
    return () => {
      cancelAnimation(pillX);
    };
  }, [pillX]);

  useEffect(() => {
    if (segmentWidth <= 0) return;
    const targetX = selectedIndex * segmentWidth;
    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;
      pillX.value = targetX;
    } else {
      pillX.value = withSpring(targetX, SPRINGS.snappy);
    }
  }, [selectedIndex, segmentWidth, pillX]);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    setTrackWidth((prev) => (Math.abs(prev - nextWidth) > 0.5 ? nextWidth : prev));
  }, []);

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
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
                color={isActive ? COLORS.inkPrimary : COLORS.inkMuted}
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

const styles = StyleSheet.create({
  track: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.segmented,
    padding: TRACK_PADDING,
    position: 'relative',
    borderWidth: 1,
    borderColor: COLORS.borderHairline,
  },
  activePill: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.segmented - 3,
    ...SHADOWS.floating,
    shadowOpacity: 0.06,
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
    color: COLORS.inkMuted,
    flexShrink: 1,
  },
  labelActive: {
    color: COLORS.inkPrimary,
    fontWeight: '700',
  },
  countPill: {
    marginLeft: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: RADII.pill,
  },
  countPillActive: {
    backgroundColor: COLORS.brandRoseSoft,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkMuted,
  },
  countTextActive: {
    color: COLORS.brandRose,
  },
});

export default AnimatedSegmentedControl;
