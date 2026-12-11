import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useNotification } from '../context/NotificationContext';
import { AlertsFeedSection } from '../components/inbox/AlertsFeedSection';
import { useAppTheme } from '../theme/ThemeProvider';
import type { ThemePalette } from '../theme/tokens';

export default function NotificationCenterScreen() {
  const { colors, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    notifications,
    unreadNotificationsCount,
    markAllNotificationsAsRead,
    clearAllNotifications,
  } = useNotification();

  const handleConfirmClearAll = () => {
    Alert.alert(
      'Clear All Notifications',
      'Are you sure you want to dismiss all notifications? You can restore sample luxury notifications anytime.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => clearAllNotifications(),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.headerContainer}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.push('/(tabs)/messages' as any);
              }
            }}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={22} color={colors.inkPrimary} />
          </TouchableOpacity>

          <View style={styles.titleWrapper}>
            <Text style={styles.headerTitle}>Notifications</Text>
            {unreadNotificationsCount > 0 && (
              <View style={styles.unreadPill}>
                <View style={styles.unreadPillDot} />
                <Text style={styles.unreadPillText}>{unreadNotificationsCount} new</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.headerRightActions}>
          {unreadNotificationsCount > 0 && (
            <TouchableOpacity
              style={styles.markAllButton}
              onPress={() => markAllNotificationsAsRead()}
              activeOpacity={0.75}
            >
              <Ionicons
                name="checkmark-done"
                size={17}
                color={colors.brandPrimary}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.markAllText}>Mark Read</Text>
            </TouchableOpacity>
          )}

          {notifications.length > 0 && (
            <TouchableOpacity
              style={styles.clearAllButton}
              onPress={handleConfirmClearAll}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="trash-outline" size={19} color={colors.inkSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <AlertsFeedSection
        embedded={false}
        topInsetPadding={0}
        bottomInsetPadding={Math.max(insets.bottom, 24) + 32}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    safeContainer: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    headerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 14,
      backgroundColor: colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
      ...Platform.select({
        ios: {
          shadowColor: isDark ? '#000000' : '#1C1917',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.2 : 0.03,
          shadowRadius: 8,
        },
        android: {
          elevation: 2,
        },
      }),
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    titleWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.inkPrimary,
      letterSpacing: -0.4,
    },
    unreadPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 12,
      marginLeft: 10,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    unreadPillDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.brandPrimary,
      marginRight: 5,
    },
    unreadPillText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    headerRightActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    markAllButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    markAllText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.brandPrimary,
    },
    clearAllButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: 'center',
      alignItems: 'center',
    },
  });
