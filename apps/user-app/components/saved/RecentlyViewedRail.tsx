import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { PersistedSavedProperty } from '../../utils/localPersistence';
import { formatINRCompact, formatPriceInCurrency, type DisplayCurrency } from '../../utils/currency';
import { extractCardPhotos } from '../ui/SwipeableCardPhotoCarousel';
import { SpringHeartButton } from '../ui/SpringHeartButton';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface RecentlyViewedRailProps {
  items: PersistedSavedProperty[];
  currency: DisplayCurrency;
  savedIdSet: Set<string>;
  onPressViewAll: () => void;
  onOpenProperty: (item: PersistedSavedProperty) => void;
  onToggleSave: (item: PersistedSavedProperty) => void;
  onLongPressSave?: (item: PersistedSavedProperty) => void;
  onPressMore?: (item: PersistedSavedProperty) => void;
}

export const RecentlyViewedRail = React.memo<RecentlyViewedRailProps>(
  function RecentlyViewedRail({
    items,
    currency,
    savedIdSet,
    onPressViewAll,
    onOpenProperty,
    onToggleSave,
    onLongPressSave,
    onPressMore,
  }) {
    const { colors, shadows } = useAppTheme();
    const styles = useMemo(() => createStyles(colors, shadows), [colors, shadows]);

    if (items.length === 0) {
      return null;
    }

    return (
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.headerRow}
          activeOpacity={0.72}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          onPress={() => {
            triggerSelectionHaptic();
            onPressViewAll();
          }}
          accessibilityRole="button"
          accessibilityLabel={`Recently Viewed, ${items.length} homes viewed. Open full list`}
        >
          <View style={styles.headerTitleGroup}>
            <Text style={styles.headerTitle}>Recently Viewed</Text>
            <View style={styles.sectionCountPill}>
              <Text style={styles.sectionCountText}>{items.length}</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.inkPrimary}
              style={{ marginLeft: 2, marginTop: 1 }}
            />
          </View>
        </TouchableOpacity>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.railContent}
        >
          {items.map((item) => {
            const photos = extractCardPhotos(item, 1);
            const cover = photos[0];
            const isSaved = savedIdSet.has(String(item.id));
            const compactPrice =
              currency === 'INR'
                ? formatINRCompact(item.price, item.list_type)
                : formatPriceInCurrency(item.price, currency, item.list_type, true);

            return (
              <View key={`recent-rail-${item.id}`} style={styles.railCard}>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => onOpenProperty(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title}, ${compactPrice}`}
                >
                  <View style={styles.photoBox}>
                    {cover ? (
                      <Image
                        source={{ uri: cover }}
                        style={styles.photo}
                        resizeMode="cover"
                        fadeDuration={0}
                      />
                    ) : (
                      <View style={[styles.photo, styles.photoFallback]}>
                        <Ionicons name="home-outline" size={24} color={colors.inkMuted} />
                      </View>
                    )}

                    <View style={styles.priceBadge}>
                      <Text style={styles.priceBadgeText} numberOfLines={1}>
                        {compactPrice}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardMeta}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View style={styles.cardBottomRow}>
                      <Text style={styles.cardSub} numberOfLines={1}>
                        {item.city || item.address || 'Luxury Residence'}
                      </Text>
                      {onPressMore ? (
                        <TouchableOpacity
                          style={styles.cardMoreBtn}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            triggerSelectionHaptic();
                            onPressMore(item);
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 6 }}
                          accessibilityRole="button"
                          accessibilityLabel={`More options for ${item.title}`}
                        >
                          <Ionicons
                            name="ellipsis-vertical"
                            size={13.5}
                            color={colors.inkSecondary}
                          />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>

                <View style={styles.heartWrap}>
                  <SpringHeartButton
                    isSaved={isSaved}
                    onToggle={() => onToggleSave(item)}
                    onLongPress={onLongPressSave ? () => onLongPressSave(item) : undefined}
                    variant="glass"
                    size={30}
                    accessibilityLabel={
                      isSaved
                        ? `Remove ${item.title} from saved`
                        : `Save ${item.title}`
                    }
                  />
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>
    );
  }
);

const createStyles = (colors: ThemePalette, shadows: ShadowTokens) =>
  StyleSheet.create({
    section: {
      marginBottom: 22,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 4,
      marginBottom: 10,
    },
    headerTitleGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.35,
    },
    sectionCountPill: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 7,
      paddingVertical: 1.5,
      borderRadius: 10,
    },
    sectionCountText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.inkSecondary,
    },
    railContent: {
      flexDirection: 'row',
      gap: 12,
      paddingVertical: 2,
    },
    railCard: {
      width: 196,
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      ...shadows.card,
    },
    photoBox: {
      width: '100%',
      height: 114,
      position: 'relative',
      backgroundColor: colors.surfaceSubtle,
    },
    photo: {
      width: '100%',
      height: '100%',
    },
    photoFallback: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    priceBadge: {
      position: 'absolute',
      bottom: 8,
      left: 8,
      backgroundColor: 'rgba(18, 17, 16, 0.78)',
      paddingHorizontal: 8,
      paddingVertical: 3.5,
      borderRadius: RADII.pill,
      maxWidth: 126,
    },
    priceBadgeText: {
      color: '#FFFFFF',
      fontSize: 11.5,
      fontWeight: '800',
    },
    heartWrap: {
      position: 'absolute',
      top: 7,
      right: 7,
    },
    cardMeta: {
      paddingHorizontal: 10,
      paddingTop: 8,
      paddingBottom: 9,
    },
    cardTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.inkPrimary,
      letterSpacing: -0.15,
    },
    cardBottomRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
      marginTop: 4,
    },
    cardSub: {
      flex: 1,
      fontSize: 11.5,
      fontWeight: '500',
      color: colors.inkMuted,
    },
    cardMoreBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
  });
