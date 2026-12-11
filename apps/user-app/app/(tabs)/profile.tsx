import React, { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  Alert,
  Linking,
  RefreshControl,
  StatusBar,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, useInboxStore, supabase } from '@repo/api';
import { useNotification } from '../../context/NotificationContext';
import { LazyTabScreen } from '../../components/navigation/LazyTabScreen';
import { ProfileSkeleton } from '../../components/navigation/TabSkeletons';
import {
  FloatingCollapsibleHeader,
  HEADER_EXPANDED_HEIGHT,
} from '../../components/ui/FloatingCollapsibleHeader';
import { AnimatedSegmentedControl } from '../../components/ui/AnimatedSegmentedControl';
import { TactilePressable } from '../../components/ui/TactilePressable';
import { AuthSheetModal } from '../../components/auth/AuthSheetModal';
import { AccountIdentityCard } from '../../components/account/AccountIdentityCard';
import { EditProfileModal } from '../../components/account/EditProfileModal';
import {
  CityPickerModal,
  CurrencyPickerModal,
  HiddenBlockedChatsModal,
  PREFERRED_CITY_OPTIONS,
  SupportLegalModal,
} from '../../components/account/AccountPickerModals';
import {
  clearCachedUserProfile,
  getAppCityPreference,
  getAppCurrencyPreference,
  getBlockedUserIds,
  getHiddenThreadIds,
  getNotificationPrefs,
  setAppCityPreference,
  setAppCurrencyPreference,
  setNotificationPrefs,
  type PreferredCityFilter,
} from '../../utils/localPersistence';
import { refreshUserProfile, useUserProfile } from '../../services/userProfileStore';
import { subscribeChatPrefsChange } from '../../services/chatThreadCache';
import { DISPLAY_CURRENCY_OPTIONS, type DisplayCurrency } from '../../utils/currency';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
import {
  RADII,
  type ShadowTokens,
  type ThemePalette,
  type ThemePreference,
} from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';

const APPEARANCE_OPTIONS = [
  { key: 'light', label: 'Light', icon: 'sunny-outline' as const },
  { key: 'dark', label: 'Dark', icon: 'moon-outline' as const },
  { key: 'system', label: 'System', icon: 'phone-portrait-outline' as const },
] as const;

