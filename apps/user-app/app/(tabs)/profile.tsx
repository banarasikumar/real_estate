import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Switch,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, supabase } from '@repo/api';
import { useNotification } from '../../context/NotificationContext';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';
import { AuthSheetModal } from '../../components/auth/AuthSheetModal';
import { AnimatedSegmentedControl } from '../../components/ui/AnimatedSegmentedControl';
import { ProfileSkeleton } from '../../components/navigation/TabSkeletons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { ShadowTokens, ThemePalette, ThemePreference } from '../../theme/tokens';

const APPEARANCE_OPTIONS = [
  { key: 'light', label: 'Light', icon: 'sunny-outline' as const },
  { key: 'dark', label: 'Dark', icon: 'moon-outline' as const },
  { key: 'system', label: 'System', icon: 'phone-portrait-outline' as const },
] as const;

const ProfileScreenContent = React.memo(function ProfileScreenContent() {
  const { colors, shadows, isDark, preference, setPreference } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const router = useRouter();
  const { user } = useAuth();
  const { unreadNotificationsCount } = useNotification();

  const [pushNotifications, setPushNotifications] = useState(true);
  const [priceAlerts, setPriceAlerts] = useState(true);
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  const handleLogout = async () => {
    Alert.alert('Log Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await supabase.auth.signOut();
            Alert.alert('Signed Out', 'You have been successfully logged out.');
          } catch (error) {
            console.error('Logout error:', error);
            Alert.alert('Error', 'Failed to log out. Please try again.');
          }
        },
      },
    ]);
  };

  const handleSwitchToOwnerApp = async () => {
    Alert.alert(
      'Switch to Owner Portal',
      'Are you a property owner or real estate broker? Open the Owner App to create and manage listings, review inquiries, and monitor property analytics.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Owner App',
          onPress: () => {
            Linking.openURL('exp://127.0.0.1:8082').catch(() => {
              Alert.alert(
                'Owner App',
                'To launch the Owner App, start the owner-app package in your development environment (apps/owner-app on port 8082).'
              );
            });
          },
        },
      ]
    );
  };

  const displayName =
    user?.user_metadata?.full_name || (user?.email ? user.email.split('@')[0] : 'Guest Explorer');
  const displayEmail = user?.email || 'Sign in to sync your saved homes & enquiries';
  const initial = (displayName[0] || 'U').toUpperCase();

  const appearanceCaption =
    preference === 'system'
      ? `Following system (${isDark ? 'Dark' : 'Light'})`
      : isDark
        ? 'Warm Obsidian · Dark'
        : 'Warm Limestone · Light';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* User Header Profile Card */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitial}>{initial}</Text>
            </View>
            {user && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark" size={12} color={colors.brandForeground} />
              </View>
            )}
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.userName}>{displayName}</Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {displayEmail}
            </Text>
            {user ? (
              <View style={styles.memberPill}>
                <Ionicons
                  name="shield-checkmark"
                  size={12}
                  color={colors.brandPrimary}
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.memberPillText}>Verified Buyer / Renter</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.signInPill}
                onPress={() => {
                  setAuthMode('login');
                  setAuthModalVisible(true);
                }}
              >
                <Text style={styles.signInPillText}>Log In or Sign Up</Text>
                <Ionicons
                  name="arrow-forward"
                  size={12}
                  color={colors.brandForeground}
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Executive Obsidian Owner Portal Banner */}
        <View style={styles.ownerBannerCard}>
          <View style={styles.ownerBannerContent}>
            <View style={styles.ownerIconCircle}>
              <Ionicons name="business" size={22} color={colors.executiveAccent} />
            </View>
            <View style={styles.ownerTextCol}>
              <Text style={styles.ownerBannerTitle}>Listing a Property?</Text>
              <Text style={styles.ownerBannerSubtitle}>
                Switch to the Owner App to publish homes, manage leads & track views.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.switchOwnerButton}
            onPress={handleSwitchToOwnerApp}
            activeOpacity={0.85}
          >
            <Text style={styles.switchOwnerButtonText}>Switch to Owner Portal</Text>
            <Ionicons
              name="swap-horizontal"
              size={16}
              color="#0A221C"
              style={{ marginLeft: 6 }}
            />
          </TouchableOpacity>
        </View>

        {/* Section: Activity */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Activity</Text>
          <View style={styles.menuGroup}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push('/notifications')}
              activeOpacity={0.75}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="notifications-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuItemLabel}>Notifications & Alerts</Text>
                <Text style={styles.menuItemSub}>
                  Saved search matches, price drops & updates
                </Text>
              </View>
              {unreadNotificationsCount > 0 && (
                <View style={styles.unreadCountPill}>
                  <Text style={styles.unreadCountText}>{unreadNotificationsCount}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push('/(tabs)/saved')}
              activeOpacity={0.75}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="heart-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={styles.menuItemLabel}>Saved Homes</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push('/(tabs)/enquiries')}
              activeOpacity={0.75}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="document-text-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={styles.menuItemLabel}>My Submitted Enquiries</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push('/(tabs)/messages')}
              activeOpacity={0.75}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="chatbubbles-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={styles.menuItemLabel}>Messages with Agents</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Section: Preferences & Appearance */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Preferences & Appearance</Text>
          <View style={styles.menuGroup}>
            <View style={styles.appearanceBlock}>
              <View style={styles.appearanceHeaderRow}>
                <View style={styles.menuIconBox}>
                  <Ionicons name="contrast-outline" size={18} color={colors.inkPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuItemLabel}>Appearance</Text>
                  <Text style={styles.menuItemSub}>{appearanceCaption}</Text>
                </View>
              </View>
              <AnimatedSegmentedControl
                options={APPEARANCE_OPTIONS}
                selectedKey={preference}
                onSelect={(key) => setPreference(key as ThemePreference)}
              />
            </View>

            <View style={styles.menuDivider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Ionicons name="notifications-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={styles.menuItemLabel}>Push Notifications</Text>
              <Switch
                value={pushNotifications}
                onValueChange={setPushNotifications}
                trackColor={{ false: colors.borderHairline, true: colors.brandBorder }}
                thumbColor={pushNotifications ? colors.brandPrimary : colors.surface}
              />
            </View>

            <View style={styles.menuDivider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Ionicons name="pricetag-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={styles.menuItemLabel}>Price Drop & New Listing Alerts</Text>
              <Switch
                value={priceAlerts}
                onValueChange={setPriceAlerts}
                trackColor={{ false: colors.borderHairline, true: colors.brandBorder }}
                thumbColor={priceAlerts ? colors.brandPrimary : colors.surface}
              />
            </View>

            <View style={styles.menuDivider} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => Alert.alert('Currency & Region', 'Current: INR (₹) - India')}
              activeOpacity={0.75}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="globe-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={styles.menuItemLabel}>Currency & Region</Text>
              <Text style={styles.menuValueLabel}>INR (₹) - India</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Section: Support & Legal */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Support & Legal</Text>
          <View style={styles.menuGroup}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() =>
                Alert.alert('Help Center', 'Our 24/7 support team is available at support@realestate.com')
              }
              activeOpacity={0.75}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="help-circle-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={styles.menuItemLabel}>Help Center & FAQ</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() =>
                Alert.alert(
                  'Privacy Policy',
                  'Your privacy and data are fully protected with bank-grade encryption.'
                )
              }
              activeOpacity={0.75}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={styles.menuItemLabel}>Privacy Policy & Terms</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Auth Action Button (Sign In / Sign Out) */}
        <View style={styles.authSection}>
          {user ? (
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
              <Ionicons
                name="log-out-outline"
                size={18}
                color={colors.danger}
                style={{ marginRight: 8 }}
              />
              <Text style={styles.logoutButtonText}>Log Out</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.loginFullButton}
              onPress={() => {
                setAuthMode('login');
                setAuthModalVisible(true);
              }}
              activeOpacity={0.85}
            >
              <Ionicons
                name="log-in-outline"
                size={18}
                color={colors.brandForeground}
                style={{ marginRight: 8 }}
              />
              <Text style={styles.loginFullButtonText}>Log In to Your Account</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.versionText}>Real Estate Concierge · Imperial Emerald Edition</Text>
      </ScrollView>

      <AuthSheetModal
        visible={authModalVisible}
        initialMode={authMode}
        onClose={() => setAuthModalVisible(false)}
      />
    </SafeAreaView>
  );
});

