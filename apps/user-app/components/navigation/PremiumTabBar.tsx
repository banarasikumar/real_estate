import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Platform,
  Keyboard,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { isDevUiTestBypassActive, useAuth } from '@repo/api';
import { useNotification } from '../../context/NotificationContext';
import { getEffectiveProfileUserId, useUserProfile } from '../../services/userProfileStore';
import { useIsExploreTabBarBorderHidden } from '../../services/tabBarVisibilityStore';
import { useAppTheme } from '../../theme/ThemeProvider';

const INDICATOR_HEIGHT = 3;
const SWIPE_CANCEL_THRESHOLD_PX = 12;
const TAB_HIT_SLOP = { top: 4, bottom: 4 };

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface VisibleTabConfig {
  name: string;
  label: string;
  iconActive: IoniconName;
  iconInactive: IoniconName;
  iconSizeDelta: number;
  badgeSource?: 'inbox';
}

const VISIBLE_TABS: readonly VisibleTabConfig[] = [
  {
    name: 'index',
    label: 'Explore',
    iconActive: 'compass',
    iconInactive: 'compass-outline',
    iconSizeDelta: 0,
  },
  {
    name: 'foryou',
    label: 'For You',
    iconActive: 'sparkles',
    iconInactive: 'sparkles-outline',
    iconSizeDelta: -1,
  },
  {
    name: 'saved',
    label: 'Saved',
    iconActive: 'heart',
    iconInactive: 'heart-outline',
    iconSizeDelta: -1,
  },
  {
    name: 'messages',
    label: 'Messages',
    iconActive: 'chatbubbles',
    iconInactive: 'chatbubbles-outline',
    iconSizeDelta: -1,
    badgeSource: 'inbox',
  },
  {
    name: 'profile',
    label: 'Account',
    iconActive: 'person-circle',
    iconInactive: 'person-circle-outline',
    iconSizeDelta: 0,
  },
];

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

export interface PremiumTabBarProps {
  activeRouteName: string;
  onSelectTab: (routeName: string) => void;
}

interface AnimatedTabItemProps {
  slotIndex: number;
  routeName: string;
  label: string;
  iconActive: IoniconName;
  iconInactive: IoniconName;
  focused: boolean;
  iconSize: number;
  isCompactWidth: boolean;
  badge: number | undefined;
  activeColor: string;
  inactiveColor: string;
  pressWashColor: string;
  badgeTextColor: string;
  badgeBorderColor: string;
  avatarMeta?: {
    isAuthenticated: boolean;
    avatarUrl: string | null;
    initial: string;
  };
  activeIndexShared: SharedValue<number>;
  slotWidthShared: SharedValue<number>;
  indicatorWidthShared: SharedValue<number>;
  indicatorTargetXShared: SharedValue<number>;
  indicatorX: SharedValue<number>;
  indicatorOpacity: SharedValue<number>;
  onCommitTab: (routeName: string) => void;
}

