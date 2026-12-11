import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { requestPasswordReset, type Conversation } from '@repo/api';
import {
  DISPLAY_CURRENCY_OPTIONS,
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';
import {
  clearUserLocalCaches,
  getBlockedUserIds,
  getHiddenThreadIds,
  unblockUserId,
  unhideThreadId,
  type PreferredCityFilter,
} from '../../utils/localPersistence';
import { notifyChatPrefsChange } from '../../services/chatThreadCache';
import { RADII, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';

interface SheetScaffoldProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

const AccountSheetScaffold: React.FC<SheetScaffoldProps> = ({
  visible,
  title,
  subtitle,
  onClose,
  children,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.topBar}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.topTitle}>{title}</Text>
              {subtitle ? <Text style={styles.topSubtitle}>{subtitle}</Text> : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel={`Close ${title}`}
            >
              <Ionicons name="close" size={20} color={colors.inkPrimary} />
            </TouchableOpacity>
          </View>
          <ScrollView
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 1. Default Display Currency Sheet
// ---------------------------------------------------------------------------

const CURRENCY_DESCRIPTIONS: Record<DisplayCurrency, string> = {
  INR: 'Primary Indian Rupee notation (₹ Lakh & Crore)',
  USD: 'US Dollar NRI reference conversion on all residences',
  AED: 'UAE Dirham NRI reference conversion on all residences',
};

export interface CurrencyPickerModalProps {
  visible: boolean;
  selectedCurrency: DisplayCurrency;
  onSelect: (currency: DisplayCurrency) => void;
  onClose: () => void;
}

export const CurrencyPickerModal: React.FC<CurrencyPickerModalProps> = ({
  visible,
  selectedCurrency,
  onSelect,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <AccountSheetScaffold
      visible={visible}
      title="Valuation Currency"
      subtitle="Applied across Property Details & Recently Viewed comparisons"
      onClose={onClose}
    >
      <View style={styles.optionsList}>
        {DISPLAY_CURRENCY_OPTIONS.map((opt) => {
          const active = opt.code === selectedCurrency;
          const preview = formatPriceInCurrency(32000000, opt.code, 'SALE', true);
          return (
            <TouchableOpacity
              key={opt.code}
              style={[styles.optionCard, active && styles.optionCardActive]}
              onPress={() => {
                triggerSelectionHaptic();
                onSelect(opt.code);
                onClose();
              }}
              activeOpacity={0.8}
            >
              <View style={{ flex: 1 }}>
                <View style={styles.optionTitleRow}>
                  <Text style={styles.optionTitle}>{opt.label}</Text>
                  <View style={styles.previewChip}>
                    <Text style={styles.previewChipText}>e.g. {preview}</Text>
                  </View>
                </View>
                <Text style={styles.optionDesc}>{CURRENCY_DESCRIPTIONS[opt.code]}</Text>
              </View>
              <Ionicons
                name={active ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={active ? colors.brandPrimary : colors.inkSubtle}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </AccountSheetScaffold>
  );
};

// ---------------------------------------------------------------------------
// 2. Preferred Home City Sheet
// ---------------------------------------------------------------------------

export const PREFERRED_CITY_OPTIONS: readonly {
  id: PreferredCityFilter;
  label: string;
  regionHint: string;
}[] = [
  { id: 'all', label: 'All India', regionHint: 'Curated luxury across 5 premier markets' },
  { id: 'mumbai', label: 'Mumbai', regionHint: 'Worli, Bandra West, Altamount & Malabar Hill' },
  { id: 'bangalore', label: 'Bangalore', regionHint: 'Indiranagar, Koramangala & Devanahalli' },
  { id: 'delhi', label: 'New Delhi', regionHint: 'Lutyens, Vasant Vihar & Golf Course Road' },
  { id: 'goa', label: 'Goa', regionHint: 'Assagao, Anjuna & coastal heritage villas' },
  { id: 'ranchi', label: 'Ranchi', regionHint: 'Kanke Lake, Morabadi & premier enclaves' },
];

export interface CityPickerModalProps {
  visible: boolean;
  selectedCity: PreferredCityFilter;
  onSelect: (city: PreferredCityFilter) => void;
  onClose: () => void;
}

export const CityPickerModal: React.FC<CityPickerModalProps> = ({
  visible,
  selectedCity,
  onSelect,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <AccountSheetScaffold
      visible={visible}
      title="Preferred Market"
      subtitle="Initializes your Curated For You discovery feed"
      onClose={onClose}
    >
      <View style={styles.optionsList}>
        {PREFERRED_CITY_OPTIONS.map((city) => {
          const active = city.id === selectedCity;
          return (
            <TouchableOpacity
              key={city.id}
              style={[styles.optionCard, active && styles.optionCardActive]}
              onPress={() => {
                triggerSelectionHaptic();
                onSelect(city.id);
                onClose();
              }}
              activeOpacity={0.8}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>{city.label}</Text>
                <Text style={styles.optionDesc}>{city.regionHint}</Text>
              </View>
              <Ionicons
                name={active ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={active ? colors.brandPrimary : colors.inkSubtle}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </AccountSheetScaffold>
  );
};

// ---------------------------------------------------------------------------
// 3. Hidden & Blocked Chats Manager
// ---------------------------------------------------------------------------

export interface HiddenBlockedChatsModalProps {
  visible: boolean;
  conversations: Conversation[];
  onClose: () => void;
  onChanged: () => void;
}

export const HiddenBlockedChatsModal: React.FC<HiddenBlockedChatsModalProps> = ({
  visible,
  conversations,
  onClose,
  onChanged,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);

  useEffect(() => {
    if (visible) {
      setHiddenIds(getHiddenThreadIds());
      setBlockedIds(getBlockedUserIds());
    }
  }, [visible]);

  const convById = useMemo(() => {
    const map = new Map<string, Conversation>();
    for (const conv of conversations) {
      map.set(conv.id, conv);
    }
    return map;
  }, [conversations]);

  const ownerById = useMemo(() => {
    const map = new Map<string, string>();
    for (const conv of conversations) {
      if (conv.owner_id && conv.owner?.full_name) {
        map.set(conv.owner_id, conv.owner.full_name);
      }
      if (conv.buyer_id && conv.buyer?.full_name) {
        map.set(conv.buyer_id, conv.buyer.full_name);
      }
    }
    return map;
  }, [conversations]);

  const handleUnhide = (threadId: string) => {
    triggerSuccessHaptic();
    unhideThreadId(threadId);
    notifyChatPrefsChange();
    setHiddenIds(getHiddenThreadIds());
    onChanged();
  };

  const handleUnblock = (userId: string) => {
    triggerSuccessHaptic();
    unblockUserId(userId);
    notifyChatPrefsChange();
    setBlockedIds(getBlockedUserIds());
    onChanged();
  };

  const isEmpty = hiddenIds.length === 0 && blockedIds.length === 0;

  return (
    <AccountSheetScaffold
      visible={visible}
      title="Hidden & Blocked Chats"
      subtitle="Restore archived concierge conversations or unblock advisors"
      onClose={onClose}
    >
      {isEmpty ? (
        <View style={styles.emptyBox}>
          <Ionicons name="shield-checkmark-outline" size={32} color={colors.brandPrimary} />
          <Text style={styles.emptyBoxTitle}>All clear</Text>
          <Text style={styles.emptyBoxText}>
            You have no hidden threads or blocked advisors right now.
          </Text>
        </View>
      ) : (
        <View style={styles.optionsList}>
          {hiddenIds.length > 0 ? (
            <>
              <Text style={styles.subGroupTitle}>Hidden Threads ({hiddenIds.length})</Text>
              {hiddenIds.map((id) => {
                const conv = convById.get(id);
                const title =
                  conv?.properties?.title ||
                  conv?.owner?.full_name ||
                  `Thread ${id.slice(0, 8)}`;
                return (
                  <View key={`hide-${id}`} style={styles.manageRow}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={styles.optionTitle} numberOfLines={1}>
                        {title}
                      </Text>
                      <Text style={styles.optionDesc} numberOfLines={1}>
                        Hidden from your Concierge inbox
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.restoreBtn}
                      onPress={() => handleUnhide(id)}
                    >
                      <Text style={styles.restoreBtnText}>Unhide</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </>
          ) : null}

          {blockedIds.length > 0 ? (
            <>
              <Text style={[styles.subGroupTitle, { marginTop: hiddenIds.length > 0 ? 14 : 0 }]}>
                Blocked Contacts ({blockedIds.length})
              </Text>
              {blockedIds.map((uid) => {
                const label = ownerById.get(uid) || `Advisor ${uid.slice(0, 8)}`;
                return (
                  <View key={`block-${uid}`} style={styles.manageRow}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={styles.optionTitle} numberOfLines={1}>
                        {label}
                      </Text>
                      <Text style={styles.optionDesc} numberOfLines={1}>
                        Messages muted in your inbox
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.restoreBtn}
                      onPress={() => handleUnblock(uid)}
                    >
                      <Text style={styles.restoreBtnText}>Unblock</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </>
          ) : null}
        </View>
      )}
    </AccountSheetScaffold>
  );
};

// ---------------------------------------------------------------------------
// 4. Support, Legal & Account Security Sheet
// ---------------------------------------------------------------------------

export interface SupportLegalModalProps {
  visible: boolean;
  mode: 'support' | 'privacy';
  userEmail?: string | null;
  userId?: string | null;
  onCacheCleared?: () => void;
  onClose: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'How are RERA Verified badges confirmed?',
    a: 'Listings displaying Botanical Pine RERA badges undergo ownership deed and registration ID review in our moderation console before receiving verified status.',
  },
  {
    q: 'How do Saved Search Boundary Alerts work?',
    a: 'Draw a custom polygon or select filters on the Explore map, tap Save Search, and our edge matcher notifies you when matching properties publish or drop in price.',
  },
  {
    q: 'Can NRI buyers compare USD or AED valuations?',
    a: 'Yes—set your default Valuation Currency under Account Preferences or toggle ₹ INR / US$ / AED directly on any Property Detail page.',
  },
] as const;

export const SupportLegalModal: React.FC<SupportLegalModalProps> = ({
  visible,
  mode,
  userEmail,
  userId,
  onCacheCleared,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [sendingReset, setSendingReset] = useState(false);

  const handlePasswordReset = async () => {
    if (!userEmail) return;
    setSendingReset(true);
    try {
      const res = await requestPasswordReset(userEmail);
      if (!res.success) {
        throw new Error(res.error?.message || 'Unable to send password reset email.');
      }
      triggerSuccessHaptic();
      Alert.alert(
        'Reset Link Sent',
        `A password reset link has been sent to ${userEmail}.`
      );
    } catch (err: any) {
      Alert.alert('Reset Failed', err?.message || 'Please try again later.');
    } finally {
      setSendingReset(false);
    }
  };

  const handleClearCache = () => {
    Alert.alert(
      'Clear Local App Cache',
      'This clears your Recently Viewed residences and offline chat snapshots on this device while keeping you signed in.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Cache',
          style: 'destructive',
          onPress: () => {
            clearUserLocalCaches(userId);
            triggerSuccessHaptic();
            onCacheCleared?.();
            Alert.alert('Cleared', 'Local device cache has been cleared.');
          },
        },
      ]
    );
  };

  const handleRequestDeletion = () => {
    const subject = encodeURIComponent('Account Deletion Request — Real Estate Concierge');
    const body = encodeURIComponent(
      `Please delete my account and associated profile data.\n\nAccount Email: ${userEmail || 'N/A'}\nUser ID: ${userId || 'N/A'}`
    );
    Linking.openURL(`mailto:support@realestate.com?subject=${subject}&body=${body}`).catch(() => {
      Alert.alert(
        'Request Account Deletion',
        'Email support@realestate.com from your registered address to request permanent account deletion.'
      );
    });
  };

  if (mode === 'support') {
    return (
      <AccountSheetScaffold
        visible={visible}
        title="Help Center & FAQ"
        subtitle="Real Estate Concierge · 24/7 Advisor Assistance"
        onClose={onClose}
      >
        <View style={styles.optionsList}>
          {FAQ_ITEMS.map((item) => (
            <View key={item.q} style={styles.infoCard}>
              <Text style={styles.optionTitle}>{item.q}</Text>
              <Text style={styles.infoBody}>{item.a}</Text>
            </View>
          ))}

          <TouchableOpacity
            style={styles.primarySheetBtn}
            onPress={() => {
              Linking.openURL('mailto:support@realestate.com?subject=Concierge%20Support').catch(
                () =>
                  Alert.alert(
                    'Concierge Support',
                    'Reach our team anytime at support@realestate.com'
                  )
              );
            }}
            activeOpacity={0.85}
          >
            <Ionicons
              name="mail-outline"
              size={18}
              color={colors.brandForeground}
              style={{ marginRight: 8 }}
            />
            <Text style={styles.primarySheetBtnText}>Contact Concierge Support</Text>
          </TouchableOpacity>
        </View>
      </AccountSheetScaffold>
    );
  }

  return (
    <AccountSheetScaffold
      visible={visible}
      title="Privacy, Terms & Security"
      subtitle="Data protection, RERA disclosures & account controls"
      onClose={onClose}
    >
      <View style={styles.optionsList}>
        <View style={styles.infoCard}>
          <Text style={styles.optionTitle}>Privacy &amp; Data Protection</Text>
          <Text style={styles.infoBody}>
            Your enquiries, saved searches, and media attachments are protected by Row-Level Security and private signed attachment URLs. We never share your contact information outside conversations or enquiries you initiate.
          </Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.optionTitle}>RERA &amp; Stamp Duty Notice</Text>
          <Text style={styles.infoBody}>
            Stamp duty, registration estimates, and NRI FX equivalents are indicative guides. Always review registered RERA filings and title deeds before executing agreements.
          </Text>
        </View>

        <Text style={[styles.subGroupTitle, { marginTop: 8 }]}>Account Controls</Text>

        {userEmail ? (
          <TouchableOpacity
            style={styles.actionRowCard}
            onPress={handlePasswordReset}
            disabled={sendingReset}
            activeOpacity={0.8}
          >
            <Ionicons name="key-outline" size={18} color={colors.brandPrimary} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.optionTitle}>Send Password Reset Email</Text>
              <Text style={styles.optionDesc}>Receive a secure reset link at {userEmail}</Text>
            </View>
            {sendingReset ? (
              <ActivityIndicator size="small" color={colors.brandPrimary} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            )}
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={styles.actionRowCard}
          onPress={handleClearCache}
          activeOpacity={0.8}
        >
          <Ionicons name="trash-bin-outline" size={18} color={colors.inkPrimary} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.optionTitle}>Clear Local Cache &amp; History</Text>
            <Text style={styles.optionDesc}>
              Remove Recently Viewed items and offline chat snapshots
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
        </TouchableOpacity>

        {userEmail ? (
          <TouchableOpacity
            style={[styles.actionRowCard, { borderColor: colors.dangerBorder }]}
            onPress={handleRequestDeletion}
            activeOpacity={0.8}
          >
            <Ionicons name="person-remove-outline" size={18} color={colors.danger} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.optionTitle, { color: colors.danger }]}>
                Request Account Deletion
              </Text>
              <Text style={styles.optionDesc}>
                Contact support to permanently erase your account
              </Text>
            </View>
            <Ionicons name="open-outline" size={16} color={colors.danger} />
          </TouchableOpacity>
        ) : null}
      </View>
    </AccountSheetScaffold>
  );
};

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
      backgroundColor: colors.surface,
    },
    topTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    topSubtitle: {
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 2,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      padding: 16,
      paddingBottom: 40,
    },
    optionsList: {
      gap: 10,
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 15,
      padding: 14,
    },
    optionCardActive: {
      borderColor: colors.brandPrimary,
      backgroundColor: colors.brandSoft,
    },
    optionTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 2,
    },
    optionTitle: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    optionDesc: {
      fontSize: 12,
      color: colors.inkSecondary,
      marginTop: 2,
    },
    previewChip: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
    },
    previewChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 44,
      paddingHorizontal: 24,
      backgroundColor: colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    emptyBoxTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.inkPrimary,
      marginTop: 10,
      marginBottom: 4,
    },
    emptyBoxText: {
      fontSize: 13,
      color: colors.inkSecondary,
      textAlign: 'center',
      lineHeight: 18,
    },
    subGroupTitle: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.inkMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginLeft: 2,
    },
    manageRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 14,
      padding: 14,
    },
    restoreBtn: {
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
    },
    restoreBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    infoCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 15,
      padding: 14,
      gap: 5,
    },
    infoBody: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.inkSecondary,
    },
    primarySheetBtn: {
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.button,
      paddingVertical: 14,
    },
    primarySheetBtnText: {
      fontSize: 14.5,
      fontWeight: '800',
      color: colors.brandForeground,
    },
    actionRowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 14,
      padding: 14,
    },
  });