const ProfileScreen = React.memo(function ProfileScreen() {
  return (
    <LazyTabScreen
      component={ProfileScreenContent}
      respectTopInset={false}
      fallback={<ProfileSkeleton />}
    />
  );
}, () => true);

export default ProfileScreen;

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
    },
    profileHeaderCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      marginBottom: 16,
      ...shadows.card,
    },
    avatarWrapper: {
      position: 'relative',
      marginRight: 16,
    },
    avatarCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.brandPrimary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitial: {
      color: colors.brandForeground,
      fontSize: 24,
      fontWeight: '700',
    },
    verifiedBadge: {
      position: 'absolute',
      bottom: -2,
      right: -2,
      backgroundColor: colors.brandPrimary,
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: colors.surface,
    },
    profileInfo: {
      flex: 1,
    },
    userName: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 2,
    },
    userEmail: {
      fontSize: 13,
      color: colors.inkSecondary,
      marginBottom: 6,
    },
    memberPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 12,
      alignSelf: 'flex-start',
    },
    memberPillText: {
      fontSize: 11,
      color: colors.brandPrimary,
      fontWeight: '600',
    },
    signInPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 12,
      alignSelf: 'flex-start',
    },
    signInPillText: {
      color: colors.brandForeground,
      fontSize: 12,
      fontWeight: '700',
    },
    ownerBannerCard: {
      backgroundColor: colors.executiveBg,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: isDark ? colors.borderHairline : '#2E2B27',
      marginBottom: 20,
      ...shadows.card,
    },
    ownerBannerContent: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 12,
    },
    ownerIconCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: 'rgba(46, 196, 160, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(46, 196, 160, 0.30)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    ownerTextCol: {
      flex: 1,
    },
    ownerBannerTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.executiveText,
      marginBottom: 2,
    },
    ownerBannerSubtitle: {
      fontSize: 12,
      color: 'rgba(245, 244, 240, 0.72)',
      lineHeight: 17,
    },
    switchOwnerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.executiveAccent,
      paddingVertical: 10.5,
      borderRadius: 10,
    },
    switchOwnerButtonText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#0A221C',
    },
    section: {
      marginBottom: 20,
    },
    sectionHeader: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginBottom: 8,
      marginLeft: 4,
    },
    menuGroup: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    appearanceBlock: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 12,
    },
    appearanceHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    menuIconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    menuItemLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: colors.inkPrimary,
    },
    menuItemSub: {
      fontSize: 11.5,
      color: colors.inkMuted,
      marginTop: 2,
    },
    menuValueLabel: {
      fontSize: 13,
      color: colors.inkSecondary,
      marginRight: 6,
    },
    unreadCountPill: {
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 12,
      marginRight: 8,
    },
    unreadCountText: {
      color: colors.brandForeground,
      fontSize: 11,
      fontWeight: '700',
    },
    menuDivider: {
      height: 1,
      backgroundColor: colors.borderHairline,
      marginLeft: 64,
    },
    authSection: {
      marginTop: 10,
      marginBottom: 20,
    },
    logoutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      paddingVertical: 14,
      borderRadius: 12,
    },
    logoutButtonText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.danger,
    },
    loginFullButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.brandPrimary,
      paddingVertical: 14,
      borderRadius: 12,
    },
    loginFullButtonText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.brandForeground,
    },
    versionText: {
      textAlign: 'center',
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 8,
    },
  });
