import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface NoResultsCopyOptions {
  hasCustomBoundary?: boolean;
  activeFilterCount?: number;
}

export function getNoResultsIconName({
  hasCustomBoundary = false,
  activeFilterCount = 0,
}: NoResultsCopyOptions): keyof typeof Ionicons.glyphMap {
  if (hasCustomBoundary) return 'map-outline';
  if (activeFilterCount > 0) return 'options-outline';
  return 'search-outline';
}

export function getNoResultsSubtitle({
  hasCustomBoundary = false,
  activeFilterCount = 0,
}: NoResultsCopyOptions): string {
  const filterWord = activeFilterCount === 1 ? 'filter' : 'filters';
  if (hasCustomBoundary && activeFilterCount > 0) {
    return `Clear drawn area or loosen ${activeFilterCount} active ${filterWord}.`;
  }
  if (hasCustomBoundary) {
    return 'Clear your drawn area or search nearby.';
  }
  if (activeFilterCount > 0) {
    return `Try loosening ${activeFilterCount} active ${filterWord} or zooming out.`;
  }
  return 'Try searching a larger area or adjusting filters.';
}

export interface EmptyPropertyListStateProps {
  listType: 'SALE' | 'RENT' | string;
  searchQuery?: string;
  regionName?: string;
  activeFilterCount?: number;
  hasCustomBoundary?: boolean;
  showHero?: boolean;
  onOpenFilters?: () => void;
  onOpenSearchModal?: () => void;
  onClearSearch?: () => void;
  onExpandSearchArea?: () => void;
}

/**
 * Ultra-minimal iOS-inspired empty state and guided recovery view for the property feed.
 * Uses native Pressable with press delay instead of RNGH GestureDetector so it coexists
 * cleanly inside the bottom sheet's pan-managed AnimatedFlatList.
 */
