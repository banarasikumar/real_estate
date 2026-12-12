import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import type { SavedCollectionWithItems } from '@repo/api';
import {
  createCollection,
  deleteCollection,
  renameCollection,
  setCollectionsForProperty,
} from '../../services/savedCollectionsStore';
import { TactilePressable } from '../ui/TactilePressable';
import { RADII, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';

const COLLECTION_SWATCHES = ['#0D6E7A', '#CA452E', '#946526', '#1F6B52'] as const;
const COLLECTION_PRESETS = [
  'Weekend Tours',
  "Parents' Shortlist",
  'Sea-Facing Picks',
  'High Yield Rentals',
] as const;

export interface CollectionsStripProps {
  userId?: string | null;
  collections: SavedCollectionWithItems[];
  selectedCollectionId: string | null;
  totalSavedCount: number;
  recentCount?: number;
  isRecentSelected?: boolean;
  onSelectCollection: (collectionId: string | null) => void;
  onSelectRecent?: () => void;
  onPressCreate: () => void;
}

export const CollectionsStrip = React.memo<CollectionsStripProps>(
  function CollectionsStrip({
    userId,
    collections,
    selectedCollectionId,
    totalSavedCount,
    recentCount,
    isRecentSelected = false,
    onSelectCollection,
    onSelectRecent,
    onPressCreate,
  }) {
    const { colors } = useAppTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const handleLongPressCollection = (col: SavedCollectionWithItems) => {
      triggerSelectionHaptic();
      Alert.alert(col.name, `${col.property_ids.length} saved residences`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Collection',
          style: 'destructive',
          onPress: () => {
            if (!isRecentSelected && selectedCollectionId === col.id) {
              onSelectCollection(null);
            }
            void deleteCollection(userId, col.id);
          },
        },
      ]);
    };

    const isAllActive = !isRecentSelected && selectedCollectionId === null;

    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.strip}
        contentContainerStyle={styles.stripContent}
      >
        <TactilePressable
          scaleTo={0.96}
          onPress={onPressCreate}
          style={styles.createPill}
          accessibilityLabel="Create new saved collection"
        >
          <Ionicons
            name="add"
            size={15}
            color={colors.brandPrimary}
            style={{ marginRight: 4 }}
          />
          <Text style={styles.createPillText}>Collection</Text>
        </TactilePressable>

        <TactilePressable
          scaleTo={0.96}
          onPress={() => onSelectCollection(null)}
          style={[
            styles.colPill,
            isAllActive && styles.colPillActive,
          ]}
        >
          <Text
            style={[
              styles.colPillText,
              isAllActive && styles.colPillTextActive,
            ]}
          >
            All ({totalSavedCount})
          </Text>
        </TactilePressable>

        {typeof recentCount === 'number' && onSelectRecent ? (
          <TactilePressable
            scaleTo={0.96}
            onPress={onSelectRecent}
            style={[
              styles.colPill,
              styles.recentColPill,
              isRecentSelected && styles.colPillActive,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Recently viewed, ${recentCount}`}
          >
            <Ionicons
              name="time-outline"
              size={13}
              color={isRecentSelected ? colors.brandForeground : colors.inkMuted}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.colPillText,
                isRecentSelected && styles.colPillTextActive,
              ]}
              numberOfLines={1}
            >
              Recently Viewed ({recentCount})
            </Text>
          </TactilePressable>
        ) : null}

        {collections.map((col) => {
          const active = !isRecentSelected && selectedCollectionId === col.id;
          return (
            <TouchableOpacity
              key={col.id}
              activeOpacity={0.82}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectCollection(col.id);
              }}
              onLongPress={() => handleLongPressCollection(col)}
              style={[styles.colPill, active && styles.colPillActive]}
            >
              {col.accent_color ? (
                <View
                  style={[
                    styles.swatchDot,
                    {
                      backgroundColor: active ? colors.brandForeground : col.accent_color,
                    },
                  ]}
                />
              ) : null}
              <Text
                style={[styles.colPillText, active && styles.colPillTextActive]}
                numberOfLines={1}
              >
                {col.name} ({col.property_ids.length})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    );
  }
);

export interface CreateCollectionModalProps {
  visible: boolean;
  userId?: string | null;
  editingCollection?: SavedCollectionWithItems | null;
  onCreated?: (col: SavedCollectionWithItems) => void;
  onClose: () => void;
}

export const CreateCollectionModal: React.FC<CreateCollectionModalProps> = ({
  visible,
  userId,
  editingCollection,
  onCreated,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [name, setName] = useState('');
  const [swatch, setSwatch] = useState<string>(COLLECTION_SWATCHES[0]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(editingCollection?.name || '');
      setSwatch(editingCollection?.accent_color || COLLECTION_SWATCHES[0]);
      setSubmitting(false);
    }
  }, [visible, editingCollection]);

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      if (editingCollection) {
        await renameCollection(userId, editingCollection.id, trimmed);
      } else {
        const created = await createCollection(userId, trimmed, swatch);
        if (created) onCreated?.(created);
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
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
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
                onSubmitEditing={handleSubmit}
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

                  <Text style={styles.fieldLabel}>Tag Accent</Text>
                  <View style={styles.swatchRow}>
                    {COLLECTION_SWATCHES.map((hex) => {
                      const active = swatch === hex;
                      return (
                        <TouchableOpacity
                          key={hex}
                          onPress={() => {
                            triggerSelectionHaptic();
                            setSwatch(hex);
                          }}
                          style={[
                            styles.swatchCircle,
                            { backgroundColor: hex },
                            active && { borderColor: colors.inkPrimary, borderWidth: 3 },
                          ]}
                        />
                      );
                    })}
                  </View>
                </>
              ) : null}

              <TouchableOpacity
                style={[styles.primaryBtn, (!name.trim() || submitting) && { opacity: 0.55 }]}
                disabled={!name.trim() || submitting}
                onPress={handleSubmit}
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
  userId?: string | null;
  propertyId: string | null;
  propertyTitle?: string;
  collections: SavedCollectionWithItems[];
  onPressCreateNew: () => void;
  onClose: () => void;
}

export const AssignCollectionModal: React.FC<AssignCollectionModalProps> = ({
  visible,
  userId,
  propertyId,
  propertyTitle,
  collections,
  onPressCreateNew,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (visible && propertyId) {
      const active = collections
        .filter((c) => c.property_ids.includes(String(propertyId)))
        .map((c) => c.id);
      setSelectedIds(active);
    }
  }, [visible, propertyId, collections]);

  const toggleId = (colId: string) => {
    triggerSelectionHaptic();
    setSelectedIds((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const handleDone = async () => {
    if (!propertyId) {
      onClose();
      return;
    }
    await setCollectionsForProperty(userId, propertyId, selectedIds);
    triggerSuccessHaptic();
    onClose();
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
          <View style={styles.modalTopBar}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.modalTitle}>Save to Collection</Text>
              {propertyTitle ? (
                <Text style={styles.modalSub} numberOfLines={1}>
                  {propertyTitle}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.inkPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {collections.length === 0 ? (
              <View style={styles.emptyAssignBox}>
                <Ionicons name="folder-open-outline" size={28} color={colors.brandPrimary} />
                <Text style={styles.emptyAssignTitle}>No collections yet</Text>
                <Text style={styles.emptyAssignSub}>
                  Group homes by neighborhood, tour weekend, or investment horizon.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10, marginBottom: 16 }}>
                {collections.map((col) => {
                  const checked = selectedIds.includes(col.id);
                  return (
                    <TouchableOpacity
                      key={col.id}
                      style={[styles.assignRow, checked && styles.assignRowActive]}
                      onPress={() => toggleId(col.id)}
                      activeOpacity={0.82}
                    >
                      <View
                        style={[
                          styles.assignDot,
                          { backgroundColor: col.accent_color || colors.brandPrimary },
                        ]}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.assignName}>{col.name}</Text>
                        <Text style={styles.assignCount}>
                          {col.property_ids.length} homes
                        </Text>
                      </View>
                      <Ionicons
                        name={checked ? 'checkbox' : 'square-outline'}
                        size={22}
                        color={checked ? colors.brandPrimary : colors.inkSubtle}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => {
                onClose();
                onPressCreateNew();
              }}
            >
              <Ionicons
                name="add-circle-outline"
                size={18}
                color={colors.brandPrimary}
                style={{ marginRight: 6 }}
              />
              <Text style={styles.secondaryBtnText}>Create New Collection</Text>
            </TouchableOpacity>

            {collections.length > 0 ? (
              <TouchableOpacity style={styles.primaryBtn} onPress={handleDone}>
                <Text style={styles.primaryBtnText}>Done</Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    strip: {
      marginBottom: 12,
    },
    stripContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 2,
    },
    createPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADII.pill,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    createPillText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    colPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADII.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      maxWidth: 180,
    },
    recentColPill: {
      maxWidth: 220,
    },
    colPillActive: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandPrimary,
    },
    colPillText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    colPillTextActive: {
      color: colors.brandForeground,
      fontWeight: '700',
    },
    swatchDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      marginRight: 6,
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
    modalSub: {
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
    swatchRow: {
      flexDirection: 'row',
      gap: 14,
      marginBottom: 26,
    },
    swatchCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 2,
      borderColor: 'transparent',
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
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      borderRadius: RADII.button,
      paddingVertical: 13,
      marginBottom: 12,
    },
    secondaryBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    emptyAssignBox: {
      alignItems: 'center',
      padding: 24,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      marginBottom: 16,
    },
    emptyAssignTitle: {
      fontSize: 15.5,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginTop: 8,
      marginBottom: 4,
    },
    emptyAssignSub: {
      fontSize: 12.5,
      color: colors.inkSecondary,
      textAlign: 'center',
    },
    assignRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 14,
      padding: 14,
    },
    assignRowActive: {
      backgroundColor: colors.brandSoft,
      borderColor: colors.brandPrimary,
    },
    assignDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    assignName: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    assignCount: {
      fontSize: 12,
      color: colors.inkMuted,
    },
  });
