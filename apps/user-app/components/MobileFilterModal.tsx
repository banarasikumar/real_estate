import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Platform,
  StatusBar,
  KeyboardAvoidingView,
  LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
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
import { useAppTheme } from '../theme/ThemeProvider';
import { getPropertiesForMode } from '../data/mockProperties';
import { SPRINGS } from '../theme/tokens';
import { savedSearchesStore } from '../services/savedSearchesStore';
import { triggerSelectionHaptic } from '../utils/haptics';
import {
  FilterListingMode,
  MobileFilterState,
  computePriceHistogram,
  countActiveFilters,
  matchesPrecomputedPropertyFilters,
  precomputeFilterCandidates,
  switchListingModeFilters,
} from '../utils/propertyFilters';
import { SaveSearchHeartLensIcon } from './map/MapActionIcons';
import { PriceHistogramSlider } from './filters/PriceHistogramSlider';
import {
  AmenitiesFilterCard,
  ArrayFilterKey,
  FurnishingFilterCard,
  KeywordSearchCard,
  MediaListingAccordionCard,
  PropertyDetailsAccordionCard,
  PropertyTypeCard,
  RentPreferencesCard,
  RoomsFilterCard,
  SalePreferencesCard,
} from './filters/FilterSectionCards';

export type { MobileFilterState };

interface MobileFilterModalProps {
  visible: boolean;
  onClose: () => void;
  filters: MobileFilterState;
  activeMode: FilterListingMode;
  candidateProperties: any[];
  searchQuery?: string;
  regionName?: string;
  drawnPolygon?: Array<{ latitude: number; longitude: number }> | null;
  onApply: (filters: MobileFilterState) => void;
  onReset: () => void;
  onSaveSearch?: (
    draftFilters: MobileFilterState,
    existingSavedId: string | null,
    liveMatchCount: number
  ) => void;
  totalMatches: number;
}

