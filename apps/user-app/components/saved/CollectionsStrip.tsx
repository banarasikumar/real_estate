import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type AlertButton,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import {
  BUILTIN_FAVORITES_ID,
  BUILTIN_TOUR_LATER_ID,
  createCollection,
  deleteCollection,
  isSystemCollectionId,
  renameCollection,
  setCollectionsForProperty,
  toggleCollectionMembership,
  type AppSavedCollection,
} from '../../services/savedCollectionsStore';
import { cacheSavedPropertyMetadata } from '../../services/savedPropertiesStore';
import type { PersistedSavedProperty } from '../../utils/localPersistence';
import { TactilePressable } from '../ui/TactilePressable';
import { extractCardPhotos } from '../ui/SwipeableCardPhotoCarousel';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';

const COLLECTION_PRESETS = [
  'Weekend Tours',
  "Parents' Shortlist",
  'Sea-Facing Picks',
  'High Yield Rentals',
] as const;

export interface CollectionCoverCandidate {
  propertyId: string;
  title: string;
  photoUrl: string;
  locationLabel?: string | null;
}

export interface CollectionVisualSummary {
  coverUrl: string | null;
  coverUrls: string[];
  citiesLabel: string | null;
  coverCandidates: CollectionCoverCandidate[];
}

export function getCollectionCoverInfo(
  propertyIds: string[],
  propertiesById: Map<string, PersistedSavedProperty>,
  preferredCoverPropertyId?: string | null
): CollectionVisualSummary {
  const orderedIds = [...propertyIds];
  if (preferredCoverPropertyId) {
    const preferredIdx = orderedIds.findIndex(
      (id) => String(id) === String(preferredCoverPropertyId)
    );
    if (preferredIdx > 0) {
      const [preferred] = orderedIds.splice(preferredIdx, 1);
      orderedIds.unshift(preferred);
    }
  }

  const coverUrls: string[] = [];
  const coverCandidates: CollectionCoverCandidate[] = [];
  const cities: string[] = [];

  for (const pid of orderedIds) {
    const item = propertiesById.get(String(pid));
    if (!item) continue;

    const photos = extractCardPhotos(item, 1);
    if (photos[0]) {
      if (coverUrls.length < 3) {
        coverUrls.push(photos[0]);
      }
      coverCandidates.push({
        propertyId: String(item.id),
        title: item.title || 'Saved Residence',
        photoUrl: photos[0],
        locationLabel: item.city || item.address || null,
      });
    }

    const city = String(item.city || '').trim();
    if (city && !cities.includes(city)) {
      cities.push(city);
    }
  }

  const citiesLabel =
    cities.length === 0
      ? null
      : cities.length <= 2
        ? cities.join(' & ')
        : `${cities[0]}, ${cities[1]} +${cities.length - 2}`;

  return {
    coverUrl: coverUrls[0] ?? null,
    coverUrls,
    citiesLabel,
    coverCandidates,
  };
}

function getSystemIcon(
  col: AppSavedCollection
): keyof typeof Ionicons.glyphMap {
  if (col.id === BUILTIN_FAVORITES_ID) return 'heart';
  if (col.id === BUILTIN_TOUR_LATER_ID) return 'time';
  return 'folder';
}

export interface CollectionListSectionProps {
  userId?: string | null;
  collections: AppSavedCollection[];
  savedHomes: PersistedSavedProperty[];
  unavailableIdSet?: Set<string>;
  onSelectCollection: (collectionId: string) => void;
  onPressCreate: () => void;
  onPressRename: (collection: AppSavedCollection) => void;
  onShareCollection?: (collection: AppSavedCollection) => void;
  onOpenCoverPicker?: (
    collection: AppSavedCollection,
    candidates: CollectionCoverCandidate[]
  ) => void;
}

/**
 * AbodeMe Horizontal Split Collection Cards:
 * Displays a crisp 118x80 landscape cover thumbnail with subtle layered folder backing on the
 * left and collection metadata + "•••" action menu on the right.
 */
