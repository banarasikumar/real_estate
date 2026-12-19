import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import {
  hydrateDevUiTestBypassAsync,
  isDevUiTestBypassActive,
  useAuth,
} from '@repo/api';
import { hydrateAuthSessionStoreAsync } from '../utils/localPersistence';
import { useAppTheme } from '../theme/ThemeProvider';

export default function Index() {
  const { user, isLoading } = useAuth();
  const { colors } = useAppTheme();
  const [bypassHydrated, setBypassHydrated] = useState(
    () => typeof __DEV__ !== 'undefined' && __DEV__ && isDevUiTestBypassActive()
  );

  useEffect(() => {
    if (bypassHydrated) return;
    let active = true;
    void (async () => {
      await hydrateAuthSessionStoreAsync();
      await hydrateDevUiTestBypassAsync();
      if (active) setBypassHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, [bypassHydrated]);

  if (isLoading || !bypassHydrated) {
    return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
  }

  const hasSession =
    Boolean(user) || (typeof __DEV__ !== 'undefined' && __DEV__ && isDevUiTestBypassActive());

  return <Redirect href={(hasSession ? '/(tabs)' : '/login') as any} />;
}
