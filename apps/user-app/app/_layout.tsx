import 'react-native-gesture-handler';
import '../utils/bootstrapAuthStorage';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { LogBox } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import {
  AuthProvider,
  isAuthOnboardingPending,
  isDevUiTestBypassActive,
  useAuth,
} from '@repo/api';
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

  const handleSplashExitStart = useCallback(() => {
    setSplashPhase((prev) => (prev === 'done' ? 'done' : 'exiting'));
  }, []);

  const handleSplashFinish = useCallback(() => {
    setSplashPhase('done');
  }, []);

  const splashContextValue = useMemo(
    () => ({
      isSplashVisible: splashPhase !== 'done',
      isSplashExiting: splashPhase === 'exiting',
    }),
    [splashPhase]
  );

  const onLoginScreen = (segments[0] as string | undefined) === 'login';

  useEffect(() => {
    if (isLoading) return;

    const hasActiveSession =
      Boolean(user) || (typeof __DEV__ !== 'undefined' && __DEV__ && isDevUiTestBypassActive());

    if (!hasActiveSession && !onLoginScreen) {
      router.replace('/login' as any);
      return;
    }

    if (hasActiveSession && onLoginScreen && !isAuthOnboardingPending()) {
      router.replace('/(tabs)' as any);
    }
  }, [isLoading, user, onLoginScreen, router]);

  return (
    <SplashContext.Provider value={splashContextValue}>
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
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

        {splashPhase !== 'done' ? (
          <AbodeMeSplashScreen
            isAppReady={!isLoading}
            onExitStart={handleSplashExitStart}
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
