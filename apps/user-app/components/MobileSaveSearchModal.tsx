import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  Switch,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Polygon } from 'react-native-svg';
import { useAuth } from '@repo/api';
import { savedSearchesStore, SavedSearchItem } from '../services/savedSearchesStore';
import { SPRINGS } from '../theme/tokens';
import { useAppTheme } from '../theme/ThemeProvider';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  FilterListingMode,
  MobileFilterState,
  generateSmartSearchName,
  getFilterSummaryBadges,
} from '../utils/propertyFilters';
import {
  SaveSearchHeartLensIcon,
  SearchClearCircleIcon,
} from './map/MapActionIcons';

export interface MobileSaveSearchModalProps {
  visible: boolean;
  onClose: () => void;
  searchQuery?: string;
  regionName?: string;
  modalFilters?: MobileFilterState;
  activeQuickFilter?: string;
  drawnPolygon?: Array<{ latitude: number; longitude: number }> | null;
  existingSearchId?: string | null;
  matchCount?: number;
  onSaved?: (savedItem: SavedSearchItem) => void;
  onDeleted?: (deletedId: string) => void;
}

type NotificationFreq = 'INSTANT' | 'DAILY' | 'NEVER';

const FREQ_OPTIONS: ReadonlyArray<{
  id: NotificationFreq;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'INSTANT', label: 'Instant', icon: 'flash-outline' },
  { id: 'DAILY', label: 'Daily', icon: 'calendar-outline' },
  { id: 'NEVER', label: 'Off', icon: 'notifications-off-outline' },
];

const CURATED_NAME_SUGGESTIONS = [
  'Dream Residence',
  'Family Home',
  'High ROI Pick',
  'Waterfront Luxury',
  'City Penthouse',
];

