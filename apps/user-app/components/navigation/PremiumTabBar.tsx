import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  Keyboard,
  useWindowDimensions,
  type ColorValue,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import {
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
} from 'expo-router/js-tabs';

const ACTIVE_COLOR = '#e11d48';
const INACTIVE_COLOR = '#475569';
const PRESS_WASH_COLOR = 'rgba(225, 29, 72, 0.07)';
const INDICATOR_HEIGHT = 3;

const resolveColor = (color: ColorValue | undefined, fallback: string): string =>
  typeof color === 'string' ? color : fallback;

function formatBadgeText(badge: number | string | undefined): string | null {
  if (badge === undefined || badge === null || badge === '') {
    return null;
  }
  if (typeof badge === 'number') {
    if (badge <= 0) return null;
    return badge > 99 ? '99+' : String(badge);
  }
  return String(badge);
}

function triggerTabHaptic(): void {
  if (Platform.OS === 'ios') {
    void Haptics.selectionAsync().catch(() => {});
  } else if (Platform.OS === 'android') {
    // Segment_Tick uses Android's native haptics engine without requiring VIBRATE permission.
    void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick).catch(() => {});
  }
}

interface AnimatedTabItemProps {
  label: string;
  showLabel: boolean;
  focused: boolean;
  activeColor: string;
  inactiveColor: string;
  iconSize: number;
  isCompactWidth: boolean;
  badge: number | string | undefined;
  renderIcon: (props: { focused: boolean; color: string; size: number }) => React.ReactNode;
  onPress: () => void;
  onLongPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

const AnimatedTabItem = React.memo<AnimatedTabItemProps>(
  ({
    label,
    showLabel,
    focused,
    activeColor,
    inactiveColor,
    iconSize,
    isCompactWidth,
    badge,
    renderIcon,
    onPress,
    onLongPress,
    accessibilityLabel,
    testID,
  }) => {
    const pressScale = useSharedValue(1);
    const pressHighlight = useSharedValue(0);
    const iconScale = useSharedValue(1);
    const iconTranslateY = useSharedValue(0);
    const prevFocusedRef = useRef(focused);

    useEffect(() => {
      if (!prevFocusedRef.current && focused) {
        iconScale.value = withSequence(
          withSpring(1.1, { damping: 16, stiffness: 420, mass: 0.45 }),
          withSpring(1, { damping: 20, stiffness: 340, mass: 0.5 })
        );
        iconTranslateY.value = withSequence(
          withSpring(-1.5, { damping: 16, stiffness: 420, mass: 0.45 }),
          withSpring(0, { damping: 20, stiffness: 340, mass: 0.5 })
        );
      }
      prevFocusedRef.current = focused;
    }, [focused, iconScale, iconTranslateY]);

    const handlePressIn = useCallback(() => {
      pressScale.value = withTiming(0.9, { duration: 90 });
      pressHighlight.value = withTiming(1, { duration: 90 });
    }, [pressScale, pressHighlight]);

    const handlePressOut = useCallback(() => {
      pressScale.value = withSpring(1, { damping: 18, stiffness: 380, mass: 0.5 });
      pressHighlight.value = withTiming(0, { duration: 150 });
    }, [pressScale, pressHighlight]);

    const itemPressStyle = useAnimatedStyle(() => ({
      transform: [{ scale: pressScale.value }],
    }));

    const pressWashStyle = useAnimatedStyle(() => ({
      opacity: pressHighlight.value,
    }));

    const iconAnimatedStyle = useAnimatedStyle(() => ({
      transform: [{ scale: iconScale.value }, { translateY: iconTranslateY.value }],
    }));

    const currentTintColor = focused ? activeColor : inactiveColor;
    const badgeText = formatBadgeText(badge);
    const baseA11yLabel = accessibilityLabel ?? label;
    const computedA11yLabel = badgeText ? `${baseA11yLabel}, ${badgeText} unread` : baseA11yLabel;

    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={computedA11yLabel}
        testID={testID}
        hitSlop={{ top: 4, bottom: 4 }}
        style={[styles.tabButton, { minHeight: isCompactWidth ? 50 : 52 }]}
      >
        <Animated.View pointerEvents="none" style={[styles.pressHighlight, pressWashStyle]} />
        <Animated.View style={[styles.tabContentWrap, itemPressStyle]}>
          <Animated.View style={[styles.iconContainer, iconAnimatedStyle]}>
            {renderIcon({ focused, color: currentTintColor, size: iconSize })}
            {badgeText !== null && (
              <View style={[styles.badge, { backgroundColor: activeColor }]}>
                <Text style={styles.badgeText} maxFontSizeMultiplier={1.1}>
                  {badgeText}
                </Text>
              </View>
            )}
          </Animated.View>
          {showLabel && (
            <Text
              style={[
                styles.label,
                {
                  color: currentTintColor,
                  fontSize: isCompactWidth ? 10.5 : 11,
                  fontWeight: focused ? '700' : '500',
                },
              ]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {label}
            </Text>
          )}
        </Animated.View>
      </Pressable>
    );
  }
);

AnimatedTabItem.displayName = 'AnimatedTabItem';

/**
 * Custom iOS / Zillow-inspired docked bottom navigation bar with safe-area awareness,
 * Reanimated UI-thread sliding indicator, spring icon feedback, and native haptics.
 */
export function PremiumTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth < 375;
  const iconSize = isCompactWidth ? 22 : 24;

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [rowWidth, setRowWidth] = useState(0);

