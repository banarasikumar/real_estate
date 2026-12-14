import React, { useMemo, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Polygon } from 'react-native-svg';
import type { SavedSearchItem } from '../../services/savedSearchesStore';
import { RecommendationEditorialCard } from '../RecommendationEditorialCard';
import { MobileSaveSearchModal } from '../MobileSaveSearchModal';
import { TactilePressable } from '../ui/TactilePressable';
import { ALL_DEMO_PROPERTIES, type DemoProperty } from '../../data/mockProperties';
import { isPointInPolygon } from '../../utils/mapGeometry';
import {
  getSavedSearchesViewedAt,
  setSavedSearchesViewedAt,
} from '../../utils/localPersistence';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';

export interface SavedSearchesFeedSectionProps {
  searches: SavedSearchItem[];
  savedPropertyIds: Set<string>;
  onToggleSaveProperty: (propertyId: string) => void;
  onLongPressSaveProperty?: (propertyId: string) => void;
  onOpenProperty: (property: any) => void;
  onRunSearchOnMap: (search: SavedSearchItem) => void;
  onExploreOnMap: () => void;
  embeddedSection?: boolean;
}

function normalizePolygonRing(rawPolygon: any): Array<[number, number]> | null {
  if (!Array.isArray(rawPolygon) || rawPolygon.length < 3) return null;
  const ring: Array<[number, number]> = [];
  for (const pt of rawPolygon) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const lng = Number(pt[0]);
      const lat = Number(pt[1]);
      if (Number.isFinite(lng) && Number.isFinite(lat)) ring.push([lng, lat]);
    } else if (pt && typeof pt === 'object') {
      const lng = Number(pt.longitude ?? pt.lng);
      const lat = Number(pt.latitude ?? pt.lat);
      if (Number.isFinite(lng) && Number.isFinite(lat)) ring.push([lng, lat]);
    }
  }
  return ring.length >= 3 ? ring : null;
}

function matchesPriceRange(price: number, priceRange?: string): boolean {
  if (!priceRange || priceRange === 'all') return true;
  if (priceRange === 'under_1cr') return price < 10_000_000;
  if (priceRange === '1cr_3cr') return price >= 10_000_000 && price <= 30_000_000;
  if (priceRange === 'above_3cr') return price > 30_000_000;
  return true;
}

function formatPriceRangeLabel(range?: string): string {
  switch (range) {
    case 'above_3cr':
      return '₹3 Cr+';
    case '1cr_3cr':
      return '₹1–3 Cr';
    case 'under_1cr':
      return 'Under ₹1 Cr';
    default:
      return 'Custom Price';
  }
}

