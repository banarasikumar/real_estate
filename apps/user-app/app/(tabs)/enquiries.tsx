import React, { useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { jumpToTabSync } from '../../utils/navigation';
import { useAppTheme } from '../../theme/ThemeProvider';

/**
 * Compatibility shim for any legacy `/enquiries` deep links:
 * forwards seamlessly into the unified Messages view.
 */
export default function LegacyEnquiriesRedirectScreen() {
  const { colors } = useAppTheme();
  const navigation = useNavigation();
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      jumpToTabSync(navigation, router, 'messages');
    }, [navigation, router])
  );

  return <View style={[styles.container, { backgroundColor: colors.canvas }]} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