  const visibleRoutes = useMemo(
    () => state.routes.filter((route) => !descriptors[route.key]?.options?.hidden),
    [state.routes, descriptors]
  );

  const focusedRoute = state.routes[state.index];
  const focusedOptions = focusedRoute ? descriptors[focusedRoute.key]?.options : undefined;

  const activeVisibleIndex = useMemo(
    () => (focusedRoute ? visibleRoutes.findIndex((r) => r.key === focusedRoute.key) : -1),
    [visibleRoutes, focusedRoute]
  );

  const activeTintColor = resolveColor(focusedOptions?.tabBarActiveTintColor, ACTIVE_COLOR);
  const inactiveTintColor = resolveColor(focusedOptions?.tabBarInactiveTintColor, INACTIVE_COLOR);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', () => {
      setIsKeyboardVisible(true);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setIsKeyboardVisible(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const shouldHideForKeyboard =
    Platform.OS === 'android' &&
    Boolean(focusedOptions?.tabBarHideOnKeyboard) &&
    isKeyboardVisible;

  useEffect(() => {
    if (shouldHideForKeyboard) {
      onHeightChange?.(0);
    }
  }, [shouldHideForKeyboard, onHeightChange]);

  const slotWidth = visibleRoutes.length > 0 ? rowWidth / visibleRoutes.length : 0;
  const indicatorWidth =
    slotWidth > 0 ? Math.min(36, Math.max(24, slotWidth * 0.44)) : 0;

  const indicatorX = useSharedValue(0);
  const indicatorOpacity = useSharedValue(0);
  const hasInitializedIndicatorRef = useRef(false);

  useEffect(() => {
    if (slotWidth <= 0 || activeVisibleIndex < 0) {
      indicatorOpacity.value = withTiming(0, { duration: 120 });
      return;
    }

    const targetX = activeVisibleIndex * slotWidth + (slotWidth - indicatorWidth) / 2;
    if (!hasInitializedIndicatorRef.current) {
      hasInitializedIndicatorRef.current = true;
      indicatorX.value = targetX;
      indicatorOpacity.value = 1;
    } else {
      indicatorX.value = withSpring(targetX, {
        damping: 24,
        stiffness: 360,
        mass: 0.55,
      });
      indicatorOpacity.value = withTiming(1, { duration: 120 });
    }
  }, [activeVisibleIndex, slotWidth, indicatorWidth, indicatorX, indicatorOpacity]);

  const indicatorAnimatedStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const handleOuterLayout = useCallback(
    (e: LayoutChangeEvent) => {
      onHeightChange?.(e.nativeEvent.layout.height);
    },
    [onHeightChange]
  );

  const handleRowLayout = useCallback((e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    setRowWidth((prev) => (Math.abs(prev - nextWidth) > 0.5 ? nextWidth : prev));
  }, []);

  if (shouldHideForKeyboard) {
    return null;
  }

  const horizontalPadding = Math.max(insets.left, insets.right) + (isCompactWidth ? 12 : 16);
  const bottomPadding =
    insets.bottom > 0
      ? Platform.OS === 'ios'
        ? insets.bottom + 2
        : insets.bottom + 10
      : 16;

  return (
    <View
      onLayout={handleOuterLayout}
      style={[
        styles.outerContainer,
        { paddingBottom: bottomPadding },
      ]}
    >
      {Platform.OS === 'ios' && (
        <>
          <BlurView
            intensity={88}
            tint="systemChromeMaterialLight"
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.iosVeil]} />
        </>
      )}

