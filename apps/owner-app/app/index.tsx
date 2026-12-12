import React from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@repo/api';
import { OWNER_COLORS } from '../theme/tokens';

export default function Index() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <View style={{ flex: 1, backgroundColor: OWNER_COLORS.executiveDeep }} />;
  }

  return <Redirect href={(user ? '/(tabs)' : '/login') as any} />;
}