const AnimatedTabItem = React.memo<AnimatedTabItemProps>(
  ({
    slotIndex,
    routeName,
    label,
    iconActive,
    iconInactive,
    focused,
    iconSize,
    isCompactWidth,
    badge,
    activeColor,
    inactiveColor,
    pressWashColor,
    badgeTextColor,
    badgeBorderColor,
    avatarMeta,
    activeIndexShared,
    slotWidthShared,
    indicatorWidthShared,
    indicatorTargetXShared,
    indicatorX,
    indicatorOpacity,
    onCommitTab,
  }) => {
    const pressScale = useSharedValue(1);
    const pressHighlight = useSharedValue(0);
    const iconScale = useSharedValue(focused ? 1.06 : 1);
    const iconTranslateY = useSharedValue(focused ? -1 : 0);
    const [avatarLoadError, setAvatarLoadError] = useState(false);

    useEffect(() => {
      setAvatarLoadError(false);
    }, [avatarMeta?.avatarUrl]);

    useAnimatedReaction(
      () => activeIndexShared.value === slotIndex,
      (isActive, prevIsActive) => {
        if (prevIsActive === null || isActive === prevIsActive) return;
        if (isActive) {
          iconScale.value = withSpring(1.06, { damping: 14, stiffness: 340, mass: 0.45 });
          iconTranslateY.value = withSpring(-1, { damping: 16, stiffness: 340, mass: 0.45 });
        } else {
          iconScale.value = withSpring(1, { damping: 18, stiffness: 320, mass: 0.5 });
          iconTranslateY.value = withSpring(0, { damping: 18, stiffness: 320, mass: 0.5 });
        }
      },
      [slotIndex]
    );

    const tapGesture = useMemo(
      () =>
        Gesture.Tap()
          .maxDuration(60000)
          .maxDistance(SWIPE_CANCEL_THRESHOLD_PX)
          .shouldCancelWhenOutside(true)
          .hitSlop(TAB_HIT_SLOP)
          .onBegin(() => {
            'worklet';
            pressScale.value = withTiming(0.92, {
              duration: 60,
              easing: Easing.out(Easing.quad),
            });
            pressHighlight.value = withTiming(1, { duration: 60 });
          })
          .onEnd((_event, success) => {
            'worklet';
            if (!success) return;
            if (activeIndexShared.value !== slotIndex) {
              activeIndexShared.value = slotIndex;
              const sw = slotWidthShared.value;
              const iw = indicatorWidthShared.value;
              if (sw > 0) {
                const nextX = slotIndex * sw + (sw - iw) / 2;
                indicatorTargetXShared.value = nextX;
                indicatorX.value = withSpring(nextX, {
                  damping: 22,
                  stiffness: 380,
                  mass: 0.5,
                });
                indicatorOpacity.value = withTiming(1, { duration: 100 });
              }
            }
            runOnJS(onCommitTab)(routeName);
          })
          .onFinalize(() => {
            'worklet';
            pressScale.value = withSpring(1, {
              damping: 18,
              stiffness: 380,
              mass: 0.4,
            });
            pressHighlight.value = withTiming(0, { duration: 120 });
          }),
      [
        slotIndex,
        routeName,
        onCommitTab,
        pressScale,
        pressHighlight,
        activeIndexShared,
        slotWidthShared,
        indicatorWidthShared,
        indicatorTargetXShared,
        indicatorX,
        indicatorOpacity,
      ]
    );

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
    const computedA11yLabel = badgeText ? `${label}, ${badgeText} unread` : label;
    const showAccountAvatar = routeName === 'profile' && Boolean(avatarMeta?.isAuthenticated);
    const avatarDimension = isCompactWidth ? 22 : 24;

    return (
      <GestureDetector gesture={tapGesture}>
        <View
          accessible
          accessibilityRole="tab"
          accessibilityState={{ selected: focused }}
          accessibilityLabel={computedA11yLabel}
          testID={`tab-${routeName}`}
          style={[styles.tabButton, { minHeight: isCompactWidth ? 50 : 52 }]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pressHighlight,
              { backgroundColor: pressWashColor },
              pressWashStyle,
            ]}
          />
          <Animated.View style={[styles.tabContentWrap, itemPressStyle]}>
            <Animated.View style={[styles.iconContainer, iconAnimatedStyle]}>
              {showAccountAvatar ? (
                avatarMeta?.avatarUrl && !avatarLoadError ? (
                  <View
                    style={[
                      styles.avatarRing,
                      {
                        width: avatarDimension + 3,
                        height: avatarDimension + 3,
                        borderRadius: (avatarDimension + 3) / 2,
                        borderColor: focused ? activeColor : 'rgba(128,128,128,0.28)',
                        borderWidth: focused ? 1.75 : 1,
                      },
                    ]}
                  >
                    <Image
                      source={{ uri: avatarMeta.avatarUrl }}
                      style={{
                        width: avatarDimension - 1,
                        height: avatarDimension - 1,
                        borderRadius: (avatarDimension - 1) / 2,
                      }}
                      fadeDuration={0}
                      onError={() => setAvatarLoadError(true)}
                    />
                  </View>
                ) : (
                  <View
                    style={[
                      styles.avatarMonogram,
                      {
                        width: avatarDimension,
                        height: avatarDimension,
                        borderRadius: avatarDimension / 2,
                        backgroundColor: focused ? activeColor : pressWashColor,
                        borderColor: focused ? activeColor : inactiveColor,
                        borderWidth: focused ? 0 : 1.25,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarMonogramText,
                        { color: focused ? badgeTextColor : currentTintColor },
                      ]}
                      maxFontSizeMultiplier={1}
                    >
                      {avatarMeta?.initial || 'U'}
                    </Text>
                  </View>
                )
              ) : (
                <Ionicons
                  name={focused ? iconActive : iconInactive}
                  size={iconSize}
                  color={currentTintColor}
                />
              )}
              {badgeText !== null && (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: activeColor, borderColor: badgeBorderColor },
                  ]}
                >
                  <Text
                    style={[styles.badgeText, { color: badgeTextColor }]}
                    maxFontSizeMultiplier={1.1}
                  >
                    {badgeText}
                  </Text>
                </View>
              )}
            </Animated.View>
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
          </Animated.View>
        </View>
      </GestureDetector>
    );
  }
);

