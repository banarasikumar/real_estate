import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { SPRINGS } from '../../theme/tokens';
import { getPropertiesForMode } from '../../data/mockProperties';
import { triggerSelectionHaptic } from '../../utils/haptics';
import {
  ActiveFilterChipItem,
  FilterListingMode,
  MobileFilterState,
  clearQuickFilterSection,
  computePriceHistogram,
  hasActiveFiltersInSection,
  matchesPrecomputedPropertyFilters,
  precomputeFilterCandidates,
} from '../../utils/propertyFilters';
import { PriceHistogramSlider } from './PriceHistogramSlider';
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
} from './FilterSectionCards';

export interface QuickFilterBottomSheetProps {
  visible: boolean;
  chip: ActiveFilterChipItem | null;
  filters: MobileFilterState;
  activeMode: FilterListingMode;
  candidateProperties: any[];
  onApply: (nextFilters: MobileFilterState) => void;
  onClose: () => void;
}

const SHEET_INITIAL_OFFSET = 460;

const QuickFilterBottomSheetComponent: React.FC<QuickFilterBottomSheetProps> = ({
  visible,
  chip,
  filters,
  activeMode,
  candidateProperties,
  onApply,
  onClose,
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

  const backdropOpacity = useSharedValue(0);
  const sheetTranslateY = useSharedValue(SHEET_INITIAL_OFFSET);

  useEffect(() => {
    if (visible && chip) {
      setLocalFilters(buildInitialDraft());
      backdropOpacity.value = withTiming(1, {
        duration: 210,
        easing: Easing.out(Easing.cubic),
      });
      sheetTranslateY.value = SHEET_INITIAL_OFFSET;
      sheetTranslateY.value = withSpring(0, {
        ...SPRINGS.snappy,
        damping: 26,
        stiffness: 320,
        mass: 0.55,
      });
    } else {
      cancelAnimation(backdropOpacity);
      cancelAnimation(sheetTranslateY);
      backdropOpacity.value = 0;
      sheetTranslateY.value = SHEET_INITIAL_OFFSET;
    }
  }, [visible, chip?.id, buildInitialDraft, backdropOpacity, sheetTranslateY]);

  useEffect(() => {
    return () => {
      cancelAnimation(backdropOpacity);
      cancelAnimation(sheetTranslateY);
    };
  }, [backdropOpacity, sheetTranslateY]);

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  const currentMode: FilterListingMode = localFilters.list_type || activeMode || 'RENT';

  const modeCandidates = useMemo(
    () => getPropertiesForMode(candidateProperties || [], currentMode),
    [candidateProperties, currentMode]
  );

  const precomputedCandidates = useMemo(
    () => precomputeFilterCandidates(modeCandidates),
    [modeCandidates]
  );

  const histogramData = useMemo(() => {
    if (chip?.section !== 'price') {
      return null;
    }
    return computePriceHistogram(modeCandidates, currentMode, 28);
  }, [chip?.section, modeCandidates, currentMode]);

  const liveMatchCount = useMemo(() => {
    let matches = 0;
    for (let i = 0; i < precomputedCandidates.length; i++) {
      if (matchesPrecomputedPropertyFilters(precomputedCandidates[i], localFilters, currentMode)) {
        matches++;
      }
    }
    return matches;
  }, [precomputedCandidates, localFilters, currentMode]);

  const hasSectionFilters = useMemo(() => {
    if (!chip) return false;
    return hasActiveFiltersInSection(localFilters, chip.section);
  }, [chip, localFilters]);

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

  const handleResetSection = useCallback(() => {
    if (!chip) return;
    triggerSelectionHaptic();
    setLocalFilters((prev) => clearQuickFilterSection(prev, chip.section));
  }, [chip]);

  const handleApply = useCallback(() => {
    triggerSelectionHaptic();
    onApply({
      ...localFilters,
      list_type: currentMode,
    });
    onClose();
  }, [localFilters, currentMode, onApply, onClose]);

  const handleClose = useCallback(() => {
    triggerSelectionHaptic();
    onClose();
  }, [onClose]);

  if (!visible || !chip) {
    return null;
  }

  const sheetSurface = isDark ? colors.canvas : colors.surface;
  const dividerColor = colors.borderHairline;

  const renderSectionBody = () => {
    switch (chip.section) {
      case 'price':
        return histogramData ? (
          <View style={styles.priceContainer}>
            <PriceHistogramSlider
              mode={currentMode}
              histogramBins={histogramData.bins}
              steps={histogramData.steps}
              minPrice={localFilters.minPrice}
              maxPrice={localFilters.maxPrice}
              onChangeRange={handlePriceChange}
            />
          </View>
        ) : null;
      case 'rooms':
        return (
          <RoomsFilterCard
            bedroomValues={localFilters.bedroomValues}
            legacyBedrooms={localFilters.bedrooms}
            bathrooms={localFilters.bathrooms}
            onToggleArray={handleToggleArray}
            onSetScalar={handleSetScalar}
            onResetBedrooms={handleResetBedrooms}
          />
        );
      case 'propTypes':
        return (
          <PropertyTypeCard
            mode={currentMode}
            propTypes={localFilters.propTypes}
            legacyPropType={localFilters.prop_type}
            onToggleArray={handleToggleArray}
            onResetPropTypes={handleResetPropTypes}
          />
        );
      case 'furnishing':
        return (
          <FurnishingFilterCard
            furnishing={localFilters.furnishing}
            onToggleArray={handleToggleArray}
          />
        );
      case 'rentPrefs':
        return (
          <RentPreferencesCard
            spaceType={localFilters.spaceType}
            moveInWindow={localFilters.moveInWindow}
            petPolicy={localFilters.petPolicy}
            zeroBrokerage={localFilters.zeroBrokerage}
            shortTermLease={localFilters.shortTermLease}
            dealsOnly={localFilters.dealsOnly}
            onSetScalar={handleSetScalar}
          />
        );
      case 'salePrefs':
        return (
          <SalePreferencesCard
            possessionStatus={localFilters.possessionStatus}
            maxMaintenance={localFilters.maxMaintenance}
            reraOnly={localFilters.reraOnly}
            zeroBrokerage={localFilters.zeroBrokerage}
            onSetScalar={handleSetScalar}
          />
        );
      case 'amenities':
        return (
          <AmenitiesFilterCard
            amenities={localFilters.amenities}
            onToggleArray={handleToggleArray}
            defaultShowMore={true}
          />
        );
      case 'details':
        return (
          <PropertyDetailsAccordionCard
            minAreaSqft={localFilters.minAreaSqft}
            maxAreaSqft={localFilters.maxAreaSqft}
            facing={localFilters.facing}
            minParking={localFilters.minParking}
            floorPreference={localFilters.floorPreference}
            maxPropertyAgeYears={localFilters.maxPropertyAgeYears}
            onToggleArray={handleToggleArray}
            onSetScalar={handleSetScalar}
            defaultExpanded={true}
          />
        );
      case 'media':
        return (
          <MediaListingAccordionCard
            hasVideoTour={localFilters.hasVideoTour}
            has3DTour={localFilters.has3DTour}
            hasFloorPlan={localFilters.hasFloorPlan}
            isVerified={localFilters.isVerified}
            maxDaysListed={localFilters.maxDaysListed}
            onSetScalar={handleSetScalar}
            defaultExpanded={true}
          />
        );
      case 'keyword':
        return (
          <KeywordSearchCard
            keyword={localFilters.keyword}
            onChangeKeyword={handleKeywordChange}
          />
        );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleClose}
    >
      <GestureHandlerRootView style={styles.modalRoot}>
        <Animated.View style={[styles.backdrop, backdropAnimatedStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Close filter sheet"
          />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardAvoid}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.sheetCard,
              {
                backgroundColor: sheetSurface,
                borderColor: colors.borderHairline,
              },
              shadows.hero,
              sheetAnimatedStyle,
            ]}
          >
            {/* Header */}
            <View style={[styles.headerRow, { borderBottomColor: dividerColor }]}>
              <Text style={[styles.headerTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                {chip.sheetTitle}
              </Text>
              <Pressable
                onPress={handleClose}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={({ pressed }) => [styles.closeBtn, pressed && styles.pressedItem]}
              >
                <Ionicons name="close" size={22} color={colors.inkPrimary} />
              </Pressable>
            </View>

            {/* Section Body */}
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.bodyContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {renderSectionBody()}
            </ScrollView>

            {/* Sticky Footer */}
            <View
              style={[
                styles.footerRow,
                {
                  borderTopColor: dividerColor,
                  backgroundColor: sheetSurface,
                  paddingBottom: Math.max(insets.bottom, 12) + 8,
                },
              ]}
            >
              <Pressable
                onPress={handleResetSection}
                disabled={!hasSectionFilters}
                accessibilityRole="button"
                accessibilityLabel="Reset this filter"
                style={({ pressed }) => [
                  styles.resetBtn,
                  {
                    borderColor: colors.brandPrimary,
                    opacity: hasSectionFilters ? 1 : 0.4,
                  },
                  pressed && hasSectionFilters && styles.pressedItem,
                ]}
              >
                <Text style={[styles.resetBtnText, { color: colors.brandPrimary }]}>Reset</Text>
              </Pressable>

              <Pressable
                onPress={handleApply}
                accessibilityRole="button"
                accessibilityLabel={`See ${liveMatchCount} results`}
                style={({ pressed }) => [
                  styles.applyBtn,
                  { backgroundColor: colors.brandPrimary },
                  shadows.floating,
                  pressed && styles.pressedCta,
                ]}
              >
                <Text style={[styles.applyBtnText, { color: colors.brandForeground }]}>
                  {`See ${liveMatchCount.toLocaleString()} ${
                    liveMatchCount === 1 ? 'result' : 'results'
                  }`}
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};

export const QuickFilterBottomSheet = React.memo(QuickFilterBottomSheetComponent);
QuickFilterBottomSheet.displayName = 'QuickFilterBottomSheet';

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(14, 20, 23, 0.42)',
  },
  keyboardAvoid: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    width: '100%',
    maxHeight: '76%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  headerRow: {
    height: 56,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.35,
    flex: 1,
    paddingRight: 12,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  priceContainer: {
    paddingHorizontal: 2,
    paddingBottom: 4,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  resetBtn: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  applyBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  applyBtnText: {
    fontSize: 15.5,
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

export default QuickFilterBottomSheet;