export const MobileFilterModal: React.FC<MobileFilterModalProps> = ({
  visible,
  onClose,
  filters,
  activeMode,
  candidateProperties,
  searchQuery,
  regionName,
  drawnPolygon,
  onApply,
  onReset,
  onSaveSearch,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark, shadows } = useAppTheme();

  const buildInitialDraft = useCallback((): MobileFilterState => {
    const resolvedMode: FilterListingMode = filters.list_type || activeMode || 'RENT';
    const next: MobileFilterState = {
      ...filters,
      list_type: resolvedMode,
    };
    if (!next.propTypes?.length && next.prop_type && next.prop_type !== 'ALL') {
      next.propTypes = [next.prop_type];
    }
    if (!next.bedroomValues?.length && next.bedrooms && next.bedrooms > 0) {
      const vals: number[] = [];
      for (let b = Math.min(5, next.bedrooms); b <= 5; b++) {
        vals.push(b);
      }
      next.bedroomValues = vals;
    }
    return next;
  }, [filters, activeMode]);

  const [localFilters, setLocalFilters] = useState<MobileFilterState>(buildInitialDraft);
  const [savedSearchesVersion, setSavedSearchesVersion] = useState(0);

  const scrollY = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    setSavedSearchesVersion((v) => v + 1);
    return savedSearchesStore.subscribe(() => {
      setSavedSearchesVersion((v) => v + 1);
    });
  }, [visible]);

  useEffect(() => {
    if (visible) {
      setLocalFilters(buildInitialDraft());
      scrollY.value = 0;
    }
  }, [visible, buildInitialDraft, scrollY]);

  const currentMode: FilterListingMode = localFilters.list_type || activeMode || 'RENT';

  // Animated iOS 18 Full-Pill capsule measurements
  const [segmentWidth, setSegmentWidth] = useState(328);
  const modeIndexSV = useSharedValue(currentMode === 'SALE' ? 0 : 1);

  useEffect(() => {
    modeIndexSV.value = withSpring(currentMode === 'SALE' ? 0 : 1, {
      ...SPRINGS.snappy,
      damping: 22,
      stiffness: 280,
    });
  }, [currentMode, modeIndexSV]);

  const handleSegmentLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 40) setSegmentWidth(w);
  }, []);

  const segmentTabWidth = Math.max(80, (segmentWidth - 8) / 2);
  const slidingCapsuleStyle = useAnimatedStyle(() => ({
    width: segmentTabWidth,
    transform: [{ translateX: modeIndexSV.value * segmentTabWidth }],
  }));

  // Scroll-activated sticky header hairline
  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const headerHairlineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 14], [0, 1], Extrapolation.CLAMP),
  }));

  // Adapt candidate pool + precompute filter metadata ONCE per mode
  const modeCandidates = useMemo(
    () => getPropertiesForMode(candidateProperties || [], currentMode),
    [candidateProperties, currentMode]
  );

  const precomputedCandidates = useMemo(
    () => precomputeFilterCandidates(modeCandidates),
    [modeCandidates]
  );

  const histogramData = useMemo(
    () => computePriceHistogram(modeCandidates, currentMode, 28),
    [modeCandidates, currentMode]
  );

  const liveMatchCount = useMemo(() => {
    let matches = 0;
    for (let i = 0; i < precomputedCandidates.length; i++) {
      if (matchesPrecomputedPropertyFilters(precomputedCandidates[i], localFilters, currentMode)) {
        matches++;
      }
    }
    return matches;
  }, [precomputedCandidates, localFilters, currentMode]);

  const activeCount = useMemo(() => countActiveFilters(localFilters), [localFilters]);

  const matchedSavedSearch = useMemo(() => {
    void savedSearchesVersion;
    return savedSearchesStore.findMatchingSavedSearch(
      searchQuery || regionName || '',
      { ...localFilters, list_type: currentMode },
      drawnPolygon
    );
  }, [savedSearchesVersion, searchQuery, regionName, localFilters, currentMode, drawnPolygon]);

  // Referentially stable handlers so React.memo section cards never re-render needlessly
  const handleModeSwitch = useCallback((nextMode: FilterListingMode) => {
    triggerSelectionHaptic();
    setLocalFilters((prev) => {
      const prevMode = prev.list_type || activeMode || 'RENT';
      if (prevMode === nextMode) return prev;
      return switchListingModeFilters(prev, nextMode);
    });
  }, [activeMode]);

  const handlePriceChange = useCallback(
    (nextMin: number | undefined, nextMax: number | undefined) => {
      setLocalFilters((prev) => ({
        ...prev,
        minPrice: nextMin,
        maxPrice: nextMax,
        priceRange: undefined,
      }));
    },
    []
  );

  const handleToggleArray = useCallback(
    <T extends string | number>(key: ArrayFilterKey, val: T) => {
      triggerSelectionHaptic();
      setLocalFilters((prev) => {
        const existing = ((prev[key] as T[] | undefined) || []).slice();
        const idx = existing.indexOf(val);
        if (idx >= 0) {
          existing.splice(idx, 1);
        } else {
          existing.push(val);
        }
        const next: MobileFilterState = {
          ...prev,
          [key]: existing.length > 0 ? (existing as any) : undefined,
        };
        if (key === 'bedroomValues') {
          next.bedrooms = undefined;
        }
        if (key === 'propTypes') {
          next.prop_type = undefined;
        }
        return next;
      });
    },
    []
  );

  const handleSetScalar = useCallback(
    <K extends keyof MobileFilterState>(
      key: K,
      value: MobileFilterState[K],
      toggleOff: boolean = true
    ) => {
      triggerSelectionHaptic();
      setLocalFilters((prev) => ({
        ...prev,
        [key]: toggleOff && prev[key] === value ? undefined : value,
      }));
    },
    []
  );

  const handleResetBedrooms = useCallback(() => {
    triggerSelectionHaptic();
    setLocalFilters((prev) => ({
      ...prev,
      bedroomValues: undefined,
      bedrooms: undefined,
    }));
  }, []);

  const handleResetPropTypes = useCallback(() => {
    triggerSelectionHaptic();
    setLocalFilters((prev) => ({
      ...prev,
      propTypes: undefined,
      prop_type: undefined,
    }));
  }, []);

  const handleKeywordChange = useCallback((txt: string | undefined) => {
    setLocalFilters((prev) => ({
      ...prev,
      keyword: txt,
    }));
  }, []);

  const handleReset = useCallback(() => {
    triggerSelectionHaptic();
    setLocalFilters({ list_type: currentMode });
    onReset();
  }, [currentMode, onReset]);

  const handleApply = useCallback(() => {
    triggerSelectionHaptic();
    onApply({
      ...localFilters,
      list_type: currentMode,
    });
    onClose();
  }, [localFilters, currentMode, onApply, onClose]);

  const handleSaveSearchPress = useCallback(() => {
    triggerSelectionHaptic();
    if (onSaveSearch) {
      onSaveSearch(
        { ...localFilters, list_type: currentMode },
        matchedSavedSearch?.id ?? null,
        liveMatchCount
      );
    }
  }, [localFilters, currentMode, matchedSavedSearch, liveMatchCount, onSaveSearch]);

  const topPadding =
    Platform.OS === 'android' ? Math.max(StatusBar.currentHeight || 24, insets.top) : insets.top;

  const canvasBg = isDark ? '#0B1114' : '#F2F4F6';
  const cardBg = isDark ? '#151E22' : '#FFFFFF';
  const cardBorder = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.04)';
  const chromeBg = isDark ? 'rgba(11, 17, 20, 0.88)' : 'rgba(242, 244, 246, 0.88)';
  const dividerColor = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  const pillWellBg = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(118, 128, 134, 0.13)';
  const pillCapsuleBg = isDark ? '#233036' : '#FFFFFF';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: canvasBg }}>
        <View style={[styles.root, { backgroundColor: canvasBg }]}>
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

          {/* 1. Minimal Sticky iOS Frosted Navigation Bar */}
          <View style={[styles.navBarOuter, { paddingTop: topPadding }]}>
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

            <View style={styles.navBarContent}>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close filters"
                style={({ pressed }) => [
                  styles.navBackCircle,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.1)'
                      : 'rgba(15, 23, 42, 0.06)',
                  },
                  pressed && styles.pressedItem,
                ]}
              >
                <Ionicons name="chevron-back" size={21} color={colors.inkPrimary} />
              </Pressable>

              <View style={styles.navCenterWrap} pointerEvents="none">
                <Text style={[styles.navTitle, { color: colors.inkPrimary }]}>Filters</Text>
                {activeCount > 0 && (
                  <View style={[styles.navBadge, { backgroundColor: colors.brandSoft }]}>
                    <Text style={[styles.navBadgeText, { color: colors.brandPrimary }]}>
                      {activeCount}
                    </Text>
                  </View>
                )}
              </View>

              <Pressable
                onPress={handleReset}
                disabled={activeCount === 0}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.navResetBtn,
                  pressed && activeCount > 0 && styles.pressedItem,
                ]}
              >
                <Text
                  style={[
                    styles.navResetText,
                    {
                      color: activeCount > 0 ? colors.brandPrimary : colors.inkSecondary,
                      opacity: activeCount > 0 ? 1 : 0.42,
                    },
                  ]}
                >
                  Reset
                </Text>
              </Pressable>
            </View>

            {/* Sticky iOS 27 Liquid Glass Save Search Strip */}
            {onSaveSearch && (
              <View
                style={[
                  styles.stickySaveStrip,
                  { borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)' },
                ]}
              >
                <Text style={[styles.stickySavePrompt, { color: colors.inkSecondary }]} numberOfLines={1}>
                  {activeCount > 0
                    ? `${activeCount} ${activeCount === 1 ? 'filter' : 'filters'} · ${liveMatchCount} ${currentMode === 'RENT' ? (liveMatchCount === 1 ? 'rental' : 'rentals') : (liveMatchCount === 1 ? 'home' : 'homes')}`
                    : 'Get updates on your search'}
                </Text>
                <Pressable
                  onPress={handleSaveSearchPress}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.stickySaveGlassPill,
                    {
                      backgroundColor: matchedSavedSearch
                        ? isDark
                          ? 'rgba(232, 106, 84, 0.16)'
                          : 'rgba(232, 106, 84, 0.11)'
                        : colors.brandSoft,
                      borderColor: matchedSavedSearch
                        ? isDark
                          ? 'rgba(232, 106, 84, 0.4)'
                          : 'rgba(232, 106, 84, 0.28)'
                        : isDark
                          ? 'rgba(56, 186, 200, 0.35)'
                          : 'rgba(13, 110, 122, 0.22)',
                    },
                    pressed && styles.pressedItem,
                  ]}
                >
                  <SaveSearchHeartLensIcon
                    size={15}
                    color={matchedSavedSearch ? colors.inkPrimary : colors.brandPrimary}
                    saved={Boolean(matchedSavedSearch)}
                    heartColor="#E86A54"
                  />
                  <Text
                    style={[
                      styles.stickySavePillText,
                      {
                        color: matchedSavedSearch ? colors.inkPrimary : colors.brandPrimary,
                      },
                    ]}
                  >
                    {matchedSavedSearch ? 'Saved' : 'Save search'}
                  </Text>
                </Pressable>
              </View>
            )}

            <Animated.View
              style={[
                styles.navHairline,
                { backgroundColor: dividerColor },
                headerHairlineStyle,
              ]}
            />
          </View>

          {/* 2. Scrollable iOS 27 Body (For Sale | For Rent Segmented Pill scrolls away cleanly!) */}
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Animated.ScrollView
              style={styles.scrollBody}
              contentContainerStyle={styles.scrollContentContainer}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onScroll={scrollHandler}
              scrollEventThrottle={16}
            >
              {/* Scrolling Top Hero: iOS 27 Full-Pill For Sale | For Rent Segmented Control */}
              <View
                onLayout={handleSegmentLayout}
                style={[styles.iosPillWell, { backgroundColor: pillWellBg }]}
              >
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.iosPillCapsule,
                    { backgroundColor: pillCapsuleBg },
                    shadows.card,
                    slidingCapsuleStyle,
                  ]}
                />

                <Pressable
                  onPress={() => handleModeSwitch('SALE')}
                  style={({ pressed }) => [
                    styles.iosPillTabBtn,
                    pressed && styles.pressedTab,
                  ]}
                >
                  <Ionicons
                    name="home-outline"
                    size={15}
                    color={currentMode === 'SALE' ? colors.brandPrimary : colors.inkSecondary}
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={[
                      styles.iosPillTabText,
                      {
                        color: currentMode === 'SALE' ? colors.inkPrimary : colors.inkSecondary,
                        fontWeight: currentMode === 'SALE' ? '700' : '600',
                      },
                    ]}
                  >
                    For Sale
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handleModeSwitch('RENT')}
                  style={({ pressed }) => [
                    styles.iosPillTabBtn,
                    pressed && styles.pressedTab,
                  ]}
                >
                  <Ionicons
                    name="key-outline"
                    size={15}
                    color={currentMode === 'RENT' ? colors.brandPrimary : colors.inkSecondary}
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={[
                      styles.iosPillTabText,
                      {
                        color: currentMode === 'RENT' ? colors.inkPrimary : colors.inkSecondary,
                        fontWeight: currentMode === 'RENT' ? '700' : '600',
                      },
                    ]}
                  >
                    For Rent
                  </Text>
                </Pressable>
              </View>

              {/* Card: Price Range + Live Histogram + Dual Slider */}
              <View
                style={[
                  styles.groupedCard,
                  { backgroundColor: cardBg, borderColor: cardBorder },
                  shadows.card,
                ]}
              >
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                    {currentMode === 'RENT' ? 'Monthly Rent' : 'Price Range'}
                  </Text>
                  <Text style={[styles.sectionHint, { color: colors.inkSecondary }]}>
                    {currentMode === 'RENT' ? 'INR / month' : 'Total price'}
                  </Text>
                </View>

                <PriceHistogramSlider
                  mode={currentMode}
                  histogramBins={histogramData.bins}
                  steps={histogramData.steps}
                  minPrice={localFilters.minPrice}
                  maxPrice={localFilters.maxPrice}
                  onChangeRange={handlePriceChange}
                />
              </View>

              {/* Card: Bedrooms & Bathrooms */}
              <RoomsFilterCard
                bedroomValues={localFilters.bedroomValues}
                legacyBedrooms={localFilters.bedrooms}
                bathrooms={localFilters.bathrooms}
                onToggleArray={handleToggleArray}
                onSetScalar={handleSetScalar}
                onResetBedrooms={handleResetBedrooms}
              />

              {/* Card: Property Type */}
              <PropertyTypeCard
                mode={currentMode}
                propTypes={localFilters.propTypes}
                legacyPropType={localFilters.prop_type}
                onToggleArray={handleToggleArray}
                onResetPropTypes={handleResetPropTypes}
              />

              {/* Card: Furnishing */}
              <FurnishingFilterCard
                furnishing={localFilters.furnishing}
                onToggleArray={handleToggleArray}
              />

              {/* Mode-Specific Cards (For Rent vs For Sale) */}
              {currentMode === 'RENT' ? (
                <RentPreferencesCard
                  spaceType={localFilters.spaceType}
                  moveInWindow={localFilters.moveInWindow}
                  petPolicy={localFilters.petPolicy}
                  zeroBrokerage={localFilters.zeroBrokerage}
                  shortTermLease={localFilters.shortTermLease}
                  dealsOnly={localFilters.dealsOnly}
                  onSetScalar={handleSetScalar}
                />
              ) : (
                <SalePreferencesCard
                  possessionStatus={localFilters.possessionStatus}
                  maxMaintenance={localFilters.maxMaintenance}
                  reraOnly={localFilters.reraOnly}
                  zeroBrokerage={localFilters.zeroBrokerage}
                  onSetScalar={handleSetScalar}
                />
              )}

              {/* Card: Top Amenities */}
              <AmenitiesFilterCard
                amenities={localFilters.amenities}
                onToggleArray={handleToggleArray}
              />

              {/* Accordion Card: Property Details */}
              <PropertyDetailsAccordionCard
                minAreaSqft={localFilters.minAreaSqft}
                maxAreaSqft={localFilters.maxAreaSqft}
                facing={localFilters.facing}
                minParking={localFilters.minParking}
                floorPreference={localFilters.floorPreference}
                maxPropertyAgeYears={localFilters.maxPropertyAgeYears}
                onToggleArray={handleToggleArray}
                onSetScalar={handleSetScalar}
              />

              {/* Accordion Card: Media & Listing Details */}
              <MediaListingAccordionCard
                hasVideoTour={localFilters.hasVideoTour}
                has3DTour={localFilters.has3DTour}
                hasFloorPlan={localFilters.hasFloorPlan}
                isVerified={localFilters.isVerified}
                maxDaysListed={localFilters.maxDaysListed}
                onSetScalar={handleSetScalar}
              />

              {/* Card: Keyword Search */}
              <KeywordSearchCard
                keyword={localFilters.keyword}
                onChangeKeyword={handleKeywordChange}
              />
            </Animated.ScrollView>
          </KeyboardAvoidingView>

          {/* 3. Frosted Sticky Bottom CTA Dock */}
          <View
            style={[
              styles.footerDock,
              {
                borderTopColor: dividerColor,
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
              onPress={liveMatchCount === 0 ? handleReset : handleApply}
              style={({ pressed }) => [
                styles.ctaButton,
                {
                  backgroundColor:
                    liveMatchCount === 0
                      ? isDark
                        ? '#2A363B'
                        : '#334045'
                      : colors.brandPrimary,
                },
                shadows.floating,
                pressed && styles.pressedCta,
              ]}
            >
              <Text style={styles.ctaText}>
                {liveMatchCount === 0
                  ? `No matching ${currentMode === 'RENT' ? 'rentals' : 'homes'} · Reset filters`
                  : `See ${liveMatchCount} ${
                      currentMode === 'RENT'
                        ? liveMatchCount === 1
                          ? 'rental'
                          : 'rentals'
                        : liveMatchCount === 1
                          ? 'home'
                          : 'homes'
                    }`}
              </Text>
            </Pressable>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  navBarOuter: {
    position: 'relative',
    zIndex: 10,
  },
  navBarContent: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  navBackCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCenterWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  navTitle: {
    fontSize: 17.5,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  navBadge: {
    minWidth: 21,
    height: 21,
    borderRadius: 10.5,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  navResetBtn: {
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  navResetText: {
    fontSize: 15.5,
    fontWeight: '600',
  },
  navHairline: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  scrollBody: {
    flex: 1,
  },
  scrollContentContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 14,
  },
  iosPillWell: {
    flexDirection: 'row',
    height: 46,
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
    fontSize: 14.5,
    letterSpacing: -0.15,
  },
  stickySaveStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stickySavePrompt: {
    fontSize: 13.5,
    fontWeight: '500',
    flex: 1,
    paddingRight: 10,
  },
  stickySaveGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  stickySavePillText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  groupedCard: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  sectionHint: {
    fontSize: 12,
    fontWeight: '600',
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
  pressedTab: {
    opacity: 0.78,
  },
  pressedCard: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  pressedCta: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});

export default MobileFilterModal;