export const MobileSaveSearchModal: React.FC<MobileSaveSearchModalProps> = ({
  visible,
  onClose,
  searchQuery = '',
  regionName = '',
  modalFilters = {},
  activeQuickFilter = 'rent',
  drawnPolygon = null,
  existingSearchId = null,
  matchCount,
  onSaved,
  onDeleted,
}) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors, isDark, shadows } = useAppTheme();

  const existingSearch = useMemo(
    () =>
      existingSearchId
        ? savedSearchesStore.getSearches().find((s) => s.id === existingSearchId) || null
        : null,
    [existingSearchId, visible]
  );

  const effectiveFilters: MobileFilterState = useMemo(
    () =>
      ((existingSearch?.filters as MobileFilterState | undefined) || modalFilters || {}),
    [existingSearch, modalFilters]
  );

  const effectiveQuery =
    existingSearch?.query ?? existingSearch?.search_query ?? searchQuery ?? '';

  const effectivePolygon =
    (existingSearch?.polygon as Array<{ latitude: number; longitude: number }> | null | undefined) ??
    (existingSearch?.boundary as Array<{ latitude: number; longitude: number }> | null | undefined) ??
    drawnPolygon ??
    null;

  const effectiveMode: FilterListingMode = useMemo(() => {
    const raw =
      effectiveFilters.list_type ||
      (activeQuickFilter?.toLowerCase() === 'sale' ? 'SALE' : 'RENT');
    return raw === 'SALE' ? 'SALE' : 'RENT';
  }, [effectiveFilters.list_type, activeQuickFilter]);

  const smartDefaultName = useMemo(
    () =>
      generateSmartSearchName(
        { ...effectiveFilters, list_type: effectiveMode },
        regionName,
        effectiveQuery,
        Boolean(effectivePolygon && effectivePolygon.length > 0)
      ),
    [effectiveFilters, effectiveMode, regionName, effectiveQuery, effectivePolygon]
  );

  const nameSuggestions = useMemo(() => {
    const list = [smartDefaultName, ...CURATED_NAME_SUGGESTIONS];
    return Array.from(new Set(list.filter(Boolean)));
  }, [smartDefaultName]);

  const [searchName, setSearchName] = useState(smartDefaultName);
  const [notificationFrequency, setNotificationFrequency] =
    useState<NotificationFreq>('INSTANT');
  const [alertNewMatches, setAlertNewMatches] = useState(true);
  const [alertPriceDrop, setAlertPriceDrop] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const scrollY = useSharedValue(0);
  const sheetTranslateY = useSharedValue(360);

  // iOS 27 Full-Pill frequency segmented switcher animation
  const [freqTrackWidth, setFreqTrackWidth] = useState(328);
  const freqIndex = FREQ_OPTIONS.findIndex((o) => o.id === notificationFrequency);
  const freqIndexSV = useSharedValue(Math.max(0, freqIndex));

  useEffect(() => {
    const idx = Math.max(0, FREQ_OPTIONS.findIndex((o) => o.id === notificationFrequency));
    freqIndexSV.value = withSpring(idx, {
      ...SPRINGS.snappy,
      damping: 22,
      stiffness: 280,
    });
  }, [notificationFrequency, freqIndexSV]);

  const handleFreqLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 60) setFreqTrackWidth(w);
  }, []);

  const freqCapsuleWidth = Math.max(70, (freqTrackWidth - 8) / FREQ_OPTIONS.length);
  const freqCapsuleStyle = useAnimatedStyle(() => ({
    width: freqCapsuleWidth,
    transform: [{ translateX: freqIndexSV.value * freqCapsuleWidth }],
  }));

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });

  const headerHairlineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 14], [0, 1], Extrapolation.CLAMP),
  }));

  useEffect(() => {
    if (!visible) {
      sheetTranslateY.value = 360;
      return;
    }
    scrollY.value = 0;
    sheetTranslateY.value = 360;
    sheetTranslateY.value = withSpring(0, SPRINGS.gentle);
    setSaving(false);
    setSaveSuccess(false);

    if (existingSearch) {
      setSearchName(existingSearch.name);
      setNotificationFrequency(
        ((existingSearch.notification_frequency as NotificationFreq) || 'INSTANT')
      );
      setAlertNewMatches(existingSearch.alert_new_matches ?? true);
      setAlertPriceDrop(existingSearch.alert_price_drop ?? true);
    } else {
      setSearchName(smartDefaultName);
      setNotificationFrequency('INSTANT');
      setAlertNewMatches(true);
      setAlertPriceDrop(true);
    }
  }, [visible, existingSearch, smartDefaultName, scrollY, sheetTranslateY]);

  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  const contextSubtitle = useMemo(() => {
    const parts: string[] = [];
    if (regionName) {
      parts.push(regionName);
    } else if (effectiveQuery) {
      parts.push(effectiveQuery);
    }
    parts.push(effectiveMode === 'RENT' ? 'For Rent' : 'For Sale');
    if (effectivePolygon && effectivePolygon.length > 0) {
      parts.push('Custom boundary');
    }
    return parts.join(' · ');
  }, [regionName, effectiveQuery, effectiveMode, effectivePolygon]);

  const filterBadges = useMemo(
    () =>
      getFilterSummaryBadges(effectiveFilters, effectiveMode) as Array<{
        label: string;
        icon: keyof typeof Ionicons.glyphMap;
      }>,
    [effectiveFilters, effectiveMode]
  );

  const handleSave = useCallback(async () => {
    if (!searchName.trim() || saving || saveSuccess) return;
    triggerSelectionHaptic();
    setSaving(true);

    try {
      const normalizedFilters: MobileFilterState = {
        ...effectiveFilters,
        list_type: effectiveMode,
      };
      let savedItem: SavedSearchItem;

      if (existingSearchId) {
        await savedSearchesStore.updateSearch(
          existingSearchId,
          {
            name: searchName.trim(),
            filters: normalizedFilters,
            notification_frequency: notificationFrequency,
            alert_new_matches: alertNewMatches,
            alert_price_drop: alertPriceDrop,
          },
          user?.id
        );
        const updated = savedSearchesStore.getSearches().find((s) => s.id === existingSearchId);
        savedItem = updated || {
          id: existingSearchId,
          name: searchName.trim(),
          filters: normalizedFilters,
          notification_frequency: notificationFrequency,
          created_at: new Date().toISOString(),
        };
      } else {
        savedItem = await savedSearchesStore.saveSearch({
          name: searchName.trim(),
          query: effectiveQuery,
          filters: normalizedFilters,
          polygon: effectivePolygon,
          notificationFrequency,
          alertNewMatches,
          alertPriceDrop,
          matchCount,
          userId: user?.id || null,
        });
      }

      setSaving(false);
      setSaveSuccess(true);
      triggerSuccessHaptic();

      setTimeout(() => {
        onSaved?.(savedItem);
        onClose();
      }, 480);
    } catch (err) {
      console.error('Error saving search:', err);
      setSaving(false);
    }
  }, [
    searchName,
    saving,
    saveSuccess,
    effectiveFilters,
    effectiveMode,
    existingSearchId,
    notificationFrequency,
    alertNewMatches,
    alertPriceDrop,
    user?.id,
    effectiveQuery,
    effectivePolygon,
    matchCount,
    onSaved,
    onClose,
  ]);

  const handleDelete = useCallback(async () => {
    if (!existingSearchId) return;
    triggerSelectionHaptic();
    await savedSearchesStore.removeSearch(existingSearchId, user?.id);
    onDeleted?.(existingSearchId);
    onClose();
  }, [existingSearchId, user?.id, onDeleted, onClose]);

  const canvasBg = isDark ? '#0E161A' : '#F2F4F6';
  const cardBg = isDark ? '#151E22' : '#FFFFFF';
  const cardBorder = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.04)';
  const subtlePillBg = isDark ? 'rgba(255,255,255,0.06)' : '#F2F4F6';
  const insetDivider = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const chromeBg = isDark ? 'rgba(14, 22, 26, 0.92)' : 'rgba(242, 244, 246, 0.92)';
  const pillWellBg = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(118, 128, 134, 0.13)';
  const pillCapsuleBg = isDark ? '#233036' : '#FFFFFF';

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardAvoid}
        >
          <Animated.View
            style={[
              styles.sheetCard,
              {
                backgroundColor: canvasBg,
                borderTopColor: isDark
                  ? 'rgba(255, 255, 255, 0.16)'
                  : 'rgba(255, 255, 255, 0.85)',
              },
              shadows.floating,
              sheetAnimStyle,
            ]}
          >
            {/* 1. Frosted iOS 27 Grabber + Header */}
            <View style={styles.navBarOuter}>
              {Platform.OS === 'ios' ? (
                <BlurView
                  intensity={85}
                  tint={isDark ? 'dark' : 'light'}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
              ) : (
                <View
                  style={[StyleSheet.absoluteFill, { backgroundColor: chromeBg }]}
                  pointerEvents="none"
                />
              )}

              <View style={styles.grabberRow}>
                <View
                  style={[
                    styles.grabberPill,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.22)'
                        : 'rgba(15,23,42,0.16)',
                    },
                  ]}
                />
              </View>

              <View style={styles.navBarContent}>
                {existingSearchId ? (
                  <Pressable
                    onPress={handleDelete}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Delete saved search"
                    style={({ pressed }) => [
                      styles.navActionCircle,
                      {
                        backgroundColor: isDark
                          ? 'rgba(232, 106, 84, 0.16)'
                          : 'rgba(220, 38, 38, 0.09)',
                      },
                      pressed && styles.pressedItem,
                    ]}
                  >
                    <Ionicons name="trash-outline" size={17} color={colors.danger} />
                  </Pressable>
                ) : (
                  <View style={{ width: 32 }} />
                )}

                <View style={styles.navCenterWrap} pointerEvents="none">
                  <Text style={[styles.navTitle, { color: colors.inkPrimary }]}>
                    {existingSearchId ? 'Edit Saved Search' : 'Save Search'}
                  </Text>
                  <Text style={[styles.navSubtitle, { color: colors.inkSecondary }]} numberOfLines={1}>
                    {contextSubtitle}
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    onClose();
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Close save search"
                  style={({ pressed }) => [pressed && styles.pressedItem]}
                >
                  <SearchClearCircleIcon
                    size={30}
                    backgroundColor={isDark ? '#324147' : '#D9DFE2'}
                    iconColor={isDark ? '#F2F6F7' : '#3E484B'}
                  />
                </Pressable>
              </View>

              <Animated.View
                style={[
                  styles.navHairline,
                  { backgroundColor: insetDivider },
                  headerHairlineStyle,
                ]}
              />
            </View>

            {/* 2. Scrollable iOS 27 Grouped Cards */}
            <Animated.ScrollView
              style={styles.scrollBody}
              contentContainerStyle={styles.scrollContentContainer}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onScroll={scrollHandler}
              scrollEventThrottle={16}
            >
            {/* Card 1: Search Name */}
            <View
              style={[
                styles.card,
                { backgroundColor: cardBg, borderColor: cardBorder },
                shadows.card,
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>Search Name</Text>
                <SaveSearchHeartLensIcon
                  size={18}
                  color={colors.brandPrimary}
                  saved={Boolean(existingSearchId)}
                  heartColor="#E86A54"
                />
              </View>

              <View style={[styles.inputBox, { backgroundColor: subtlePillBg }]}>
                <Ionicons
                  name="search-outline"
                  size={17}
                  color={colors.inkSecondary}
                  style={{ marginRight: 8 }}
                />
                <TextInput
                  style={[styles.textInput, { color: colors.inkPrimary }]}
                  value={searchName}
                  onChangeText={setSearchName}
                  placeholder="e.g. 2–3 BHK Furnished Rentals · Mumbai"
                  placeholderTextColor={colors.inkSecondary}
                  selectionColor={colors.brandPrimary}
                  autoCorrect={false}
                  returnKeyType="done"
                />
                {searchName.length > 0 && (
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      setSearchName('');
                    }}
                    hitSlop={12}
                    style={({ pressed }) => [pressed && styles.pressedItem]}
                  >
                    <SearchClearCircleIcon
                      size={20}
                      backgroundColor={
                        isDark ? 'rgba(151, 168, 174, 0.2)' : 'rgba(62, 72, 75, 0.12)'
                      }
                      iconColor={isDark ? '#C5D1D5' : colors.inkMuted}
                    />
                  </Pressable>
                )}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.suggestionsRow}
              >
                {nameSuggestions.map((suggestion) => {
                  const isCurrent =
                    searchName.trim().toLowerCase() === suggestion.toLowerCase();
                  return (
                    <Pressable
                      key={suggestion}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setSearchName(suggestion);
                      }}
                      style={({ pressed }) => [
                        styles.suggestionPill,
                        {
                          backgroundColor: isCurrent ? colors.brandSoft : subtlePillBg,
                          borderColor: isCurrent ? colors.brandPrimary : 'transparent',
                        },
                        pressed && styles.pressedItem,
                      ]}
                    >
                      <Text
                        style={[
                          styles.suggestionText,
                          {
                            color: isCurrent ? colors.brandPrimary : colors.inkSecondary,
                            fontWeight: isCurrent ? '700' : '600',
                          },
                        ]}
                      >
                        {suggestion}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Card 2: Active Filters & Boundary Summary */}
            <View
              style={[
                styles.card,
                { backgroundColor: cardBg, borderColor: cardBorder },
                shadows.card,
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                  Saved Criteria
                </Text>
                {typeof matchCount === 'number' && (
                  <View style={[styles.matchCountPill, { backgroundColor: colors.brandSoft }]}>
                    <Text style={[styles.matchCountText, { color: colors.brandPrimary }]}>
                      {matchCount}{' '}
                      {effectiveMode === 'RENT'
                        ? matchCount === 1
                          ? 'rental'
                          : 'rentals'
                        : matchCount === 1
                          ? 'home'
                          : 'homes'}
                    </Text>
                  </View>
                )}
              </View>

              {effectivePolygon && effectivePolygon.length > 0 && (
                <View
                  style={[
                    styles.polygonBox,
                    {
                      backgroundColor: colors.brandSoft,
                      borderColor: colors.brandBorder,
                    },
                  ]}
                >
                  <View style={[styles.polygonIconWrap, { backgroundColor: cardBg }]}>
                    <Svg width={18} height={18} viewBox="0 0 24 24">
                      <Polygon
                        points="4,6 18,3 21,17 12,21 3,15"
                        fill={
                          isDark
                            ? 'rgba(56, 186, 200, 0.22)'
                            : 'rgba(13, 110, 122, 0.16)'
                        }
                        stroke={colors.brandPrimary}
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.polygonTitle, { color: colors.inkPrimary }]}>
                      Custom Drawn Boundary
                    </Text>
                    <Text style={[styles.polygonSub, { color: colors.brandPrimary }]}>
                      Alerts locked to your {effectivePolygon.length}-point freehand zone
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.badgesWrap}>
                {filterBadges.map((badge, idx) => (
                  <View
                    key={`${badge.label}-${idx}`}
                    style={[styles.criteriaPill, { backgroundColor: subtlePillBg }]}
                  >
                    <Ionicons
                      name={badge.icon}
                      size={13.5}
                      color={colors.brandPrimary}
                      style={{ marginRight: 5 }}
                    />
                    <Text style={[styles.criteriaText, { color: colors.inkPrimary }]}>
                      {badge.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Card 3: Notification Frequency (iOS 27 Full-Pill Switcher) */}
            <View
              style={[
                styles.card,
                { backgroundColor: cardBg, borderColor: cardBorder },
                shadows.card,
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.inkPrimary, marginBottom: 12 }]}>
                Alert Frequency
              </Text>

              <View
                onLayout={handleFreqLayout}
                style={[styles.iosPillWell, { backgroundColor: pillWellBg }]}
              >
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.iosPillCapsule,
                    { backgroundColor: pillCapsuleBg },
                    shadows.card,
                    freqCapsuleStyle,
                  ]}
                />

                {FREQ_OPTIONS.map((opt) => {
                  const selected = notificationFrequency === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setNotificationFrequency(opt.id);
                      }}
                      style={({ pressed }) => [
                        styles.iosPillTabBtn,
                        pressed && { opacity: 0.78 },
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={14}
                        color={selected ? colors.brandPrimary : colors.inkSecondary}
                        style={{ marginRight: 5 }}
                      />
                      <Text
                        style={[
                          styles.iosPillTabText,
                          {
                            color: selected ? colors.inkPrimary : colors.inkSecondary,
                            fontWeight: selected ? '700' : '600',
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Card 4: Alert Triggers */}
            <View
              style={[
                styles.card,
                { backgroundColor: cardBg, borderColor: cardBorder },
                shadows.card,
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.inkPrimary, marginBottom: 6 }]}>
                Alert Triggers
              </Text>

              <View style={styles.switchRow}>
                <View style={[styles.switchIconCircle, { backgroundColor: subtlePillBg }]}>
                  <Ionicons name="notifications-outline" size={18} color={colors.brandPrimary} />
                </View>
                <View style={styles.switchTextWrap}>
                  <Text style={[styles.switchLabel, { color: colors.inkPrimary }]}>
                    New matching {effectiveMode === 'RENT' ? 'rentals' : 'homes'}
                  </Text>
                  <Text style={[styles.switchSub, { color: colors.inkSecondary }]}>
                    Alert when a listing matches these filters
                  </Text>
                </View>
                <Switch
                  value={alertNewMatches}
                  onValueChange={(v) => {
                    triggerSelectionHaptic();
                    setAlertNewMatches(v);
                  }}
                  trackColor={{ false: colors.borderHairline, true: colors.brandPrimary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.insetDividerLine, { backgroundColor: insetDivider }]} />

              <View style={styles.switchRow}>
                <View style={[styles.switchIconCircle, { backgroundColor: subtlePillBg }]}>
                  <Ionicons name="pricetag-outline" size={18} color={colors.luxuryAccent} />
                </View>
                <View style={styles.switchTextWrap}>
                  <Text style={[styles.switchLabel, { color: colors.inkPrimary }]}>
                    Price reductions
                  </Text>
                  <Text style={[styles.switchSub, { color: colors.inkSecondary }]}>
                    Notify if a matching home drops in price
                  </Text>
                </View>
                <Switch
                  value={alertPriceDrop}
                  onValueChange={(v) => {
                    triggerSelectionHaptic();
                    setAlertPriceDrop(v);
                  }}
                  trackColor={{ false: colors.borderHairline, true: colors.brandPrimary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            {/* Card 5: Delete Action (Edit Mode Only) */}
            {existingSearchId && (
              <Pressable
                onPress={handleDelete}
                style={({ pressed }) => [
                  styles.deleteCard,
                  { backgroundColor: cardBg, borderColor: cardBorder },
                  shadows.card,
                  pressed && styles.pressedItem,
                ]}
              >
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
                <Text style={[styles.deleteCardText, { color: colors.danger }]}>
                  Delete Saved Search
                </Text>
              </Pressable>
            )}
          </Animated.ScrollView>

          {/* 3. Frosted Sticky Bottom CTA Dock */}
          <View
            style={[
              styles.footerDock,
              {
                borderTopColor: insetDivider,
                paddingBottom: Math.max(insets.bottom, 14),
              },
            ]}
          >
            {Platform.OS === 'ios' ? (
              <BlurView
                intensity={88}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
            ) : (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: isDark
                      ? 'rgba(16, 23, 27, 0.96)'
                      : 'rgba(255, 255, 255, 0.96)',
                  },
                ]}
                pointerEvents="none"
              />
            )}

            <Pressable
              onPress={handleSave}
              disabled={saving || saveSuccess || !searchName.trim()}
              style={({ pressed }) => [
                styles.ctaButton,
                {
                  backgroundColor: saveSuccess ? colors.success : colors.brandPrimary,
                  opacity: !searchName.trim() ? 0.5 : 1,
                },
                shadows.floating,
                pressed && styles.pressedCta,
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : saveSuccess ? (
                <View style={styles.ctaInner}>
                  <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.ctaText}>Search Saved</Text>
                </View>
              ) : (
                <View style={styles.ctaInner}>
                  <SaveSearchHeartLensIcon size={18} color="#FFFFFF" saved={false} />
                  <Text style={styles.ctaText}>
                    {existingSearchId ? 'Update Saved Search' : 'Save Search'}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 17, 20, 0.52)',
    justifyContent: 'flex-end',
  },
  keyboardAvoid: {
    width: '100%',
    maxHeight: '88%',
  },
  sheetCard: {
    width: '100%',
    maxHeight: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  navBarOuter: {
    position: 'relative',
    zIndex: 10,
  },
  grabberRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  grabberPill: {
    width: 38,
    height: 4.5,
    borderRadius: 3,
  },
  navBarContent: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  navActionCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCenterWrap: {
    position: 'absolute',
    left: 56,
    right: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  navSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  navHairline: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  scrollBody: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContentContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 14,
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: 0,
  },
  suggestionsRow: {
    gap: 8,
    paddingTop: 12,
  },
  suggestionPill: {
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: 999,
    borderWidth: 1.2,
  },
  suggestionText: {
    fontSize: 12.5,
  },
  matchCountPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  matchCountText: {
    fontSize: 12,
    fontWeight: '700',
  },
  polygonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  polygonIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  polygonTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  polygonSub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  criteriaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  criteriaText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  iosPillWell: {
    flexDirection: 'row',
    height: 44,
    borderRadius: 999,
    padding: 4,
    position: 'relative',
    alignItems: 'center',
  },
  iosPillCapsule: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 999,
  },
  iosPillTabBtn: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  iosPillTabText: {
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  switchIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchTextWrap: {
    flex: 1,
  },
  switchLabel: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  switchSub: {
    fontSize: 12,
    marginTop: 2,
  },
  insetDividerLine: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
  },
  deleteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 15,
  },
  deleteCardText: {
    fontSize: 15,
    fontWeight: '700',
  },
  footerDock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    position: 'relative',
  },
  ctaButton: {
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  pressedItem: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  pressedCta: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});

export default MobileSaveSearchModal;
