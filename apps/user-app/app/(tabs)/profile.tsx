import React, { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  Alert,
  RefreshControl,
  StatusBar,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import Constants from 'expo-constants';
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
  CurrencyPickerModal,
  HiddenBlockedChatsModal,
  SupportLegalModal,
} from '../../components/account/AccountPickerModals';
import {
  clearCachedUserProfile,
  getAppCurrencyPreference,
  getAppHapticsEnabled,
  getBlockedUserIds,
  getHiddenThreadIds,
  getNotificationPrefs,
  setAppCurrencyPreference,
  setAppHapticsEnabled,
  setNotificationPrefs,
} from '../../utils/localPersistence';
import { refreshUserProfile, useUserProfile } from '../../services/userProfileStore';
import {
  notifyChatPrefsChange,
  subscribeChatPrefsChange,
} from '../../services/chatThreadCache';
import {
  canOpenOwnerAppInstalled,
  openOwnerAppNative,
} from '../../utils/ownerPortalLinks';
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
  const styles = useMemo(() => createStyles(colors, shadows), [colors, shadows]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { profile } = useUserProfile(user?.id);
  const { setPushRegistrationEnabled } = useNotification();
  const { conversations } = useInboxStore(user?.id);

  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const partnerOpenLockRef = useRef(false);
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

  // Live Hub Data & Persisted Preferences
  const [refreshing, setRefreshing] = useState(false);
  const [hiddenBlockedCount, setHiddenBlockedCount] = useState(
    () => getHiddenThreadIds().length + getBlockedUserIds().length
  );
  const [currencyPref, setCurrencyPref] = useState<DisplayCurrency>(() =>
    getAppCurrencyPreference()
  );
  const [notifPrefs, setNotifPrefsState] = useState(() => getNotificationPrefs());
  const [hapticsEnabled, setHapticsEnabledState] = useState(() => getAppHapticsEnabled());

  // Modals State
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [hiddenChatsVisible, setHiddenChatsVisible] = useState(false);
  const [supportModalMode, setSupportModalMode] = useState<'support' | 'privacy' | null>(null);

  const syncLocalSnapshots = useCallback(() => {
    setHiddenBlockedCount(getHiddenThreadIds().length + getBlockedUserIds().length);
    setCurrencyPref(getAppCurrencyPreference());
    setNotifPrefsState(getNotificationPrefs());
    setHapticsEnabledState(getAppHapticsEnabled());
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

  const handleToggleHaptics = useCallback((enabled: boolean) => {
    setAppHapticsEnabled(enabled);
    setHapticsEnabledState(enabled);
    if (enabled) {
      triggerSelectionHaptic();
    }
  }, []);

  const handleSelectCurrency = useCallback((next: DisplayCurrency) => {
    setAppCurrencyPreference(next);
    setCurrencyPref(next);
    triggerSuccessHaptic();
  }, []);

  const handleCacheCleared = useCallback(() => {
    syncLocalSnapshots();
    notifyChatPrefsChange();
  }, [syncLocalSnapshots]);

  const handleOpenOwnerPortal = useCallback(async () => {
    if (partnerOpenLockRef.current) return;
    partnerOpenLockRef.current = true;
    triggerSelectionHaptic();
    try {
      const installed = await canOpenOwnerAppInstalled();
      if (installed) {
        const opened = await openOwnerAppNative();
        if (opened) {
          return;
        }
      }
      router.push('/partner-portal' as any);
    } finally {
      setTimeout(() => {
        partnerOpenLockRef.current = false;
      }, 450);
    }
  }, [router]);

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
  const appVersion = Constants.expoConfig?.version || '1.0.0';

  const firstName = useMemo(() => {
    if (!user) return null;
    const raw =
      profile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name.trim()
        : '');
    if (!raw) return null;
    return raw.split(/\s+/)[0] || null;
  }, [user, profile?.full_name]);

  const listPropertyHeaderPill = useMemo(
    () => (
      <TactilePressable
        onPress={handleOpenOwnerPortal}
        style={styles.headerPartnerPill}
        accessibilityLabel="List a property or open Owner App"
      >
        <Ionicons
          name="business-outline"
          size={13}
          color={colors.brandPrimary}
          style={{ marginRight: 5 }}
        />
        <Text style={styles.headerPartnerPillText}>List Property</Text>
      </TactilePressable>
    ),
    [handleOpenOwnerPortal, styles, colors.brandPrimary]
  );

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
        rightAction={listPropertyHeaderPill}
        hideRightActionOnCollapse={true}
        onPressCollapsed={() => {
          triggerSelectionHaptic();
          scrollRef.current?.scrollTo({ y: 0, animated: true });
        }}
      />

      <Animated.ScrollView
        ref={scrollRef}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: scrollPaddingTop,
            paddingBottom: Math.max(insets.bottom, 20) + 28,
          },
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

        {/* 2. Preferences & Alerts */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Preferences &amp; Alerts</Text>
          <View style={styles.menuGroup}>
            <View style={styles.appearanceBlock}>
              <View style={styles.appearanceHeaderRow}>
                <View style={styles.menuIconBox}>
                  <Ionicons name="contrast-outline" size={18} color={colors.brandPrimary} />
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
              onPress={() => {
                triggerSelectionHaptic();
                setCurrencyModalVisible(true);
              }}
              accessibilityLabel="Select valuation currency"
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="cash-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={styles.menuCopyCol}>
                <Text style={styles.menuItemLabel}>Valuation Currency</Text>
                <Text style={styles.menuItemSub}>Default display on residences</Text>
              </View>
              <View style={styles.valuePill}>
                <Text style={styles.valuePillText}>{currencyLabel}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.inkMuted} />
            </TactilePressable>

            <View style={styles.menuDivider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Ionicons name="notifications-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={styles.menuCopyCol}>
                <Text style={styles.menuItemLabel}>Push Notifications</Text>
                <Text style={styles.menuItemSub}>
                  {user
                    ? 'Tour confirmations & concierge replies'
                    : 'Sign in to register push alerts on this device'}
                </Text>
              </View>
              <Switch
                value={notifPrefs.pushEnabled}
                onValueChange={handleTogglePush}
                ios_backgroundColor={colors.borderHairline}
                trackColor={{ false: colors.borderHairline, true: colors.brandBorder }}
                thumbColor={notifPrefs.pushEnabled ? colors.brandPrimary : colors.surface}
              />
            </View>

            <View style={styles.menuDivider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Ionicons name="pricetag-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={styles.menuCopyCol}>
                <Text style={styles.menuItemLabel}>Price Drop &amp; Match Alerts</Text>
                <Text style={styles.menuItemSub}>Saved boundary &amp; watchlist banners</Text>
              </View>
              <Switch
                value={notifPrefs.priceAlertsEnabled}
                onValueChange={handleTogglePriceAlerts}
                ios_backgroundColor={colors.borderHairline}
                trackColor={{ false: colors.borderHairline, true: colors.brandBorder }}
                thumbColor={notifPrefs.priceAlertsEnabled ? colors.brandPrimary : colors.surface}
              />
            </View>

            <View style={styles.menuDivider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Ionicons name="phone-portrait-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={styles.menuCopyCol}>
                <Text style={styles.menuItemLabel}>Tactile Haptics</Text>
                <Text style={styles.menuItemSub}>Subtle feedback on taps &amp; sliders</Text>
              </View>
              <Switch
                value={hapticsEnabled}
                onValueChange={handleToggleHaptics}
                ios_backgroundColor={colors.borderHairline}
                trackColor={{ false: colors.borderHairline, true: colors.brandBorder }}
                thumbColor={hapticsEnabled ? colors.brandPrimary : colors.surface}
              />
            </View>
          </View>
        </View>

        {/* 3. Support & Privacy */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Support &amp; Privacy</Text>
          <View style={styles.menuGroup}>
            {user ? (
              <>
                <TactilePressable
                  style={styles.menuItem}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setHiddenChatsVisible(true);
                  }}
                  accessibilityLabel="Manage hidden and blocked chats"
                >
                  <View style={styles.menuIconBox}>
                    <Ionicons name="eye-off-outline" size={18} color={colors.inkPrimary} />
                  </View>
                  <View style={styles.menuCopyCol}>
                    <Text style={styles.menuItemLabel}>Hidden &amp; Blocked Chats</Text>
                    <Text style={styles.menuItemSub}>
                      Restore archived threads or unblock contacts
                    </Text>
                  </View>
                  {hiddenBlockedCount > 0 ? (
                    <View style={styles.neutralCountPill}>
                      <Text style={styles.neutralCountText}>{hiddenBlockedCount}</Text>
                    </View>
                  ) : null}
                  <Ionicons name="chevron-forward" size={17} color={colors.inkMuted} />
                </TactilePressable>

                <View style={styles.menuDivider} />
              </>
            ) : null}

            <TactilePressable
              style={styles.menuItem}
              onPress={() => {
                triggerSelectionHaptic();
                setSupportModalMode('support');
              }}
              accessibilityLabel="Open Help Center and FAQ"
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="help-circle-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={styles.menuCopyCol}>
                <Text style={styles.menuItemLabel}>Help Center &amp; RERA FAQ</Text>
                <Text style={styles.menuItemSub}>Verification guides &amp; concierge support</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.inkMuted} />
            </TactilePressable>

            <View style={styles.menuDivider} />

            <TactilePressable
              style={styles.menuItem}
              onPress={() => {
                triggerSelectionHaptic();
                setSupportModalMode('privacy');
              }}
              accessibilityLabel="Open Privacy, Terms and Account Security"
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.inkPrimary} />
              </View>
              <View style={styles.menuCopyCol}>
                <Text style={styles.menuItemLabel}>Privacy, Terms &amp; Security</Text>
                <Text style={styles.menuItemSub}>Password reset, cache clear &amp; RERA notice</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.inkMuted} />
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

        <Text style={styles.versionText}>
          Real Estate Concierge · v{appVersion} · Adriatic Atelier
        </Text>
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
        onCacheCleared={handleCacheCleared}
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

const createStyles = (colors: ThemePalette, shadows: ShadowTokens) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    scrollContent: {
      paddingHorizontal: 16,
    },
    headerPartnerPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    headerPartnerPillText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    section: {
      marginBottom: 20,
    },
    sectionHeader: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.inkMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.7,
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
      paddingHorizontal: 15,
      paddingVertical: 13,
    },
    menuCopyCol: {
      flex: 1,
      paddingRight: 8,
    },
    appearanceBlock: {
      paddingHorizontal: 15,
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
      borderRadius: 11,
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
    valuePill: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      marginRight: 6,
      maxWidth: 112,
    },
    valuePillText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandPrimary,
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
      marginLeft: 63,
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
      fontSize: 11.5,
      color: colors.inkMuted,
      marginTop: 2,
    },
  });
