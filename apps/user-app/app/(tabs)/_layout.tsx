import React, { useCallback, useEffect, useRef } from 'react';
import {
  TabSlot,
  useTabsWithTriggers,
  type TabsDescriptor,
  type TabsSlotRenderOptions,
} from 'expo-router/ui';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Dimensions,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNotification } from '../../context/NotificationContext';
import { PremiumTabBar } from '../../components/navigation/PremiumTabBar';
import { PersistentChatOverlay } from '../../components/chat/PersistentChatOverlay';
import { useIsTabBarHidden } from '../../services/tabBarVisibilityStore';

const INITIAL_SCREEN_WIDTH = Dimensions.get('window').width;

type TabTriggers = Parameters<typeof useTabsWithTriggers>[0]['triggers'];

const TAB_TRIGGERS: TabTriggers = [
  { type: 'internal', name: 'index', href: '/(tabs)' },
  { type: 'internal', name: 'foryou', href: '/(tabs)/foryou' },
  { type: 'internal', name: 'saved', href: '/(tabs)/saved' },
  { type: 'internal', name: 'messages', href: '/(tabs)/messages' },
  { type: 'internal', name: 'profile', href: '/(tabs)/profile' },
  { type: 'internal', name: 'enquiries', href: '/(tabs)/enquiries' },
];

const HEADER_TITLES: Record<string, string> = {
  profile: 'Profile',
  enquiries: 'My Enquiries',
};

const ProfileHeaderRight = React.memo(function ProfileHeaderRight() {
  const router = useRouter();
  const { unreadNotificationsCount } = useNotification();

  return (
    <TouchableOpacity
      onPress={() => router.push('/notifications')}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel="Notifications"
      style={styles.bellButton}
    >
      <Ionicons name="notifications-outline" size={20} color="#0f172a" />
      {unreadNotificationsCount > 0 && (
        <View style={styles.bellBadge}>
          <Text style={styles.bellBadgeText}>
            {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
});

interface TabScreenHeaderProps {
  title: string;
  showNotificationBell?: boolean;
}

const TabScreenHeader = React.memo<TabScreenHeaderProps>(function TabScreenHeader({
  title,
  showNotificationBell = false,
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.headerContainer, { paddingTop: insets.top }]}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        {showNotificationBell ? <ProfileHeaderRight /> : null}
      </View>
    </View>
  );
});

export default function TabsLayout() {
  const isTabBarHidden = useIsTabBarHidden();
  const { state, navigation, NavigationContent } = useTabsWithTriggers({
    triggers: TAB_TRIGGERS,
  });

  const stateRef = useRef(state);
  stateRef.current = state;
  const isTabsFocusedRef = useRef(true);
  const { width: windowWidth } = useWindowDimensions();
  const initialW = Math.max(windowWidth, INITIAL_SCREEN_WIDTH);
  const screenWidthSV = useSharedValue(initialW);
  const chatSlideX = useSharedValue(initialW + 16);

  useEffect(() => {
    screenWidthSV.value = Math.max(windowWidth, INITIAL_SCREEN_WIDTH);
  }, [windowWidth, screenWidthSV]);

  const inboxParallaxStyle = useAnimatedStyle(() => {
    const w = Math.max(screenWidthSV.value, 1);
    const tx = interpolate(
      chatSlideX.value,
      [0, w],
      [-w * 0.24, 0],
      Extrapolation.CLAMP
    );
    return { transform: [{ translateX: tx }] };
  });

  useFocusEffect(
    useCallback(() => {
      isTabsFocusedRef.current = true;
      return () => {
        isTabsFocusedRef.current = false;
      };
    }, [])
  );

  const focusedRouteName = state.routes[state.index]?.name ?? 'index';

  const handleSelectTab = useCallback(
    (routeName: string) => {
      const currentState = stateRef.current;
      const currentRoute = currentState.routes[currentState.index];
      const targetRoute = currentState.routes.find((r) => r.name === routeName);

      const event = navigation.emit({
        type: 'tabPress',
        target: targetRoute?.key ?? routeName,
        canPreventDefault: true,
      });

      if (currentRoute?.name === routeName || event.defaultPrevented) {
        return;
      }

      const action = {
        type: 'JUMP_TO' as const,
        payload: { name: routeName },
      };

      if (typeof navigation.dispatchSync === 'function') {
        navigation.dispatchSync(action);
      } else {
        navigation.dispatch(action);
      }
    },
    [navigation]
  );

  const renderKeepAliveTab = useCallback(
    (descriptor: TabsDescriptor, { isFocused, loaded }: TabsSlotRenderOptions) => {
      if (descriptor.route.key === undefined) {
        return null;
      }
      if (!loaded && !isFocused) {
        return null;
      }

      const routeName = descriptor.route.name;
      const headerTitle = HEADER_TITLES[routeName];

      return (
        <View
          key={descriptor.route.key}
          collapsable={false}
          pointerEvents={isFocused ? 'auto' : 'none'}
          accessibilityElementsHidden={!isFocused}
          importantForAccessibility={isFocused ? 'auto' : 'no-hide-descendants'}
          style={[
            StyleSheet.absoluteFill,
            styles.sceneBase,
            isFocused ? styles.sceneActive : styles.sceneInactive,
          ]}
        >
          {headerTitle ? (
            <TabScreenHeader
              title={headerTitle}
              showNotificationBell={routeName === 'profile'}
            />
          ) : null}
          <View style={styles.sceneContent}>{descriptor.render()}</View>
        </View>
      );
    },
    []
  );

  return (
    <View style={styles.tabsRoot}>
      <Animated.View style={[styles.tabsContentLayer, inboxParallaxStyle]}>
        <NavigationContent>
          <TabSlot
            detachInactiveScreens={false}
            style={styles.tabSlot}
            renderFn={renderKeepAliveTab}
          />
          {!isTabBarHidden && (
            <PremiumTabBar
              activeRouteName={focusedRouteName}
              onSelectTab={handleSelectTab}
            />
          )}
        </NavigationContent>
      </Animated.View>
      <PersistentChatOverlay
        isParentFocusedRef={isTabsFocusedRef}
        chatSlideX={chatSlideX}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tabsRoot: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#f8fafc',
  },
  tabsContentLayer: {
    flex: 1,
  },
  tabSlot: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#f8fafc',
  },
  sceneBase: {
    backgroundColor: '#f8fafc',
  },
  sceneActive: {
    opacity: 1,
    zIndex: 2,
    transform: [{ translateX: 0 }],
  },
  sceneInactive: {
    opacity: 0,
    zIndex: 0,
    transform: [{ translateX: 10000 }],
  },
  sceneContent: {
    flex: 1,
  },
  headerContainer: {
    backgroundColor: '#ffffff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f1f5f9',
  },
  headerRow: {
    height: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontWeight: '700',
    fontSize: 18,
    color: '#0f172a',
  },
  bellButton: {
    marginRight: 0,
    padding: 6,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#e11d48',
    borderRadius: 9,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  bellBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '700',
  },
});