const AccountScreenContent = React.memo(function AccountScreenContent() {
  const { colors, shadows, isDark, preference, setPreference } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { profile } = useUserProfile(user?.id);
  const { setPushRegistrationEnabled } = useNotification();
  const { conversations } = useInboxStore(user?.id);

  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const scrollY = useSharedValue(0);

  useEffect(() => {
    return () => {
      cancelAnimation(scrollY);
    };
  }, [scrollY]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  // Live Hub Data
  const [refreshing, setRefreshing] = useState(false);
  const [hiddenBlockedCount, setHiddenBlockedCount] = useState(
    () => getHiddenThreadIds().length + getBlockedUserIds().length
  );

  // Persisted App Preferences
  const [currencyPref, setCurrencyPref] = useState<DisplayCurrency>(() =>
    getAppCurrencyPreference()
  );
  const [cityPref, setCityPref] = useState<PreferredCityFilter>(() => getAppCityPreference());
  const [notifPrefs, setNotifPrefsState] = useState(() => getNotificationPrefs());

  // Modals State
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [cityModalVisible, setCityModalVisible] = useState(false);
  const [hiddenChatsVisible, setHiddenChatsVisible] = useState(false);
  const [supportModalMode, setSupportModalMode] = useState<'support' | 'privacy' | null>(null);

  const syncLocalSnapshots = useCallback(() => {
    setHiddenBlockedCount(getHiddenThreadIds().length + getBlockedUserIds().length);
    setCurrencyPref(getAppCurrencyPreference());
    setCityPref(getAppCityPreference());
    setNotifPrefsState(getNotificationPrefs());
  }, []);

  const syncRemoteActivity = useCallback(async () => {
    if (!user?.id) {
      return;
    }

    try {
      await refreshUserProfile(user.id, true);
    } catch (err) {
      console.warn('Error refreshing account hub profile:', err);
    }
  }, [user?.id]);

  useEffect(() => {
    const unsubChatPrefs = subscribeChatPrefsChange(() => {
      setHiddenBlockedCount(getHiddenThreadIds().length + getBlockedUserIds().length);
    });
    return () => {
      unsubChatPrefs();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      syncLocalSnapshots();
      void syncRemoteActivity();
    }, [syncLocalSnapshots, syncRemoteActivity])
  );

  useEffect(() => {
    void syncRemoteActivity();
  }, [syncRemoteActivity]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    syncLocalSnapshots();
    await syncRemoteActivity();
    setRefreshing(false);
  }, [syncLocalSnapshots, syncRemoteActivity]);

  const handleTogglePush = useCallback(
    (enabled: boolean) => {
      triggerSelectionHaptic();
      const updated = setNotificationPrefs({ pushEnabled: enabled });
      setNotifPrefsState(updated);
      void setPushRegistrationEnabled(enabled);
    },
    [setPushRegistrationEnabled]
  );

  const handleTogglePriceAlerts = useCallback((enabled: boolean) => {
    triggerSelectionHaptic();
    const updated = setNotificationPrefs({ priceAlertsEnabled: enabled });
    setNotifPrefsState(updated);
  }, []);

  const handleSelectCurrency = useCallback((next: DisplayCurrency) => {
    setAppCurrencyPreference(next);
    setCurrencyPref(next);
    triggerSuccessHaptic();
  }, []);

  const handleSelectCity = useCallback((next: PreferredCityFilter) => {
    setAppCityPreference(next);
    setCityPref(next);
    triggerSuccessHaptic();
  }, []);

  const handleSwitchToOwnerApp = useCallback(() => {
    triggerSelectionHaptic();
    Alert.alert(
      'Switch to Owner Portal',
      'Property owner or advisor? Open the Owner App to publish listings, manage leads, and inspect analytics.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Owner App',
          onPress: async () => {
            try {
              const canOpenNative = await Linking.canOpenURL('ownerapp://');
              if (canOpenNative) {
                await Linking.openURL('ownerapp://');
                return;
              }
            } catch {
              // Fall through to Expo LAN deep link
            }
            Linking.openURL('exp://127.0.0.1:8082').catch(() => {
              Alert.alert(
                'Owner App',
                'Launch the Owner App in your environment (apps/owner-app on port 8082) or install the Owner build.'
              );
            });
          },
        },
      ]
    );
  }, []);

  const handleLogout = useCallback(() => {
    triggerSelectionHaptic();
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            const currentId = user?.id;
            await supabase.auth.signOut();
            clearCachedUserProfile(currentId);
            triggerSuccessHaptic();
          } catch (error) {
            console.error('Logout error:', error);
            Alert.alert('Error', 'Failed to sign out. Please try again.');
          }
        },
      },
    ]);
  }, [user?.id]);

  const appearanceCaption =
    preference === 'system'
      ? `Following system (${isDark ? 'Dark' : 'Light'})`
      : isDark
        ? 'Deep Basalt · Dark'
        : 'Warm Travertine · Light';

  const currencyLabel =
    DISPLAY_CURRENCY_OPTIONS.find((opt) => opt.code === currencyPref)?.label || '₹ INR';
  const cityLabel =
    PREFERRED_CITY_OPTIONS.find((opt) => opt.id === cityPref)?.label || 'All India';

  const firstName = useMemo(() => {
    if (!user) return null;
    const raw =
      profile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : '');
    if (!raw) return null;
    return raw.split(/\s+/)[0] || null;
  }, [user, profile?.full_name]);

  const scrollPaddingTop = insets.top + HEADER_EXPANDED_HEIGHT + 8;

  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <FloatingCollapsibleHeader
        scrollY={scrollY}
        eyebrow={
          firstName ? `WELCOME BACK, ${firstName.toUpperCase()}` : 'REAL ESTATE CONCIERGE'
        }
        title="Account"
        onPressCollapsed={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
      />

      <Animated.ScrollView
        ref={scrollRef}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: scrollPaddingTop },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.brandPrimary}
            colors={[colors.brandPrimary]}
            progressViewOffset={scrollPaddingTop}
          />
        }
      >
        {/* 1. Identity Hero (or Guest Onboarding) */}
        <AccountIdentityCard
          user={user}
          profile={profile}
          onPressEditProfile={() => setEditProfileVisible(true)}
          onPressSignIn={() => {
            setAuthMode('login');
            setAuthModalVisible(true);
          }}
          onPressSignUp={() => {
            setAuthMode('signup');
            setAuthModalVisible(true);
          }}
        />

        {/* 2. Preferences & Discovery */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Preferences &amp; Discovery</Text>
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

            <TactilePressable
              style={styles.menuItem}
              onPress={() => setCurrencyModalVisible(true)}
              accessibilityLabel="Select valuation currency"
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="cash-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuItemLabel}>Valuation Currency</Text>
                <Text style={styles.menuItemSub}>Initial display on residence pages</Text>
              </View>
              <Text style={styles.menuValueLabel}>{currencyLabel}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TactilePressable>

            <View style={styles.menuDivider} />

            <TactilePressable
              style={styles.menuItem}
              onPress={() => setCityModalVisible(true)}
              accessibilityLabel="Select preferred home city"
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="location-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuItemLabel}>Preferred Market</Text>
                <Text style={styles.menuItemSub}>Default city in Curated For You</Text>
              </View>
              <Text style={styles.menuValueLabel}>{cityLabel}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TactilePressable>

            <View style={styles.menuDivider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Ionicons name="notifications-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuItemLabel}>Push Notifications</Text>
                <Text style={styles.menuItemSub}>Tour confirmations &amp; concierge replies</Text>
              </View>
              <Switch
                value={notifPrefs.pushEnabled}
                onValueChange={handleTogglePush}
                trackColor={{ false: colors.borderHairline, true: colors.brandBorder }}
                thumbColor={notifPrefs.pushEnabled ? colors.brandPrimary : colors.surface}
              />
            </View>

            <View style={styles.menuDivider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Ionicons name="pricetag-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuItemLabel}>Price Drop &amp; Match Alerts</Text>
                <Text style={styles.menuItemSub}>Saved boundary &amp; watchlist updates</Text>
              </View>
              <Switch
                value={notifPrefs.priceAlertsEnabled}
                onValueChange={handleTogglePriceAlerts}
                trackColor={{ false: colors.borderHairline, true: colors.brandBorder }}
                thumbColor={notifPrefs.priceAlertsEnabled ? colors.brandPrimary : colors.surface}
              />
            </View>
          </View>
        </View>

        {/* 3. Concierge & Chat Privacy */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Concierge &amp; Privacy</Text>
          <View style={styles.menuGroup}>
            <TactilePressable
              style={styles.menuItem}
              onPress={() => setHiddenChatsVisible(true)}
              accessibilityLabel="Manage hidden and blocked chats"
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="eye-off-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuItemLabel}>Hidden &amp; Blocked Chats</Text>
                <Text style={styles.menuItemSub}>Restore archived threads or unblock contacts</Text>
              </View>
              {hiddenBlockedCount > 0 ? (
                <View style={styles.neutralCountPill}>
                  <Text style={styles.neutralCountText}>{hiddenBlockedCount}</Text>
                </View>
              ) : null}
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TactilePressable>
          </View>
        </View>

        {/* 6. Compact Executive Obsidian Partner / Owner Portal Card */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Partner &amp; Listing Portal</Text>
          <View style={styles.ownerBannerCard}>
            <View style={styles.ownerBannerRow}>
              <View style={styles.ownerIconCircle}>
                <Ionicons name="business" size={20} color={colors.executiveAccent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.ownerBannerTitle}>Listing a Property?</Text>
                <Text style={styles.ownerBannerSubtitle}>
                  Switch to Owner Portal to publish residences, manage leads &amp; view analytics.
                </Text>
              </View>
            </View>
            <TactilePressable
              style={styles.switchOwnerButton}
              onPress={handleSwitchToOwnerApp}
              accessibilityLabel="Switch to Owner Portal"
            >
              <Text style={styles.switchOwnerButtonText}>Open Owner Portal</Text>
              <Ionicons
                name="swap-horizontal"
                size={16}
                color="#0B1618"
                style={{ marginLeft: 6 }}
              />
            </TactilePressable>
          </View>
        </View>

        {/* 7. Support, Legal & Security */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Support &amp; Security</Text>
          <View style={styles.menuGroup}>
            <TactilePressable
              style={styles.menuItem}
              onPress={() => setSupportModalMode('support')}
              accessibilityLabel="Open Help Center and FAQ"
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="help-circle-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuItemLabel}>Help Center &amp; RERA FAQ</Text>
                <Text style={styles.menuItemSub}>Verification guides &amp; concierge support</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TactilePressable>

            <View style={styles.menuDivider} />

            <TactilePressable
              style={styles.menuItem}
              onPress={() => setSupportModalMode('privacy')}
              accessibilityLabel="Open Privacy, Terms and Account Security"
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuItemLabel}>Privacy, Terms &amp; Security</Text>
                <Text style={styles.menuItemSub}>Password reset, cache clear &amp; RERA notice</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </TactilePressable>
          </View>
        </View>

        {user ? (
          <View style={styles.authSection}>
            <TactilePressable
              style={styles.logoutButton}
              onPress={handleLogout}
              accessibilityLabel="Sign out of account"
            >
              <Ionicons
                name="log-out-outline"
                size={18}
                color={colors.danger}
                style={{ marginRight: 8 }}
              />
              <Text style={styles.logoutButtonText}>Sign Out</Text>
            </TactilePressable>
          </View>
        ) : null}

        <Text style={styles.versionText}>Real Estate Concierge · Adriatic Atelier Edition</Text>
      </Animated.ScrollView>

      {/* Modals */}
      <AuthSheetModal
        visible={authModalVisible}
        initialMode={authMode}
        onClose={() => setAuthModalVisible(false)}
      />

      <EditProfileModal
        visible={editProfileVisible}
        user={user}
        profile={profile}
        onClose={() => setEditProfileVisible(false)}
      />

      <CurrencyPickerModal
        visible={currencyModalVisible}
        selectedCurrency={currencyPref}
        onSelect={handleSelectCurrency}
        onClose={() => setCurrencyModalVisible(false)}
      />

      <CityPickerModal
        visible={cityModalVisible}
        selectedCity={cityPref}
        onSelect={handleSelectCity}
        onClose={() => setCityModalVisible(false)}
      />

      <HiddenBlockedChatsModal
        visible={hiddenChatsVisible}
        conversations={conversations}
        onClose={() => setHiddenChatsVisible(false)}
        onChanged={() =>
          setHiddenBlockedCount(getHiddenThreadIds().length + getBlockedUserIds().length)
        }
      />

      <SupportLegalModal
        visible={supportModalMode !== null}
        mode={supportModalMode ?? 'support'}
        userEmail={user?.email}
        userId={user?.id}
        onClose={() => setSupportModalMode(null)}
      />
    </View>
  );
});

const ProfileScreen = React.memo(function ProfileScreen() {
  return (
    <LazyTabScreen
      component={AccountScreenContent}
      respectTopInset={true}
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
      paddingHorizontal: 16,
      paddingBottom: 40,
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
      borderRadius: RADII.group,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      ...shadows.card,
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 13.5,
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
      fontSize: 14.5,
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
      fontWeight: '700',
      color: colors.brandPrimary,
      marginRight: 6,
    },
    neutralCountPill: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
      marginRight: 8,
    },
    neutralCountText: {
      color: colors.inkSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    menuDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderHairline,
      marginLeft: 64,
    },
    ownerBannerCard: {
      backgroundColor: colors.executiveBg,
      borderRadius: RADII.group,
      padding: 15,
      borderWidth: 1,
      borderColor: isDark ? colors.borderHairline : '#2A393F',
      ...shadows.card,
    },
    ownerBannerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    ownerIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(56, 186, 200, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(56, 186, 200, 0.34)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    ownerBannerTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.executiveText,
      marginBottom: 2,
    },
    ownerBannerSubtitle: {
      fontSize: 12,
      color: 'rgba(245, 244, 240, 0.74)',
      lineHeight: 16.5,
    },
    switchOwnerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.executiveAccent,
      paddingVertical: 11,
      borderRadius: 11,
    },
    switchOwnerButtonText: {
      fontSize: 13.5,
      fontWeight: '800',
      color: '#0B1618',
    },
    authSection: {
      marginBottom: 18,
    },
    logoutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      paddingVertical: 14,
      borderRadius: RADII.button,
    },
    logoutButtonText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.danger,
    },
    versionText: {
      textAlign: 'center',
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 4,
    },
  });