export const CollectionListSection = React.memo<CollectionListSectionProps>(
  function CollectionListSection({
    userId,
    collections,
    savedHomes,
    unavailableIdSet,
    onSelectCollection,
    onPressCreate,
    onPressRename,
    onShareCollection,
    onOpenCoverPicker,
  }) {
    const { colors, shadows, isDark } = useAppTheme();
    const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);

    const propertiesById = useMemo(() => {
      const map = new Map<string, PersistedSavedProperty>();
      for (const item of savedHomes) {
        map.set(String(item.id), item);
      }
      return map;
    }, [savedHomes]);

    const openCollectionActions = (
      col: AppSavedCollection,
      count: number,
      coverCandidates: CollectionCoverCandidate[]
    ) => {
      triggerSelectionHaptic();
      const isSystem = isSystemCollectionId(col.id);
      const buttons: AlertButton[] = [];

      if (!isSystem) {
        buttons.push({
          text: 'Rename Collection',
          onPress: () => onPressRename(col),
        });
      }

      if (coverCandidates.length >= 2 && onOpenCoverPicker) {
        buttons.push({
          text: 'Choose Cover Photo',
          onPress: () => onOpenCoverPicker(col, coverCandidates),
        });
      }

      if (count >= 1 && onShareCollection) {
        buttons.push({
          text: 'Share Shortlist',
          onPress: () => onShareCollection(col),
        });
      }

      if (isSystem && buttons.length === 0) {
        buttons.push({
          text: 'View Collection',
          onPress: () => onSelectCollection(col.id),
        });
      }

      if (!isSystem) {
        buttons.push({
          text: 'Delete Collection',
          style: 'destructive',
          onPress: () => {
            void deleteCollection(userId, col.id);
          },
        });
      }

      buttons.push({ text: 'Cancel', style: 'cancel' });

      Alert.alert(
        col.name,
        `${count} ${count === 1 ? 'saved residence' : 'saved residences'}`,
        buttons
      );
    };

    return (
      <View style={styles.listSection}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleGroup}>
            <Text style={styles.sectionTitle}>Collections</Text>
            <View style={styles.sectionCountPill}>
              <Text style={styles.sectionCountText}>{collections.length}</Text>
            </View>
          </View>

          <TactilePressable
            scaleTo={0.95}
            onPress={onPressCreate}
            style={styles.newColHeaderBtn}
            accessibilityRole="button"
            accessibilityLabel="Create new saved collection"
          >
            <Ionicons
              name="add"
              size={15}
              color={colors.brandPrimary}
              style={{ marginRight: 3 }}
            />
            <Text style={styles.newColHeaderText}>New</Text>
          </TactilePressable>
        </View>

        <View style={styles.cardsColumn}>
          {collections.map((col) => {
            const validIds = col.property_ids.filter((pid) => {
              const id = String(pid);
              return propertiesById.has(id) && !unavailableIdSet?.has(id);
            });
            const count = validIds.length;
            const { coverUrl, citiesLabel, coverCandidates } = getCollectionCoverInfo(
              validIds,
              propertiesById,
              col.cover_property_id
            );
            const isSystem = isSystemCollectionId(col.id);
            const isFav = col.id === BUILTIN_FAVORITES_ID;
            const isTourLater = col.id === BUILTIN_TOUR_LATER_ID;
            const accentColor = colors.brandPrimary;

            const countLabel = `${count} ${count === 1 ? 'residence' : 'residences'}`;
            const rolePrefix = isFav ? 'Default' : isTourLater ? 'Tour queue' : null;
            const subtitle = [rolePrefix, countLabel, citiesLabel]
              .filter(Boolean)
              .join(' · ');

            return (
              <TouchableOpacity
                key={col.id}
                activeOpacity={0.84}
                onPress={() => {
                  triggerSelectionHaptic();
                  onSelectCollection(col.id);
                }}
                onLongPress={() =>
                  openCollectionActions(col, count, coverCandidates)
                }
                style={styles.splitCard}
                accessibilityRole="button"
                accessibilityLabel={`${col.name}, ${countLabel}`}
              >
                {/* Left Stacked Dossier Frame + 118x80 Landscape Thumbnail */}
                <View style={styles.thumbStackWrap}>
                  <View
                    style={[
                      styles.thumbDeckShadow,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(18,17,16,0.08)',
                      },
                    ]}
                  />
                  <View style={styles.thumbFrame}>
                    {coverUrl ? (
                      <Image
                        source={{ uri: coverUrl }}
                        style={styles.thumbImage}
                        resizeMode="cover"
                        fadeDuration={0}
                      />
                    ) : (
                      <View
                        style={[
                          styles.thumbEmpty,
                          { backgroundColor: colors.brandSoft },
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
                          size={26}
                          color={accentColor}
                        />
                      </View>
                    )}

                    <View
                      style={[
                        styles.thumbKindBadge,
                        { backgroundColor: accentColor },
                      ]}
                    >
                      <Ionicons
                        name={getSystemIcon(col)}
                        size={10.5}
                        color="#FFFFFF"
                      />
                    </View>
                  </View>
                </View>

                {/* Right Editorial Metadata */}
                <View style={styles.splitRightCol}>
                  <View style={styles.splitTitleRow}>
                    <Text style={styles.splitTitle} numberOfLines={1}>
                      {col.name}
                    </Text>
                  </View>

                  <Text style={styles.splitSubtitle} numberOfLines={2}>
                    {subtitle}
                  </Text>
                </View>

                {/* Right Three-Dot Overflow Menu (YouTube-inspired) */}
                <View style={styles.splitEndActions}>
                  <TouchableOpacity
                    style={styles.rowMenuBtn}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      openCollectionActions(col, count, coverCandidates);
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Options for ${col.name}`}
                  >
                    <Ionicons
                      name="ellipsis-horizontal"
                      size={18}
                      color={colors.inkSecondary}
                    />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  }
);

export interface CreateCollectionModalProps {
  visible: boolean;
  userId?: string | null;
  editingCollection?: AppSavedCollection | null;
  onCreated?: (col: AppSavedCollection) => void | Promise<void>;
  onClose: () => void;
}

export const CreateCollectionModal: React.FC<CreateCollectionModalProps> = ({
  visible,
  userId,
  editingCollection,
  onCreated,
  onClose,
}) => {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(editingCollection?.name || '');
      setSubmitting(false);
    }
  }, [visible, editingCollection]);

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      if (editingCollection) {
        await renameCollection(userId, editingCollection.id, trimmed);
      } else {
        const created = await createCollection(userId, trimmed, null);
        if (created) {
          await onCreated?.(created);
        }
      }
      triggerSuccessHaptic();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={styles.modalRoot} edges={['top', 'bottom', 'left', 'right']}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.modalTopBar}>
              <Text style={styles.modalTitle}>
                {editingCollection ? 'Rename Collection' : 'New Collection'}
              </Text>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={20} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.fieldLabel}>Collection Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Weekend Site Visits"
                placeholderTextColor={colors.inkSubtle}
                style={styles.input}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={() => void handleSubmit()}
              />

              {!editingCollection ? (
                <>
                  <Text style={styles.fieldLabel}>Quick Ideas</Text>
                  <View style={styles.presetsWrap}>
                    {COLLECTION_PRESETS.map((preset) => (
                      <TouchableOpacity
                        key={preset}
                        style={styles.presetChip}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setName(preset);
                        }}
                      >
                        <Text style={styles.presetChipText}>{preset}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : null}

              <TouchableOpacity
                style={[styles.primaryBtn, (!name.trim() || submitting) && { opacity: 0.55 }]}
                disabled={!name.trim() || submitting}
                onPress={() => void handleSubmit()}
              >
                <Text style={styles.primaryBtnText}>
                  {editingCollection ? 'Save Name' : 'Create Collection'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

export interface AssignCollectionModalProps {
  visible: boolean;
  mode?: 'quick' | 'multi';
  userId?: string | null;
  propertyId: string | null;
  propertyTitle?: string;
  propertyData?: Record<string, any> | null;
  collections: AppSavedCollection[];
  propertiesById: Map<string, PersistedSavedProperty>;
  unavailableIdSet?: Set<string>;
  onPressCreateNew: () => void;
  onQuickSelected?: (collectionId: string, collectionName: string) => void;
  onMultiSaved?: (collectionId: string | null, collectionName: string | null) => void;
  onClose: () => void;
}

export const AssignCollectionModal: React.FC<AssignCollectionModalProps> = ({
  visible,
  mode = 'quick',
  userId,
  propertyId,
  propertyTitle,
  propertyData,
  collections,
  propertiesById,
  unavailableIdSet,
  onPressCreateNew,
  onQuickSelected,
  onMultiSaved,
  onClose,
}) => {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [initialIds, setInitialIds] = useState<string[]>([]);

  useEffect(() => {
    if (visible && propertyId) {
      const active = collections
        .filter((c) => c.property_ids.includes(String(propertyId)))
        .map((c) => c.id);
      setSelectedIds(active);
      setInitialIds(active);
    }
  }, [visible, propertyId, collections]);

  const handleRowPress = async (col: AppSavedCollection) => {
    if (!propertyId) return;
    const pid = String(propertyId);

    if (mode === 'multi') {
      triggerSelectionHaptic();
      setSelectedIds((prev) =>
        prev.includes(col.id) ? prev.filter((id) => id !== col.id) : [...prev, col.id]
      );
      return;
    }

    // Quick-toggle mode (YouTube-inspired):
    // - Deselecting removes immediately and keeps the sheet open
    // - Selecting adds immediately, closes the sheet, and shows the toast
    const isCurrentlyChecked = col.property_ids.includes(pid);
    if (isCurrentlyChecked) {
      triggerSelectionHaptic();
      await toggleCollectionMembership(userId, col.id, pid);
      return;
    }

    if (propertyData) {
      cacheSavedPropertyMetadata(userId, propertyData);
    } else {
      cacheSavedPropertyMetadata(userId, pid);
    }
    await toggleCollectionMembership(userId, col.id, pid);
    triggerSuccessHaptic();
    onClose();
    onQuickSelected?.(col.id, col.name);
  };

  const handleDoneMulti = async () => {
    if (!propertyId) {
      onClose();
      return;
    }
    const pid = String(propertyId);
    if (selectedIds.length > 0) {
      cacheSavedPropertyMetadata(userId, propertyData ?? pid);
    }
    await setCollectionsForProperty(userId, pid, selectedIds);
    triggerSuccessHaptic();
    onClose();

    const newlyAddedId = selectedIds.find((id) => !initialIds.includes(id)) ?? selectedIds[0] ?? null;
    const matchedCol = newlyAddedId
      ? collections.find((c) => c.id === newlyAddedId)
      : null;
    onMultiSaved?.(matchedCol?.id ?? null, matchedCol?.name ?? null);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.sheetOverlayRoot}>
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel="Close Save to sheet"
        />
        <SafeAreaView style={styles.sheetContainer} edges={['bottom', 'left', 'right']}>
          <View style={styles.sheetHandle} />

          <View style={styles.sheetHeader}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.sheetTitle}>
                {mode === 'multi' ? 'Select collections' : 'Save to...'}
              </Text>
              {propertyTitle ? (
                <Text style={styles.sheetSub} numberOfLines={1}>
                  {propertyTitle}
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

          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {collections.map((col) => {
              const pid = String(propertyId || '');
              const checked =
                mode === 'multi'
                  ? selectedIds.includes(col.id)
                  : Boolean(pid && col.property_ids.includes(pid));
              const activeIds = col.property_ids.filter(
                (id) => !unavailableIdSet?.has(String(id))
              );
              const { coverUrl } = getCollectionCoverInfo(
                activeIds,
                propertiesById,
                col.cover_property_id
              );
              const isFav = col.id === BUILTIN_FAVORITES_ID;
              const isTour = col.id === BUILTIN_TOUR_LATER_ID;
              const accentColor = colors.brandPrimary;
              const count = activeIds.length;
              const subText = isFav
                ? `Default · ${count} ${count === 1 ? 'home' : 'homes'}`
                : isTour
                  ? `Built-in · ${count} ${count === 1 ? 'home' : 'homes'}`
                  : `${count} ${count === 1 ? 'home' : 'homes'}`;

              return (
                <TouchableOpacity
                  key={col.id}
                  style={[styles.sheetRow, checked && styles.sheetRowActive]}
                  onPress={() => void handleRowPress(col)}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityState={{ selected: checked }}
                  accessibilityLabel={`${col.name}, ${checked ? 'saved' : 'not saved'}`}
                >
                  <View style={styles.sheetRowThumbFrame}>
                    {coverUrl ? (
                      <Image
                        source={{ uri: coverUrl }}
                        style={styles.sheetRowThumbImg}
                        resizeMode="cover"
                        fadeDuration={0}
                      />
                    ) : (
                      <View
                        style={[
                          styles.sheetRowThumbFallback,
                          { backgroundColor: colors.brandSoft },
                        ]}
                      >
                        <Ionicons
                          name={
                            isFav
                              ? 'heart-outline'
                              : isTour
                                ? 'time-outline'
                                : 'folder-outline'
                          }
                          size={18}
                          color={accentColor}
                        />
                      </View>
                    )}
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.assignName} numberOfLines={1}>
                      {col.name}
                    </Text>
                    <Text style={styles.assignCount} numberOfLines={1}>
                      {subText}
                    </Text>
                  </View>

                  <Ionicons
                    name={
                      mode === 'multi'
                        ? checked
                          ? 'checkbox'
                          : 'square-outline'
                        : checked
                          ? 'bookmark'
                          : 'bookmark-outline'
                    }
                    size={22}
                    color={checked ? accentColor : colors.inkSubtle}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Pinned Bottom Bar */}
          <View style={styles.sheetFooter}>
            <TouchableOpacity
              style={[
                styles.newCollectionFooterBtn,
                mode === 'multi' && { flex: 1, marginBottom: 0 },
              ]}
              onPress={() => {
                triggerSelectionHaptic();
                onPressCreateNew();
              }}
              activeOpacity={0.82}
            >
              <Ionicons
                name="add"
                size={19}
                color={colors.inkPrimary}
                style={{ marginRight: 6 }}
              />
              <Text style={styles.newCollectionFooterText}>New collection</Text>
            </TouchableOpacity>

            {mode === 'multi' ? (
              <TouchableOpacity
                style={styles.multiDoneBtn}
                onPress={() => void handleDoneMulti()}
                activeOpacity={0.85}
              >
                <Text style={styles.multiDoneText}>Done</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    listSection: {
      marginBottom: 22,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    sectionTitleGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sectionTitle: {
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
    newColHeaderBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 11,
      paddingVertical: 5.5,
      borderRadius: RADII.pill,
    },
    newColHeaderText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    cardsColumn: {
      gap: 11,
    },
    splitCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      padding: 10,
      gap: 12,
      ...shadows.card,
    },
    thumbStackWrap: {
      width: 118,
      height: 84,
      justifyContent: 'flex-end',
      position: 'relative',
      flexShrink: 0,
    },
    thumbDeckShadow: {
      position: 'absolute',
      top: 0,
      left: 8,
      right: 8,
      height: 10,
      borderTopLeftRadius: 8,
      borderTopRightRadius: 8,
    },
    thumbFrame: {
      width: 118,
      height: 78,
      borderRadius: 11,
      overflow: 'hidden',
      backgroundColor: colors.surfaceSubtle,
      position: 'relative',
    },
    thumbImage: {
      width: '100%',
      height: '100%',
    },
    thumbEmpty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    thumbKindBadge: {
      position: 'absolute',
      top: 6,
      left: 6,
      width: 21,
      height: 21,
      borderRadius: 10.5,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'rgba(255,255,255,0.85)',
    },
    splitRightCol: {
      flex: 1,
      minWidth: 0,
      justifyContent: 'center',
    },
    splitTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    splitTitle: {
      flex: 1,
      fontSize: 15.5,
      fontWeight: '700',
      color: colors.inkPrimary,
      letterSpacing: -0.2,
    },
    splitSubtitle: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.inkMuted,
      marginTop: 4,
      lineHeight: 17,
    },
    splitEndActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      flexShrink: 0,
    },
    rowMenuBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalRoot: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    modalTopBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
      backgroundColor: colors.surface,
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalBody: {
      padding: 18,
      paddingBottom: 40,
    },
    fieldLabel: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkSecondary,
      marginBottom: 8,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.inkPrimary,
      marginBottom: 18,
    },
    presetsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 20,
    },
    presetChip: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    presetChipText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkPrimary,
    },
    primaryBtn: {
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.button,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.brandForeground,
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
      maxHeight: '76%',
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
      fontSize: 18.5,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.3,
    },
    sheetSub: {
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 2,
    },
    sheetScroll: {
      flexGrow: 0,
    },
    sheetScrollContent: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      gap: 8,
    },
    sheetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.canvas,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 14,
      paddingHorizontal: 10,
      paddingVertical: 9,
    },
    sheetRowActive: {
      backgroundColor: colors.brandSoft,
      borderColor: colors.brandBorder,
    },
    sheetRowThumbFrame: {
      width: 64,
      height: 46,
      borderRadius: 9,
      overflow: 'hidden',
      backgroundColor: colors.surfaceSubtle,
      flexShrink: 0,
    },
    sheetRowThumbImg: {
      width: '100%',
      height: '100%',
    },
    sheetRowThumbFallback: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    assignName: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    assignCount: {
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 1.5,
    },
    sheetFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.borderHairline,
      backgroundColor: colors.surface,
    },
    newCollectionFooterBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: RADII.pill,
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    newCollectionFooterText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    multiDoneBtn: {
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.pill,
      paddingVertical: 12,
      paddingHorizontal: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    multiDoneText: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.brandForeground,
    },
  });