      <View style={[styles.innerInset, { paddingHorizontal: horizontalPadding }]}>
        <View
          accessibilityRole="tablist"
          onLayout={handleRowLayout}
          style={styles.tabsRow}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.topIndicator,
              {
                width: indicatorWidth,
                backgroundColor: activeTintColor,
              },
              indicatorAnimatedStyle,
            ]}
          />

          {visibleRoutes.map((route) => {
            const descriptor = descriptors[route.key];
            if (!descriptor) return null;

            const { options } = descriptor;
            const focused = focusedRoute?.key === route.key;
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title ?? route.name;

            const itemActiveColor = resolveColor(options.tabBarActiveTintColor, activeTintColor);
            const itemInactiveColor = resolveColor(
              options.tabBarInactiveTintColor,
              inactiveTintColor
            );

            const handlePress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                triggerTabHaptic();
                navigateToTab(route.key);
              }
            };

            const handleLongPress = () => {
              emitter.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            const renderIcon = ({
              focused: isFocused,
              color,
              size,
            }: {
              focused: boolean;
              color: string;
              size: number;
            }) =>
              options.tabBarIcon
                ? options.tabBarIcon({ focused: isFocused, color, size })
                : null;

            return (
              <AnimatedTabItem
                key={route.key}
                label={label}
                showLabel={options.tabBarShowLabel !== false}
                focused={focused}
                activeColor={itemActiveColor}
                inactiveColor={itemInactiveColor}
                iconSize={iconSize}
                isCompactWidth={isCompactWidth}
                badge={options.tabBarBadge}
                renderIcon={renderIcon}
                onPress={handlePress}
                onLongPress={handleLongPress}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarButtonTestID}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
    backgroundColor: Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.72)' : '#ffffff',
    borderTopWidth: Platform.OS === 'ios' ? StyleSheet.hairlineWidth : 1,
    borderTopColor: Platform.OS === 'ios' ? 'rgba(15, 23, 42, 0.08)' : '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 14,
  },
  iosVeil: {
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
  },
  innerInset: {
    width: '100%',
    alignItems: 'center',
  },
  tabsRow: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    flexDirection: 'row',
    position: 'relative',
  },
  topIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: INDICATOR_HEIGHT,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    paddingBottom: 4,
    position: 'relative',
  },
  pressHighlight: {
    position: 'absolute',
    top: 6,
    bottom: 2,
    left: 4,
    right: 4,
    borderRadius: 14,
    backgroundColor: PRESS_WASH_COLOR,
  },
  tabContentWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 28,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    includeFontPadding: false,
  },
  label: {
    marginTop: 3.5,
    lineHeight: 14,
    letterSpacing: -0.15,
    includeFontPadding: false,
  },
});

export default PremiumTabBar;
