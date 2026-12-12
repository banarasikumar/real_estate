import React from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { isDevUiTestBypassActive, useAuth } from '@repo/api';
import { useAppTheme } from '../theme/ThemeProvider';

export default function Index() {
  const { user, isLoading } = useAuth();
  const { colors } = useAppTheme();

  if (isLoading) {
    return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
  }

  const hasSession =
    Boolean(user) || (typeof __DEV__ !== 'undefined' && __DEV__ && isDevUiTestBypassActive());

  return <Redirect href={(hasSession ? '/(tabs)' : '/login') as any} />;
}
