import 'react-native-gesture-handler';
import '../utils/bootstrapAuthStorage';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Stack, useRouter, useSegments } from 'expo-router';
import { LogBox } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import {
  AuthProvider,
  hydrateDevUiTestBypassAsync,
  isAuthOnboardingPending,
  isDevUiTestBypassActive,
  useAuth,
} from '@repo/api';
import { hydrateAuthSessionStoreAsync } from '../utils/localPersistence';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NotificationProvider } from '../context/NotificationContext';
import { SplashContext } from '../context/SplashContext';
import { InAppNotificationBanner } from '../components/InAppNotificationBanner';
import { SavedCollectionPromptHost } from '../components/saved/SavedCollectionToast';
import { AbodeMeSplashScreen } from '../components/splash/AbodeMeSplashScreen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeProvider, useAppTheme } from '../theme/ThemeProvider';

LogBox.ignoreLogs(['SafeAreaView has been deprecated']);

void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStackNavigator() {
  const { colors, isDark } = useAppTheme();
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [splashPhase, setSplashPhase] = useState<'visible' | 'exiting' | 'done'>('visible');
  const [splashRunId, setSplashRunId] = useState(0);
  const [isInitialScreenReady, setIsInitialScreenReady] = useState(false);
  const [isBypassHydrated, setIsBypassHydrated] = useState(false);
  const [isAppRevealSettling, setIsAppRevealSettling] = useState(false);
  const [isReduceMotion, setIsReduceMotion] = useState(false);

  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appRevealProgress = useSharedValue(0);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setIsReduceMotion(enabled);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await hydrateAuthSessionStoreAsync();
      await hydrateDevUiTestBypassAsync();
      if (active) {
        setIsBypassHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const finishAppRevealSettle = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    setIsAppRevealSettling(false);
  }, []);

  const markInitialScreenReady = useCallback(() => {
    setIsInitialScreenReady(true);
  }, []);

  const replaySplash = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    cancelAnimation(appRevealProgress);
    appRevealProgress.value = 0;
    setIsAppRevealSettling(false);
    setIsInitialScreenReady(true);
    setSplashRunId((id) => id + 1);
    setSplashPhase('visible');
  }, [appRevealProgress]);

  const handleSplashPortalStart = useCallback(() => {
    setSplashPhase((prev) => (prev === 'done' ? 'done' : 'exiting'));

    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }

    if (isReduceMotion) {
      appRevealProgress.value = 1;
      setIsAppRevealSettling(false);
      return;
    }

    setIsAppRevealSettling(true);
    appRevealProgress.value = withSpring(
      1,
      {
        stiffness: 195,
        damping: 14,
        mass: 0.95,
      },
      (finished) => {
        if (finished) {
          runOnJS(finishAppRevealSettle)();
        }
      }
    );
    settleTimerRef.current = setTimeout(finishAppRevealSettle, 860);
  }, [isReduceMotion, appRevealProgress, finishAppRevealSettle]);

  const handleSplashFinish = useCallback(() => {
    setSplashPhase('done');
  }, []);

  const appRevealStyle = useAnimatedStyle(() => {
    const p = appRevealProgress.value;
    return {
      transform: [
        { translateY: interpolate(p, [0, 1], [22, 0]) },
        { scale: interpolate(p, [0, 1], [0.86, 1.0]) },
      ],
    };
  });

  const splashContextValue = useMemo(
    () => ({
      isSplashVisible: splashPhase !== 'done',
      isSplashExiting: splashPhase === 'exiting',
      markInitialScreenReady,
      replaySplash,
    }),
    [splashPhase, markInitialScreenReady, replaySplash]
  );

  const isAppBloomActive =
    !isReduceMotion && (splashPhase !== 'done' || isAppRevealSettling);

  const onLoginScreen = (segments[0] as string | undefined) === 'login';

  useEffect(() => {
    if (isLoading || !isBypassHydrated) return;

    const hasActiveSession =
      Boolean(user) || (typeof __DEV__ !== 'undefined' && __DEV__ && isDevUiTestBypassActive());

    if (!hasActiveSession && !onLoginScreen) {
      router.replace('/login' as any);
      return;
    }

    if (hasActiveSession && onLoginScreen && !isAuthOnboardingPending()) {
      router.replace('/(tabs)' as any);
    }
  }, [isLoading, isBypassHydrated, user, onLoginScreen, router]);

  return (
    <SplashContext.Provider value={splashContextValue}>
      <View
        style={{
          flex: 1,
          backgroundColor:
            splashPhase !== 'done' || isAppRevealSettling ? '#06242B' : colors.canvas,
        }}
      >
        <Animated.View
          pointerEvents={splashPhase === 'visible' ? 'none' : 'auto'}
          style={[
            {
              flex: 1,
              backgroundColor: colors.canvas,
              opacity: splashPhase === 'visible' ? 0 : 1,
            },
            isAppBloomActive ? appRevealStyle : null,
          ]}
        >
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen
              name="login"
              options={{
                headerShown: false,
                gestureEnabled: false,
                animation: 'fade',
              }}
            />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="property/[id]"
              options={{
                headerShown: false,
                animation: 'none',
                contentStyle: { backgroundColor: colors.surface },
              }}
            />
            <Stack.Screen
              name="chat/[id]"
              options={{
                headerShown: false,
                animation: 'slide_from_right',
                contentStyle: { backgroundColor: isDark ? colors.canvas : '#faf7f2' },
              }}
            />
            <Stack.Screen name="notifications" options={{ headerShown: false }} />
            <Stack.Screen
              name="partner-portal"
              options={{
                headerShown: false,
                animation: 'fade',
                animationDuration: 220,
                contentStyle: { backgroundColor: colors.canvas },
              }}
            />
          </Stack>

          {user ? <InAppNotificationBanner /> : null}
          <SavedCollectionPromptHost />
        </Animated.View>

        {splashPhase !== 'done' ? (
          <AbodeMeSplashScreen
            key={splashRunId}
            isAppReady={!isLoading && isBypassHydrated && isInitialScreenReady}
            onPortalStart={handleSplashPortalStart}
            onFinish={handleSplashFinish}
          />
        ) : null}
      </View>
    </SplashContext.Provider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <NotificationProvider>
              <RootStackNavigator />
            </NotificationProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
