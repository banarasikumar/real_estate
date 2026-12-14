import React, { useMemo } from 'react';
import {
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { PersistedSavedProperty } from '../../utils/localPersistence';
import { extractCardPhotos } from '../ui/SwipeableCardPhotoCarousel';
import {
  formatINRCompact,
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface SavedPropertyActionSheetProps {
  visible: boolean;
  source: 'recent' | 'saved';
  property: PersistedSavedProperty | null;
  currency: DisplayCurrency;
  isSaved: boolean;
  collectionName?: string | null;
  canSetAsCover?: boolean;
  isAlreadyCover?: boolean;
  onPressSaveToCollection: () => void;
  onPressSetAsCover?: () => void;
  onPressShare: () => void;
  onPressRemove: () => void;
  onClose: () => void;
}

export const SavedPropertyActionSheet: React.FC<SavedPropertyActionSheetProps> = ({
  visible,
  source,
  property,
  currency,
  isSaved,
  collectionName,
  canSetAsCover = false,
  isAlreadyCover = false,
  onPressSaveToCollection,
  onPressSetAsCover,
  onPressShare,
  onPressRemove,
  onClose,
}) => {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);

  const photoUrl = property ? extractCardPhotos(property, 1)[0] ?? null : null;
  const compactPrice = useMemo(() => {
    if (!property) return '';
    return currency === 'INR'
      ? formatINRCompact(property.price, property.list_type)
      : formatPriceInCurrency(property.price, currency, property.list_type, true);
  }, [property, currency]);

  const subtitle = useMemo(() => {
    if (!property) return '';
    const location = property.city || property.address || null;
    return [compactPrice, location].filter(Boolean).join(' · ');
  }, [property, compactPrice]);

  const dangerColor = isDark ? '#F87171' : '#DC2626';
  const dangerSoft = isDark
    ? 'rgba(248, 113, 113, 0.14)'
    : 'rgba(220, 38, 38, 0.08)';

  const removeLabel =
    source === 'recent'
      ? 'Remove from Recently Viewed'
      : collectionName
        ? `Remove from ${collectionName}`
        : 'Remove from collection';

  const removeSub =
    source === 'recent'
      ? 'Delete only this listing from your viewed history'
      : 'Remove only this residence from this collection';

  return (
    <Modal
      visible={visible && Boolean(property)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.sheetOverlayRoot}>
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel="Close listing options"
        />
        <SafeAreaView style={styles.sheetContainer} edges={['bottom', 'left', 'right']}>
          <View style={styles.sheetHandle} />

          {property ? (
            <>
              {/* Property Preview Header */}
              <View style={styles.sheetHeader}>
                <View style={styles.previewThumbFrame}>
                  {photoUrl ? (
                    <Image
                      source={{ uri: photoUrl }}
                      style={styles.previewThumbImg}
                      resizeMode="cover"
                      fadeDuration={0}
                    />
                  ) : (
                    <View style={styles.previewThumbFallback}>
                      <Ionicons
                        name="home-outline"
                        size={18}
                        color={colors.brandPrimary}
                      />
                    </View>
                  )}
                </View>

                <View style={styles.headerMetaCol}>
                  <Text style={styles.headerTitle} numberOfLines={1}>
                    {property.title}
                  </Text>
                  {subtitle ? (
                    <Text style={styles.headerSub} numberOfLines={1}>
                      {subtitle}
                    </Text>
                  ) : null}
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

              {/* Action Rows */}
              <View style={styles.actionsBody}>
                <TouchableOpacity
                  style={styles.actionRow}
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onPressSaveToCollection();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    source === 'saved' || isSaved
                      ? 'Save or organize in collections'
                      : 'Save to collection'
                  }
                >
                  <View
                    style={[
                      styles.actionIconBox,
                      { backgroundColor: colors.brandSoft },
                    ]}
                  >
                    <Ionicons
                      name={isSaved ? 'bookmark' : 'bookmark-outline'}
                      size={18}
                      color={colors.brandPrimary}
                    />
                  </View>
                  <View style={styles.actionTextCol}>
                    <Text style={styles.actionLabel}>
                      {source === 'saved'
                        ? 'Manage collections'
                        : isSaved
                          ? 'Save to collections'
                          : 'Save to collection'}
                    </Text>
                    <Text style={styles.actionSub} numberOfLines={1}>
                      {isSaved
                        ? 'Add or remove from Favorites, Tour Later & custom lists'
                        : 'Save to Favorites, Tour Later, or a custom shortlist'}
                    </Text>
                  </View>
                </TouchableOpacity>

                {source === 'saved' && canSetAsCover && onPressSetAsCover ? (
                  <TouchableOpacity
                    style={[
                      styles.actionRow,
                      isAlreadyCover && { opacity: 0.68 },
                    ]}
                    disabled={isAlreadyCover}
                    activeOpacity={0.78}
                    onPress={() => {
                      triggerSelectionHaptic();
                      onPressSetAsCover();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isAlreadyCover
                        ? 'Already set as collection cover photo'
                        : 'Set as collection cover photo'
                    }
                  >
                    <View
                      style={[
                        styles.actionIconBox,
                        { backgroundColor: colors.surfaceSubtle },
                      ]}
                    >
                      <Ionicons
                        name={isAlreadyCover ? 'checkmark-circle' : 'images-outline'}
                        size={18}
                        color={
                          isAlreadyCover ? colors.brandPrimary : colors.inkPrimary
                        }
                      />
                    </View>
                    <View style={styles.actionTextCol}>
                      <Text style={styles.actionLabel}>
                        {isAlreadyCover
                          ? 'Current collection cover'
                          : 'Set as collection cover'}
                      </Text>
                      <Text style={styles.actionSub} numberOfLines={1}>
                        {collectionName
                          ? `Feature this photo for "${collectionName}"`
                          : 'Use this listing photo to lead this collection'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={styles.actionRow}
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onPressShare();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Share ${property.title}`}
                >
                  <View
                    style={[
                      styles.actionIconBox,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <Ionicons
                      name="share-outline"
                      size={18}
                      color={colors.inkPrimary}
                    />
                  </View>
                  <View style={styles.actionTextCol}>
                    <Text style={styles.actionLabel}>Share residence</Text>
                    <Text style={styles.actionSub} numberOfLines={1}>
                      Send price, locality &amp; listing photo
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.divider} />

                <TouchableOpacity
                  style={styles.actionRow}
                  activeOpacity={0.78}
                  onPress={onPressRemove}
                  accessibilityRole="button"
                  accessibilityLabel={removeLabel}
                >
                  <View
                    style={[
                      styles.actionIconBox,
                      { backgroundColor: dangerSoft },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={18} color={dangerColor} />
                  </View>
                  <View style={styles.actionTextCol}>
                    <Text style={[styles.actionLabel, { color: dangerColor }]}>
                      {removeLabel}
                    </Text>
                    <Text style={styles.actionSub} numberOfLines={1}>
                      {removeSub}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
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
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
      gap: 12,
    },
    previewThumbFrame: {
      width: 56,
      height: 42,
      borderRadius: 9,
      overflow: 'hidden',
      backgroundColor: colors.surfaceSubtle,
      flexShrink: 0,
    },
    previewThumbImg: {
      width: '100%',
      height: '100%',
    },
    previewThumbFallback: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.brandSoft,
    },
    headerMetaCol: {
      flex: 1,
      minWidth: 0,
    },
    headerTitle: {
      fontSize: 15.5,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.2,
    },
    headerSub: {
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
      flexShrink: 0,
    },
    actionsBody: {
      paddingHorizontal: 14,
      paddingTop: 8,
      paddingBottom: 14,
      gap: 2,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 10,
      borderRadius: RADII.button,
      gap: 12,
    },
    actionIconBox: {
      width: 38,
      height: 38,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    actionTextCol: {
      flex: 1,
      minWidth: 0,
    },
    actionLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    actionSub: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
      marginTop: 1.5,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderHairline,
      marginHorizontal: 8,
      marginVertical: 4,
    },
  });