function getMatchesForSavedSearch(search: SavedSearchItem): DemoProperty[] {
  const filters = search.filters || {};
  const query = String(search.query || search.search_query || '').trim().toLowerCase();
  const ring = normalizePolygonRing(search.polygon || search.boundary);

  let pool = ALL_DEMO_PROPERTIES.filter((prop) => {
    if (filters.list_type && filters.list_type !== 'ALL') {
      if (String(prop.list_type).toUpperCase() !== String(filters.list_type).toUpperCase()) {
        return false;
      }
    }
    if (filters.prop_type && filters.prop_type !== 'ALL') {
      if (String(prop.prop_type).toUpperCase() !== String(filters.prop_type).toUpperCase()) {
        return false;
      }
    }
    if (filters.bedrooms) {
      const minBeds = Number(filters.bedrooms);
      if (Number.isFinite(minBeds) && (prop.bedrooms ?? 0) < minBeds) {
        return false;
      }
    }
    if (!matchesPriceRange(prop.price, filters.priceRange)) {
      return false;
    }
    if (query) {
      const hay = `${prop.city || ''} ${prop.address || ''} ${prop.title || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    if (ring && typeof prop.longitude === 'number' && typeof prop.latitude === 'number') {
      if (!isPointInPolygon([prop.longitude, prop.latitude], ring)) {
        return false;
      }
    }
    return true;
  });

  // Fallback gracefully if a tight drawn polygon yields few demo points
  if (pool.length === 0 && query) {
    pool = ALL_DEMO_PROPERTIES.filter((prop) =>
      `${prop.city || ''} ${prop.address || ''}`.toLowerCase().includes(query)
    );
  }
  if (pool.length === 0) {
    pool = ALL_DEMO_PROPERTIES.slice(0, 6);
  }
  return pool.slice(0, 10);
}

export const SavedSearchesFeedSection = React.memo<SavedSearchesFeedSectionProps>(
  function SavedSearchesFeedSection({
    searches,
    savedPropertyIds,
    onToggleSaveProperty,
    onLongPressSaveProperty,
    onOpenProperty,
    onRunSearchOnMap,
    onExploreOnMap,
    embeddedSection = false,
  }) {
    const { colors, shadows, isDark } = useAppTheme();
    const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
    const [editingSearchId, setEditingSearchId] = useState<string | null>(null);
    const [viewedAt, setViewedAt] = useState<number>(() => getSavedSearchesViewedAt());

    const handleMarkAllViewed = () => {
      const now = Date.now();
      setSavedSearchesViewedAt(now);
      setViewedAt(now);
      triggerSuccessHaptic();
    };

    if (searches.length === 0) {
      if (embeddedSection) {
        return null;
      }
      return (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="shapes-outline" size={30} color={colors.brandPrimary} />
          </View>
          <Text style={styles.emptyTitle}>No Saved Searches Yet</Text>
          <Text style={styles.emptySubtitle}>
            Draw a custom boundary or set filters on the Explore map, then tap Save Search to see
            live matching residences here.
          </Text>
          <TactilePressable onPress={onExploreOnMap} style={styles.emptyCta}>
            <Ionicons
              name="compass-outline"
              size={17}
              color={colors.brandForeground}
              style={{ marginRight: 6 }}
            />
            <Text style={styles.emptyCtaText}>Draw &amp; Save on Map</Text>
          </TactilePressable>
        </View>
      );
    }

    const totalUnviewed = searches.reduce((sum, item) => {
      const createdMs = new Date(item.created_at).getTime();
      const count = item.new_matches_count ?? item.match_count ?? 0;
      if (count > 0 && viewedAt < createdMs) {
        return sum + count;
      }
      return sum;
    }, 0);

    return (
      <View style={embeddedSection ? styles.embeddedWrapper : styles.wrapper}>
        {/* Zillow-style Updates Top Summary Bar */}
        <View style={styles.topSummaryBar}>
          <View>
            <Text style={styles.topSummaryTitle}>
              {searches.length} Saved {searches.length === 1 ? 'Search' : 'Searches'}
            </Text>
            <Text style={styles.topSummarySub}>
              {totalUnviewed > 0
                ? `${totalUnviewed} fresh matches since your last check`
                : 'Live carousels synced to your boundaries & filters'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleMarkAllViewed}
            activeOpacity={0.75}
            style={styles.markAllBtn}
          >
            <Ionicons
              name="checkmark-done-outline"
              size={14}
              color={colors.brandPrimary}
              style={{ marginRight: 4 }}
            />
            <Text style={styles.markAllText}>Mark viewed</Text>
          </TouchableOpacity>
        </View>

        {/* Stacked Carousels per Saved Search */}
        {searches.map((search) => {
          const matches = getMatchesForSavedSearch(search);
          const filters = search.filters || {};
          const hasPolygon = Boolean(
            (search.polygon && search.polygon.length > 0) ||
              (search.boundary && Array.isArray(search.boundary) && search.boundary.length > 0)
          );
          const createdMs = new Date(search.created_at).getTime();
          const newCount = search.new_matches_count ?? search.match_count ?? 0;
          const showNewBadge = newCount > 0 && viewedAt < createdMs;

          return (
            <View key={search.id} style={styles.searchBlock}>
              {/* Header */}
              <View style={styles.searchHeader}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.searchTitle} numberOfLines={1}>
                      {search.name}
                    </Text>
                    {showNewBadge ? (
                      <View style={styles.newPill}>
                        <Text style={styles.newPillText}>{newCount} new</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.searchMeta}>
                    {search.query ? `${search.query} · ` : ''}
                    {matches.length} matching residences
                  </Text>
                </View>

                <View style={styles.headerActions}>
                  <TouchableOpacity
                    style={styles.iconActionBtn}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setEditingSearchId(search.id);
                    }}
                    accessibilityLabel={`Edit ${search.name}`}
                  >
                    <Ionicons name="create-outline" size={16} color={colors.inkPrimary} />
                  </TouchableOpacity>

                  <TactilePressable
                    onPress={() => onRunSearchOnMap(search)}
                    style={styles.mapActionBtn}
                    accessibilityLabel={`Run ${search.name} on Map`}
                  >
                    <Ionicons
                      name="map-outline"
                      size={14}
                      color={colors.brandForeground}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={styles.mapActionText}>Map</Text>
                  </TactilePressable>
                </View>
              </View>

              {/* Filter Tags */}
              <View style={styles.chipsRow}>
                {hasPolygon ? (
                  <View style={styles.polygonChip}>
                    <Svg width={12} height={12} viewBox="0 0 24 24" style={{ marginRight: 4 }}>
                      <Polygon
                        points="4,6 18,3 21,17 12,21 3,15"
                        fill={isDark ? 'rgba(56, 186, 200, 0.22)' : 'rgba(13, 110, 122, 0.16)'}
                        stroke={colors.brandPrimary}
                        strokeWidth="2"
                      />
                    </Svg>
                    <Text style={styles.polygonChipText}>Custom Area</Text>
                  </View>
                ) : null}
                {filters.list_type ? (
                  <View style={styles.filterChip}>
                    <Text style={styles.filterChipText}>
                      {filters.list_type === 'RENT' ? 'For Rent' : 'For Sale'}
                    </Text>
                  </View>
                ) : null}
                {filters.prop_type ? (
                  <View style={styles.filterChip}>
                    <Text style={styles.filterChipText}>{filters.prop_type}</Text>
                  </View>
                ) : null}
                {filters.bedrooms ? (
                  <View style={styles.filterChip}>
                    <Text style={styles.filterChipText}>{filters.bedrooms}+ Beds</Text>
                  </View>
                ) : null}
                {filters.priceRange ? (
                  <View style={styles.filterChip}>
                    <Text style={styles.filterChipText}>
                      {formatPriceRangeLabel(filters.priceRange)}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Live Horizontal Matching Carousel */}
              <FlatList
                horizontal
                data={matches}
                keyExtractor={(item) => `${search.id}-${item.id}`}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.railContent}
                snapToInterval={292 + 14}
                snapToAlignment="start"
                decelerationRate="fast"
                initialNumToRender={3}
                maxToRenderPerBatch={3}
                windowSize={4}
                renderItem={({ item }) => (
                  <RecommendationEditorialCard
                    item={item}
                    variant="rail"
                    matchScore={96}
                    matchReason={`Matches ${search.name}`}
                    isSaved={savedPropertyIds.has(item.id)}
                    onSaveToggle={() => onToggleSaveProperty(item.id)}
                    onSaveLongPress={
                      onLongPressSaveProperty
                        ? () => onLongPressSaveProperty(item.id)
                        : undefined
                    }
                    onPress={() => onOpenProperty(item)}
                    style={styles.railCardMargin}
                  />
                )}
              />
            </View>
          );
        })}

        {editingSearchId ? (
          <MobileSaveSearchModal
            visible={Boolean(editingSearchId)}
            onClose={() => setEditingSearchId(null)}
            existingSearchId={editingSearchId}
            onSaved={() => setEditingSearchId(null)}
            onDeleted={() => setEditingSearchId(null)}
          />
        ) : null}
      </View>
    );
  }
);

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    wrapper: {
      paddingBottom: 24,
    },
    embeddedWrapper: {
      marginTop: 2,
      paddingBottom: 0,
    },
    topSummaryBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginBottom: 16,
      gap: 10,
    },
    topSummaryTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.3,
    },
    topSummarySub: {
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 1,
    },
    markAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 11,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
    },
    markAllText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    searchBlock: {
      marginBottom: 26,
    },
    searchHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginBottom: 8,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    searchTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.inkPrimary,
      flexShrink: 1,
    },
    newPill: {
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: RADII.pill,
    },
    newPillText: {
      fontSize: 10.5,
      fontWeight: '800',
      color: colors.brandPrimary,
    },
    searchMeta: {
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 2,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconActionBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mapActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 10,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
    },
    mapActionText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandForeground,
    },
    chipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      paddingHorizontal: 16,
      marginBottom: 12,
    },
    polygonChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
    },
    polygonChipText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    filterChip: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
    },
    filterChipText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    railContent: {
      paddingHorizontal: 16,
      paddingVertical: 2,
    },
    railCardMargin: {
      marginRight: 14,
    },
    emptyCard: {
      marginHorizontal: 16,
      marginTop: 8,
      backgroundColor: colors.surface,
      borderRadius: RADII.feedCard,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      padding: 26,
      alignItems: 'center',
      ...shadows.card,
    },
    emptyIconCircle: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
      marginBottom: 6,
    },
    emptySubtitle: {
      fontSize: 13.5,
      color: colors.inkSecondary,
      textAlign: 'center',
      lineHeight: 19,
      marginBottom: 18,
    },
    emptyCta: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: RADII.pill,
    },
    emptyCtaText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.brandForeground,
    },
  });
