import '../utils/bootstrapAuthStorage';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { LogBox } from 'react-native';
import { AuthProvider, isAuthOnboardingPending, useAuth } from '@repo/api';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NotificationProvider } from '../context/NotificationContext';
import { InAppNotificationBanner } from '../components/InAppNotificationBanner';
import { OWNER_COLORS } from '../theme/tokens';

LogBox.ignoreLogs(['SafeAreaView has been deprecated']);

function OwnerStackNavigator() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const onLoginScreen = (segments[0] as string | undefined) === 'login';

  useEffect(() => {
    if (isLoading) return;

    if (!user && !onLoginScreen) {
      router.replace('/login' as any);
      return;
    }

    if (user && onLoginScreen && !isAuthOnboardingPending()) {
      router.replace('/(tabs)' as any);
    }
  }, [isLoading, user, onLoginScreen, router]);

  return (
    <View style={{ flex: 1, backgroundColor: OWNER_COLORS.executiveDeep }}>
      <Stack id={undefined} screenOptions={{ headerShown: false }}>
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
        <Stack.Screen name="edit-property/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="complex/[id]" options={{ headerShown: false }} />
      </Stack>

      {user ? <InAppNotificationBanner /> : null}

      {isLoading ? (
        <View
          pointerEvents="auto"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: OWNER_COLORS.executiveDeep, zIndex: 999 },
          ]}
        />
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NotificationProvider>
          <OwnerStackNavigator />
        </NotificationProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