const EmptyPropertyListStateComponent: React.FC<EmptyPropertyListStateProps> = ({
  listType: _listType,
  searchQuery: _searchQuery = '',
  regionName: _regionName,
  activeFilterCount = 0,
  hasCustomBoundary = false,
  showHero = true,
  onOpenFilters,
  onOpenSearchModal,
  onClearSearch,
  onExpandSearchArea,
}) => {
  const { colors, isDark } = useAppTheme();
  const hasActiveFilters = activeFilterCount > 0;

  const heroIconName = getNoResultsIconName({ hasCustomBoundary, activeFilterCount });
  const heroSubtitle = getNoResultsSubtitle({ hasCustomBoundary, activeFilterCount });

  const handlePress = useCallback((action?: () => void) => {
    if (!action) return;
    triggerSelectionHaptic();
    action();
  }, []);

  const cardSurfaceColor = isDark ? colors.surfaceSubtle : colors.surfaceWarm;
  const areaTipAction = hasCustomBoundary ? onClearSearch : onExpandSearchArea;

  return (
    <View style={[styles.root, { paddingTop: showHero ? 4 : 12 }]}>
      {showHero && (
        <>
          {/* Compact Centered Hero Block (used in standalone fullscreen list view) */}
          <View style={styles.heroBlock}>
            <View
              style={[
                styles.heroEmblem,
                {
                  backgroundColor: colors.brandSoft,
                  borderColor: colors.brandBorder,
                },
              ]}
            >
              <Ionicons name={heroIconName} size={22} color={colors.brandPrimary} />
            </View>

            <Text style={[styles.heroTitle, { color: colors.inkPrimary }]}>
              No matching results
            </Text>
            <Text style={[styles.heroSubtitle, { color: colors.inkSecondary }]}>{heroSubtitle}</Text>
          </View>

          <View style={[styles.sectionHairline, { backgroundColor: colors.borderHairline }]} />
        </>
      )}

      {/* iOS Inset-Grouped Search Tips */}
      <Text style={[styles.tipsOverline, { color: colors.inkMuted }]}>SEARCH TIPS</Text>

      <View
        style={[
          styles.insetGroupCard,
          {
            backgroundColor: cardSurfaceColor,
            borderColor: colors.borderHairline,
          },
        ]}
      >
        {/* Tip 1: Search by features and location */}
        <Pressable
          onPress={() => handlePress(onOpenSearchModal)}
          disabled={!onOpenSearchModal}
          unstable_pressDelay={60}
          accessibilityRole="button"
          accessibilityLabel="Search by features and location"
          style={({ pressed }) => [
            styles.tipRow,
            pressed && onOpenSearchModal && styles.pressedRow,
          ]}
        >
          <View
            style={[
              styles.tipSquircle,
              {
                backgroundColor: colors.brandSoft,
                borderColor: colors.brandBorder,
              },
            ]}
          >
            <Ionicons name="sparkles-outline" size={18} color={colors.brandPrimary} />
          </View>
          <View style={styles.tipContent}>
            <Text style={[styles.tipTitle, { color: colors.inkPrimary }]}>
              Search by features and location
            </Text>
            <Text style={[styles.tipDesc, { color: colors.inkSecondary }]}>
              Combine home style, bedrooms, or a neighborhood — or search a city directly.
            </Text>
          </View>
          {onOpenSearchModal ? (
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.inkSubtle}
              style={styles.tipChevron}
            />
          ) : null}
        </Pressable>

        <View style={[styles.insetDivider, { backgroundColor: colors.borderHairline }]} />

        {/* Tip 2: Loosen your filters */}
        <Pressable
          onPress={() => handlePress(onOpenFilters)}
          disabled={!onOpenFilters}
          unstable_pressDelay={60}
          accessibilityRole="button"
          accessibilityLabel="Loosen your filters"
          style={({ pressed }) => [styles.tipRow, pressed && onOpenFilters && styles.pressedRow]}
        >
          <View
            style={[
              styles.tipSquircle,
              {
                backgroundColor: colors.luxurySoft,
                borderColor: colors.luxuryBorder,
              },
            ]}
          >
            <Ionicons name="options-outline" size={18} color={colors.luxuryAccent} />
          </View>
          <View style={styles.tipContent}>
            <View style={styles.tipTitleRow}>
              <Text style={[styles.tipTitle, { color: colors.inkPrimary }]}>
                Loosen your filters
              </Text>
              {hasActiveFilters && (
                <View
                  style={[
                    styles.activeFilterBadge,
                    {
                      backgroundColor: colors.luxurySoft,
                      borderColor: colors.luxuryBorder,
                    },
                  ]}
                >
                  <Text style={[styles.activeFilterBadgeText, { color: colors.luxuryAccent }]}>
                    {activeFilterCount} active
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.tipDesc, { color: colors.inkSecondary }]}>
              Widen price range, bedrooms, or remove specific criteria.
            </Text>
          </View>
          {onOpenFilters ? (
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.inkSubtle}
              style={styles.tipChevron}
            />
          ) : null}
        </Pressable>

        <View style={[styles.insetDivider, { backgroundColor: colors.borderHairline }]} />

        {/* Tip 3: Expand your search area */}
        <Pressable
          onPress={() => handlePress(areaTipAction)}
          disabled={!areaTipAction}
          unstable_pressDelay={60}
          accessibilityRole="button"
          accessibilityLabel={
            hasCustomBoundary ? 'Clear your drawn boundary' : 'Expand your search area'
          }
          style={({ pressed }) => [
            styles.tipRow,
            pressed && Boolean(areaTipAction) && styles.pressedRow,
          ]}
        >
          <View
            style={[
              styles.tipSquircle,
              {
                backgroundColor: colors.successSoft,
                borderColor: colors.successBorder,
              },
            ]}
          >
            <Ionicons name="map-outline" size={18} color={colors.success} />
          </View>
          <View style={styles.tipContent}>
            <Text style={[styles.tipTitle, { color: colors.inkPrimary }]}>
              {hasCustomBoundary ? 'Clear your drawn boundary' : 'Expand your search area'}
            </Text>
            <Text style={[styles.tipDesc, { color: colors.inkSecondary }]}>
              {hasCustomBoundary
                ? 'Remove the drawn boundary to view nearby homes on the map.'
                : 'Search a wider area, or zoom out and pan nearby neighborhoods.'}
            </Text>
          </View>
          {areaTipAction ? (
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.inkSubtle}
              style={styles.tipChevron}
            />
          ) : null}
        </Pressable>
      </View>
    </View>
  );
};

export const EmptyPropertyListState = React.memo(EmptyPropertyListStateComponent);
EmptyPropertyListState.displayName = 'EmptyPropertyListState';

const styles = StyleSheet.create({
  root: {
    width: '100%',
    paddingBottom: 8,
  },
  heroBlock: {
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 16,
    paddingHorizontal: 8,
  },
  heroEmblem: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  heroTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 300,
  },
  pressedRow: {
    opacity: 0.78,
  },
  sectionHairline: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
    marginBottom: 16,
  },
  tipsOverline: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    paddingHorizontal: 4,
    marginBottom: 10,
  },
  insetGroupCard: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  tipSquircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 1,
  },
  tipContent: {
    flex: 1,
  },
  tipTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  tipTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    lineHeight: 20,
  },
  tipDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  tipChevron: {
    marginLeft: 8,
    marginTop: 4,
  },
  insetDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 62,
  },
  activeFilterBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  activeFilterBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});

export default EmptyPropertyListState;
