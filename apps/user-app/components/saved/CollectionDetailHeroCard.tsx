import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  BUILTIN_FAVORITES_ID,
  BUILTIN_TOUR_LATER_ID,
  isSystemCollectionId,
  setCollectionCover,
  type AppSavedCollection,
} from '../../services/savedCollectionsStore';
import type { PersistedSavedProperty } from '../../utils/localPersistence';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { formatINRCompact, formatPriceInCurrency, type DisplayCurrency } from '../../utils/currency';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';
import {
  getCollectionCoverInfo,
  type CollectionCoverCandidate,
} from './CollectionsStrip';

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length !== 6 && cleaned.length !== 3) {
    return `rgba(13, 110, 122, ${alpha})`;
  }
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) {
    return `rgba(13, 110, 122, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatPortfolioPriceSummary(
  homes: PersistedSavedProperty[],
  currency: DisplayCurrency
): string {
  if (homes.length === 0) {
    return 'Empty shortlist';
  }

  const fmt = (price: number, listType?: string) =>
    currency === 'INR'
      ? formatINRCompact(price, listType)
      : formatPriceInCurrency(price, currency, listType, true);

  const salePrices: number[] = [];
  const rentPrices: number[] = [];
  for (const h of homes) {
    const p = Number(h.price);
    if (!Number.isFinite(p) || p <= 0) continue;
    if (h.list_type === 'RENT') {
      rentPrices.push(p);
    } else {
      salePrices.push(p);
    }
  }

  if (salePrices.length > 0 && rentPrices.length > 0) {
    return `${salePrices.length} for sale · ${rentPrices.length} for rent`;
  }

  if (salePrices.length > 0) {
    const min = Math.min(...salePrices);
    const max = Math.max(...salePrices);
    return min === max
      ? fmt(min, 'SALE')
      : `${fmt(min, 'SALE')} – ${fmt(max, 'SALE')}`;
  }

  if (rentPrices.length > 0) {
    const min = Math.min(...rentPrices);
    const max = Math.max(...rentPrices);
    return min === max
      ? fmt(min, 'RENT')
      : `${fmt(min, 'RENT')} – ${fmt(max, 'RENT')}`;
  }

  return `${homes.length} ${homes.length === 1 ? 'residence' : 'residences'}`;
}

export interface CollectionDetailHeroCardProps {
  userId?: string | null;
  collection: AppSavedCollection;
  homes: PersistedSavedProperty[];
  currency: DisplayCurrency;
  compareMode: boolean;
  onToggleCompareMode: () => void;
  onShareCollection: () => void;
  onManageCollection?: () => void;
}

/**
 * Editorial Split Dossier Hero Card rendered at the top of a drilled-in collection.
 * Pairs a 1+2 architectural photo mosaic (or framed cover / empty state) on the left with
 * real-estate price range, city coverage, cover-photo customization, and quick actions.
 */
export const CollectionDetailHeroCard = React.memo<CollectionDetailHeroCardProps>(
  function CollectionDetailHeroCard({
    userId,
    collection,
    homes,
    currency,
    compareMode,
    onToggleCompareMode,
    onShareCollection,
    onManageCollection,
  }) {
    const { colors, shadows, isDark } = useAppTheme();
    const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
    const [coverPickerOpen, setCoverPickerOpen] = useState(false);

    const isSystem = isSystemCollectionId(collection.id);
    const isFav = collection.id === BUILTIN_FAVORITES_ID;
    const isTourLater = collection.id === BUILTIN_TOUR_LATER_ID;
    const accentColor = colors.brandPrimary;

    const propertiesById = useMemo(() => {
      const map = new Map<string, PersistedSavedProperty>();
      for (const h of homes) {
        map.set(String(h.id), h);
      }
      return map;
    }, [homes]);

    const visual = useMemo(() => {
      const orderedIds = homes.map((h) => String(h.id));
      return getCollectionCoverInfo(
        orderedIds,
        propertiesById,
        collection.cover_property_id
      );
    }, [homes, propertiesById, collection.cover_property_id]);

    const roleLabel = isFav
      ? 'Default Shortlist'
      : isTourLater
        ? 'Tour Queue'
        : 'Curated Collection';

    const priceSummary = useMemo(
      () => formatPortfolioPriceSummary(homes, currency),
      [homes, currency]
    );

    const countLabel = `${homes.length} ${homes.length === 1 ? 'residence' : 'residences'}`;
    const metaSubline = [countLabel, visual.citiesLabel].filter(Boolean).join(' · ');

    const canPickCover = visual.coverCandidates.length >= 2;
    const activeCoverPropertyId =
      visual.coverCandidates[0]?.propertyId ?? collection.cover_property_id ?? null;

    const gradientColors = useMemo(
      () =>
        isDark
          ? ([
              hexToRgba(accentColor, 0.22),
              hexToRgba(accentColor, 0.08),
              colors.surface,
            ] as const)
          : ([
              hexToRgba(accentColor, 0.13),
              hexToRgba(accentColor, 0.04),
              colors.surface,
            ] as const),
      [accentColor, isDark, colors.surface]
    );

    const showActionsRow = homes.length > 0 || !isSystem;

    const renderCoverVisual = () => {
      const { coverUrls } = visual;

      if (coverUrls.length >= 3) {
        return (
          <View style={styles.mosaicRow}>
            <Image
              source={{ uri: coverUrls[0] }}
              style={styles.mosaicLeadImg}
              resizeMode="cover"
              fadeDuration={0}
            />
            <View style={styles.mosaicRightCol}>
              <Image
                source={{ uri: coverUrls[1] }}
                style={styles.mosaicSubImg}
                resizeMode="cover"
                fadeDuration={0}
              />
              <Image
                source={{ uri: coverUrls[2] }}
                style={styles.mosaicSubImg}
                resizeMode="cover"
                fadeDuration={0}
              />
            </View>
          </View>
        );
      }

      if (coverUrls.length === 2) {
        return (
          <View style={styles.diptychRow}>
            <Image
              source={{ uri: coverUrls[0] }}
              style={styles.diptychImg}
              resizeMode="cover"
              fadeDuration={0}
            />
            <Image
              source={{ uri: coverUrls[1] }}
              style={styles.diptychImg}
              resizeMode="cover"
              fadeDuration={0}
            />
          </View>
        );
      }

      if (coverUrls.length === 1) {
        return (
          <Image
            source={{ uri: coverUrls[0] }}
            style={styles.singleCoverImg}
            resizeMode="cover"
            fadeDuration={0}
          />
        );
      }

      return (
        <View
          style={[
            styles.emptyCoverBox,
            { backgroundColor: hexToRgba(accentColor, isDark ? 0.18 : 0.1) },
          ]}
        >
          <Ionicons
            name={
              isFav
                ? 'heart-outline'
                : isTourLater
                  ? 'time-outline'
                  : 'folder-open-outline'
            }
            size={28}
            color={accentColor}
          />
        </View>
      );
    };

    return (
      <>
        <View style={styles.cardOuter}>
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardGradient}
          >
            {/* Top Split Row: Framed Architectural Mosaic + Dossier Metrics */}
            <View style={styles.topRow}>
              <TouchableOpacity
                activeOpacity={canPickCover ? 0.84 : 1}
                disabled={!canPickCover}
                onPress={() => {
                  triggerSelectionHaptic();
                  setCoverPickerOpen(true);
                }}
                style={styles.coverStackWrap}
                accessibilityRole={canPickCover ? 'button' : 'image'}
                accessibilityLabel={
                  canPickCover
                    ? `Change cover photo for ${collection.name}`
                    : `${collection.name} cover preview`
                }
              >
                <View
                  style={[
                    styles.coverDeckBack,
                    { backgroundColor: hexToRgba(accentColor, isDark ? 0.28 : 0.18) },
                  ]}
                />
                <View style={styles.coverFrame}>
                  {renderCoverVisual()}

                  {canPickCover ? (
                    <View style={styles.editCoverBadge}>
                      <Ionicons name="pencil" size={11} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>
              </TouchableOpacity>

              <View style={styles.infoCol}>
                <View style={styles.roleBadgeRow}>
                  <View
                    style={[styles.roleDot, { backgroundColor: accentColor }]}
                  />
                  <Text style={styles.roleText} numberOfLines={1}>
                    {roleLabel}
                  </Text>
                </View>

                <Text style={styles.priceHeadline} numberOfLines={1}>
                  {priceSummary}
                </Text>

                <Text style={styles.metaSubline} numberOfLines={1}>
                  {homes.length > 0
                    ? metaSubline
                    : 'Tap a heart on any home to add it'}
                </Text>
              </View>
            </View>

            {/* Bottom Utility Pill Row */}
            {showActionsRow ? (
              <View style={styles.actionsRow}>
                {homes.length >= 2 ? (
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={onToggleCompareMode}
                    style={[
                      styles.actionPill,
                      compareMode && styles.actionPillActive,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      compareMode ? 'Exit compare mode' : 'Compare homes in collection'
                    }
                  >
                    <Ionicons
                      name="git-compare-outline"
                      size={13.5}
                      color={compareMode ? colors.brandForeground : colors.inkPrimary}
                      style={{ marginRight: 5 }}
                    />
                    <Text
                      style={[
                        styles.actionPillText,
                        compareMode && styles.actionPillTextActive,
                      ]}
                    >
                      {compareMode ? 'Comparing' : 'Compare'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {homes.length >= 1 ? (
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={onShareCollection}
                    style={styles.actionPill}
                    accessibilityRole="button"
                    accessibilityLabel={`Share ${collection.name} shortlist`}
                  >
                    <Ionicons
                      name="share-outline"
                      size={13.5}
                      color={colors.inkPrimary}
                      style={{ marginRight: 5 }}
                    />
                    <Text style={styles.actionPillText}>Share</Text>
                  </TouchableOpacity>
                ) : null}

                {canPickCover ? (
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setCoverPickerOpen(true);
                    }}
                    style={styles.actionPill}
                    accessibilityRole="button"
                    accessibilityLabel="Choose collection cover photo"
                  >
                    <Ionicons
                      name="images-outline"
                      size={13.5}
                      color={colors.inkPrimary}
                      style={{ marginRight: 5 }}
                    />
                    <Text style={styles.actionPillText}>Cover</Text>
                  </TouchableOpacity>
                ) : null}

                {!isSystem && onManageCollection ? (
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={onManageCollection}
                    style={[styles.actionPill, styles.managePill]}
                    accessibilityRole="button"
                    accessibilityLabel={`Manage ${collection.name} collection`}
                  >
                    <Ionicons
                      name="ellipsis-horizontal"
                      size={15}
                      color={colors.inkPrimary}
                    />
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
          </LinearGradient>
        </View>

        <CollectionCoverPickerModal
          visible={coverPickerOpen}
          collectionName={collection.name}
          candidates={visual.coverCandidates}
          selectedPropertyId={activeCoverPropertyId}
          hasCustomCover={Boolean(collection.cover_property_id)}
          onSelectProperty={(propertyId) => {
            setCollectionCover(userId, collection.id, propertyId);
            triggerSuccessHaptic();
            setCoverPickerOpen(false);
          }}
          onResetDefault={() => {
            setCollectionCover(userId, collection.id, null);
            triggerSuccessHaptic();
            setCoverPickerOpen(false);
          }}
          onClose={() => setCoverPickerOpen(false)}
        />
      </>
    );
  }
);

export interface CollectionCoverPickerModalProps {
  visible: boolean;
  collectionName: string;
  candidates: CollectionCoverCandidate[];
  selectedPropertyId: string | null;
  hasCustomCover: boolean;
  onSelectProperty: (propertyId: string) => void;
  onResetDefault: () => void;
  onClose: () => void;
}

export const CollectionCoverPickerModal: React.FC<CollectionCoverPickerModalProps> = ({
  visible,
  collectionName,
  candidates,
  selectedPropertyId,
  hasCustomCover,
  onSelectProperty,
  onResetDefault,
  onClose,
}) => {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.sheetOverlayRoot}>
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel="Close cover photo picker"
        />
        <SafeAreaView style={styles.sheetContainer} edges={['bottom', 'left', 'right']}>
          <View style={styles.sheetHandle} />

          <View style={styles.sheetHeader}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.sheetTitle}>Choose cover photo</Text>
              <Text style={styles.sheetSub} numberOfLines={1}>
                Lead residence shown for &ldquo;{collectionName}&rdquo;
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={19} color={colors.inkPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {candidates.map((candidate) => {
              const isSelected = candidate.propertyId === selectedPropertyId;
              return (
                <TouchableOpacity
                  key={candidate.propertyId}
                  style={[styles.pickerRow, isSelected && styles.pickerRowActive]}
                  activeOpacity={0.8}
                  onPress={() => onSelectProperty(candidate.propertyId)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`Set ${candidate.title} as cover photo`}
                >
                  <Image
                    source={{ uri: candidate.photoUrl }}
                    style={styles.pickerThumb}
                    resizeMode="cover"
                    fadeDuration={0}
                  />
                  <View style={styles.pickerMetaCol}>
                    <Text style={styles.pickerTitle} numberOfLines={1}>
                      {candidate.title}
                    </Text>
                    {candidate.locationLabel ? (
                      <Text style={styles.pickerLocation} numberOfLines={1}>
                        {candidate.locationLabel}
                      </Text>
                    ) : null}
                  </View>
                  <Ionicons
                    name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={isSelected ? colors.brandPrimary : colors.inkSubtle}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {hasCustomCover ? (
            <View style={styles.sheetFooter}>
              <TouchableOpacity
                style={styles.resetCoverBtn}
                onPress={onResetDefault}
                activeOpacity={0.82}
              >
                <Ionicons
                  name="refresh-outline"
                  size={16}
                  color={colors.inkPrimary}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.resetCoverText}>Use newest saved home</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    cardOuter: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      marginBottom: 14,
      backgroundColor: colors.surface,
      ...shadows.card,
    },
    cardGradient: {
      padding: 12,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
    },
    coverStackWrap: {
      width: 112,
      height: 86,
      justifyContent: 'flex-end',
      position: 'relative',
      flexShrink: 0,
    },
    coverDeckBack: {
      position: 'absolute',
      top: 0,
      left: 8,
      right: 8,
      height: 10,
      borderTopLeftRadius: 8,
      borderTopRightRadius: 8,
    },
    coverFrame: {
      width: 112,
      height: 80,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(18,17,16,0.08)',
      position: 'relative',
    },
    mosaicRow: {
      flex: 1,
      flexDirection: 'row',
      gap: 2,
    },
    mosaicLeadImg: {
      width: 70,
      height: '100%',
    },
    mosaicRightCol: {
      flex: 1,
      gap: 2,
    },
    mosaicSubImg: {
      flex: 1,
      width: '100%',
    },
    diptychRow: {
      flex: 1,
      flexDirection: 'row',
      gap: 2,
    },
    diptychImg: {
      flex: 1,
      height: '100%',
    },
    singleCoverImg: {
      width: '100%',
      height: '100%',
    },
    emptyCoverBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    editCoverBadge: {
      position: 'absolute',
      bottom: 6,
      right: 6,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: 'rgba(18, 17, 16, 0.72)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.36)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoCol: {
      flex: 1,
      minWidth: 0,
      justifyContent: 'center',
    },
    roleBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 4,
    },
    roleDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      flexShrink: 0,
    },
    roleText: {
      fontSize: 11.5,
      fontWeight: '700',
      letterSpacing: 0.35,
      textTransform: 'uppercase',
      color: colors.inkSecondary,
      flex: 1,
    },
    priceHeadline: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.3,
      marginBottom: 3,
    },
    metaSubline: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.inkMuted,
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 11,
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.borderHairline,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 11,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    actionPillActive: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandPrimary,
    },
    actionPillText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    actionPillTextActive: {
      color: colors.brandForeground,
    },
    managePill: {
      marginLeft: 'auto',
      paddingHorizontal: 10,
    },
    sheetOverlayRoot: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    sheetBackdrop: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: isDark ? 'rgba(0, 0, 0, 0.65)' : 'rgba(18, 17, 16, 0.45)',
    },
    sheetContainer: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: '72%',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colors.borderHairline,
      ...shadows.hero,
    },
    sheetHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderHairline,
      alignSelf: 'center',
      marginTop: 10,
      marginBottom: 4,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
    },
    sheetTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.3,
    },
    sheetSub: {
      fontSize: 12.5,
      fontWeight: '500',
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
    sheetScroll: {
      maxHeight: 360,
    },
    sheetScrollContent: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 6,
    },
    pickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: 'transparent',
      gap: 12,
    },
    pickerRowActive: {
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.surfaceSubtle,
      borderColor: colors.borderHairline,
    },
    pickerThumb: {
      width: 68,
      height: 50,
      borderRadius: 9,
      backgroundColor: colors.surfaceSubtle,
      flexShrink: 0,
    },
    pickerMetaCol: {
      flex: 1,
      minWidth: 0,
    },
    pickerTitle: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    pickerLocation: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
      marginTop: 2,
    },
    sheetFooter: {
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.borderHairline,
      backgroundColor: colors.surface,
    },
    resetCoverBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: RADII.pill,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    resetCoverText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
  });
