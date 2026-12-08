import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export type PropertyDetailTabKey = 'overview' | 'property' | 'location';

export interface PropertyStickyTabBarProps {
  activeTab: PropertyDetailTabKey;
  onSelectTab: (tab: PropertyDetailTabKey) => void;
  isRent?: boolean;
}

const TABS: Array<{ key: PropertyDetailTabKey; label: string; rentLabel?: string }> = [
  { key: 'overview', label: 'Overview & Cost', rentLabel: 'Overview & Units' },
  { key: 'property', label: 'Property' },
  { key: 'location', label: 'Location' },
];

export const PropertyStickyTabBar = React.memo<PropertyStickyTabBarProps>(
  ({ activeTab, onSelectTab, isRent = false }) => {
    const { colors } = useAppTheme();
    const [barWidth, setBarWidth] = useState(0);
    const tabWidth = barWidth > 0 ? barWidth / TABS.length : 0;
    const indicatorX = useSharedValue(0);

    useEffect(() => {
      if (tabWidth <= 0) return;
      const idx = Math.max(0, TABS.findIndex((t) => t.key === activeTab));
      indicatorX.value = withSpring(idx * tabWidth, {
        damping: 22,
        stiffness: 380,
        mass: 0.5,
        energyThreshold: 2e-5,
      });
    }, [activeTab, tabWidth, indicatorX]);

    const handleLayout = useCallback(
      (e: LayoutChangeEvent) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - barWidth) > 0.5) {
          setBarWidth(w);
          const idx = Math.max(0, TABS.findIndex((t) => t.key === activeTab));
          indicatorX.value = idx * (w / TABS.length);
        }
      },
      [activeTab, barWidth, indicatorX]
    );

    const indicatorStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: indicatorX.value }],
    }));

    return (
      <View
        onLayout={handleLayout}
        style={[
          styles.container,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.borderHairline,
          },
        ]}
      >
        <View style={styles.row}>
          {TABS.map((tab) => {
            const isActive = tab.key === activeTab;
            const label = isRent && tab.rentLabel ? tab.rentLabel : tab.label;
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.78}
                onPress={() => {
                  if (tab.key !== activeTab) {
                    triggerSelectionHaptic();
                    onSelectTab(tab.key);
                  }
                }}
                style={styles.tabButton}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color: isActive ? colors.brandPrimary : colors.inkSecondary,
                      fontWeight: isActive ? '800' : '600',
                    },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {tabWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicatorTrack,
              { width: tabWidth },
              indicatorStyle,
            ]}
          >
            <View
              style={[
                styles.indicatorPill,
                { backgroundColor: colors.brandPrimary },
              ]}
            />
          </Animated.View>
        )}
      </View>
    );
  }
);

PropertyStickyTabBar.displayName = 'PropertyStickyTabBar';

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    position: 'relative',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 6,
  },
  tabLabel: {
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
  indicatorTrack: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    alignItems: 'center',
  },
  indicatorPill: {
    width: '56%',
    height: 2.5,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
});