AnimatedTabItem.displayName = 'AnimatedTabItem';

/**
 * Custom iOS / Zillow-inspired docked bottom navigation bar with UI-thread
 * Gesture.Tap handling, single-spring icon elevation, and swipe-safe release activation.
 */
export function PremiumTabBar({ activeRouteName, onSelectTab }: PremiumTabBarProps) {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isDevBypass =
    !user?.id && typeof __DEV__ !== 'undefined' && __DEV__ && isDevUiTestBypassActive();
  const effectiveUserId = getEffectiveProfileUserId(user?.id);
  const { profile } = useUserProfile(effectiveUserId);
  const { totalUnreadCount } = useNotification();

  const accountAvatarMeta = useMemo(() => {
    const isAuthenticated = Boolean(user?.id || isDevBypass);
    const displayName =
      profile?.full_name ||
      user?.user_metadata?.full_name ||
      profile?.phone_number ||
      user?.phone ||
      'U';
    const initial = displayName.trim().charAt(0).toUpperCase() || 'U';
    const avatarUrl =
      profile !== null
        ? profile.avatar_url || null
        : typeof user?.user_metadata?.avatar_url === 'string'
          ? user.user_metadata.avatar_url
          : null;
    return { isAuthenticated, avatarUrl, initial };
  }, [
    user?.id,
    user?.phone,
    user?.user_metadata,
    isDevBypass,
    profile?.full_name,
    profile?.phone_number,
    profile?.avatar_url,
  ]);

  const activeColor = colors.brandPrimary;
  const inactiveColor = colors.inkSecondary;
  const pressWashColor = isDark ? 'rgba(56, 186, 200, 0.12)' : 'rgba(13, 110, 122, 0.08)';
  const badgeTextColor = colors.brandForeground;
  const badgeBorderColor = colors.surface;
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth < 375;
  const baseIconSize = isCompactWidth ? 22 : 24;

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [rowWidth, setRowWidth] = useState(0);

  const activeRouteNameRef = useRef(activeRouteName);
  activeRouteNameRef.current = activeRouteName;

  const isExploreTopBorderHidden = useIsExploreTabBarBorderHidden();
  const showTopBorder = activeRouteName !== 'index' || !isExploreTopBorderHidden;
  const topBorderOpacity = useSharedValue(showTopBorder ? 1 : 0);

  useEffect(() => {
    topBorderOpacity.value = withTiming(showTopBorder ? 1 : 0, {
      duration: 180,
      easing: Easing.out(Easing.cubic),
    });
  }, [showTopBorder, topBorderOpacity]);

  useEffect(() => {
    return () => {
      cancelAnimation(topBorderOpacity);
    };
  }, [topBorderOpacity]);

  const topBorderAnimatedStyle = useAnimatedStyle(() => ({
    opacity: topBorderOpacity.value,
  }));

  const activeVisibleIndex = useMemo(
    () => VISIBLE_TABS.findIndex((t) => t.name === activeRouteName),
    [activeRouteName]
  );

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

  const shouldHideForKeyboard = Platform.OS === 'android' && isKeyboardVisible;

  const slotWidth = VISIBLE_TABS.length > 0 ? rowWidth / VISIBLE_TABS.length : 0;
  const indicatorWidth =
    slotWidth > 0 ? Math.min(36, Math.max(24, slotWidth * 0.44)) : 0;

  const activeIndexShared = useSharedValue(activeVisibleIndex);
  const slotWidthShared = useSharedValue(0);
  const indicatorWidthShared = useSharedValue(0);
  const indicatorX = useSharedValue(0);
  const indicatorTargetXShared = useSharedValue(-1);
  const indicatorOpacity = useSharedValue(0);
  const hasInitializedIndicatorRef = useRef(false);

  useEffect(() => {
    activeIndexShared.value = activeVisibleIndex;

    if (slotWidth <= 0 || activeVisibleIndex < 0) {
      indicatorTargetXShared.value = -1;
      indicatorOpacity.value = withTiming(0, { duration: 120 });
      return;
    }

    const targetX = activeVisibleIndex * slotWidth + (slotWidth - indicatorWidth) / 2;
    if (!hasInitializedIndicatorRef.current) {
      hasInitializedIndicatorRef.current = true;
      indicatorTargetXShared.value = targetX;
      indicatorX.value = targetX;
      indicatorOpacity.value = 1;
    } else if (
      Math.abs(indicatorTargetXShared.value - targetX) > 0.5 ||
      indicatorOpacity.value < 0.99
    ) {
      indicatorTargetXShared.value = targetX;
      indicatorX.value = withSpring(targetX, {
        damping: 22,
        stiffness: 380,
        mass: 0.5,
      });
      indicatorOpacity.value = withTiming(1, { duration: 120 });
    }
  }, [
    activeVisibleIndex,
    slotWidth,
    indicatorWidth,
    activeIndexShared,
    indicatorX,
    indicatorTargetXShared,
    indicatorOpacity,
  ]);

  const indicatorAnimatedStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const handleRowLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const nextWidth = e.nativeEvent.layout.width;
      const nextSlotWidth = VISIBLE_TABS.length > 0 ? nextWidth / VISIBLE_TABS.length : 0;
      const nextIndicatorWidth =
        nextSlotWidth > 0 ? Math.min(36, Math.max(24, nextSlotWidth * 0.44)) : 0;

      slotWidthShared.value = nextSlotWidth;
      indicatorWidthShared.value = nextIndicatorWidth;
      setRowWidth((prev) => (Math.abs(prev - nextWidth) > 0.5 ? nextWidth : prev));
    },
    [slotWidthShared, indicatorWidthShared]
  );

  const handleCommitTab = useCallback(
    (routeName: string) => {
      if (routeName !== activeRouteNameRef.current) {
        triggerTabHaptic();
      }
      onSelectTab(routeName);
    },
    [onSelectTab]
  );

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
      style={[
        styles.outerContainer,
        {
          paddingBottom: bottomPadding,
          backgroundColor:
            Platform.OS === 'ios'
              ? isDark
                ? 'rgba(14, 20, 23, 0.80)'
                : 'rgba(255, 255, 255, 0.80)'
              : colors.surface,
        },
      ]}
    >
      {Platform.OS === 'ios' && (
        <>
          <BlurView
            intensity={88}
            tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: isDark
                  ? 'rgba(14, 20, 23, 0.66)'
                  : 'rgba(250, 247, 242, 0.68)',
              },
            ]}
          />
        </>
      )}

      <Animated.View
        pointerEvents="none"
        style={[
          styles.topHairline,
          { backgroundColor: colors.borderHairline },
          topBorderAnimatedStyle,
        ]}
      />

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
                backgroundColor: activeColor,
              },
              indicatorAnimatedStyle,
            ]}
          />

          {VISIBLE_TABS.map((tab, slotIndex) => {
            const focused = activeRouteName === tab.name;
            const badge =
              tab.badgeSource === 'inbox' && totalUnreadCount > 0
                ? totalUnreadCount
                : undefined;

            return (
              <AnimatedTabItem
                key={tab.name}
                slotIndex={slotIndex}
                routeName={tab.name}
                label={tab.label}
                iconActive={tab.iconActive}
                iconInactive={tab.iconInactive}
                focused={focused}
                iconSize={baseIconSize + tab.iconSizeDelta}
                isCompactWidth={isCompactWidth}
                badge={badge}
                activeColor={activeColor}
                inactiveColor={inactiveColor}
                pressWashColor={pressWashColor}
                badgeTextColor={badgeTextColor}
                badgeBorderColor={badgeBorderColor}
                avatarMeta={tab.name === 'profile' ? accountAvatarMeta : undefined}
                activeIndexShared={activeIndexShared}
                slotWidthShared={slotWidthShared}
                indicatorWidthShared={indicatorWidthShared}
                indicatorTargetXShared={indicatorTargetXShared}
                indicatorX={indicatorX}
                indicatorOpacity={indicatorOpacity}
                onCommitTab={handleCommitTab}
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
    position: 'relative',
  },
  topHairline: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    zIndex: 1,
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
    zIndex: 2,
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
  avatarRing: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarMonogram: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMonogramText: {
    fontSize: 11.5,
    fontWeight: '800',
    includeFontPadding: false,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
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
