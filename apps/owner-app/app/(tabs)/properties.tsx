import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Image,
  Switch,
  Alert,
} from 'react-native';
import {
  useAuth,
  getOwnerProperties,
  submitPropertyForApproval,
  togglePropertyPublish,
  softDeleteProperty,
  restoreProperty,
  deletePropertyPermanently,
} from '@repo/api';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OWNER_COLORS } from '../../theme/tokens';

export default function PropertiesScreen() {
  const { session } = useAuth();
  const router = useRouter();

  // Tab State: 'active' | 'trash'
  const [activeTab, setActiveTab] = useState<'active' | 'trash'>('active');

  // Properties Lists
  const [activeProperties, setActiveProperties] = useState<any[]>([]);
  const [trashProperties, setTrashProperties] = useState<any[]>([]);

  // Loading & In-Flight Status
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const activeCount = activeProperties.length;
  const trashCount = trashProperties.length;

  const loadProperties = useCallback(async () => {
    if (session?.user?.id) {
      try {
        const [activeData, trashData] = await Promise.all([
          getOwnerProperties(session.user.id, { showDeleted: false }),
          getOwnerProperties(session.user.id, { showDeleted: true }),
        ]);
        setActiveProperties(activeData || []);
        setTrashProperties(trashData || []);
      } catch (e) {
        console.error('Error fetching owner properties:', e);
      }
    }
    setLoading(false);
    setRefreshing(false);
  }, [session?.user?.id]);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  const onRefresh = () => {
    setRefreshing(true);
    loadProperties();
  };

  // Submit Draft to Pending Approval
  const handlePublishDraft = async (propertyId: string) => {
    const target = activeProperties.find((p) => p.id === propertyId);
    const hasFloorPlan =
      Boolean(target?.floor_plan_url) ||
      (Array.isArray(target?.property_media) &&
        target.property_media.some(
          (m: any) => String(m?.media_kind || '').toUpperCase() === 'FLOOR_PLAN'
        ));

    if (!hasFloorPlan) {
      Alert.alert(
        'Floor Plan Required',
        'Please attach an Architectural Floor Plan before submitting this draft for Admin review.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Attach Floor Plan',
            onPress: () => router.push(`/edit-property/${propertyId}` as any),
          },
        ]
      );
      return;
    }

    try {
      setUpdatingId(propertyId);
      const { success, error } = await submitPropertyForApproval(propertyId);
      if (success) {
        Alert.alert(
          'Submitted for Review',
          'Your property has been submitted to the Admin team for review.'
        );
        loadProperties();
      } else {
        throw error || new Error('Failed to submit for approval');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not submit property.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Toggle Live / Disabled for approved properties
  const handleTogglePublish = async (propertyId: string, currentStatus: string) => {
    const willPublish = currentStatus !== 'PUBLISHED';
    try {
      setUpdatingId(propertyId);
      const { success, error } = await togglePropertyPublish(propertyId, willPublish);
      if (success) {
        setActiveProperties((prev) =>
          prev.map((p) =>
            p.id === propertyId ? { ...p, status: willPublish ? 'PUBLISHED' : 'UNPUBLISHED' } : p
          )
        );
      } else {
        throw error || new Error('Failed to toggle property visibility');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Soft Delete handler (Move to Trash for 30 Days)
  const handleSoftDelete = async (propertyId: string) => {
    try {
      setUpdatingId(propertyId);
      const { success, error } = await softDeleteProperty(propertyId);
      if (success) {
        Alert.alert(
          'Moved to Trash',
          'This listing has been moved to Trash. It will be retained for 30 days before permanent deletion.'
        );
        loadProperties();
      } else {
        throw error || new Error('Failed to move property to Trash');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not move property to Trash.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Secondary confirmation for permanent deletion
  const confirmPermanentDelete = (propertyId: string) => {
    Alert.alert(
      'Permanently Delete Now?',
      'This cannot be undone. All property records and uploaded photos will be permanently deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Permanently Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setUpdatingId(propertyId);
              const { success, error } = await deletePropertyPermanently(propertyId);
              if (success) {
                Alert.alert('Deleted', 'Property has been permanently deleted.');
                loadProperties();
              } else {
                throw error || new Error('Failed to permanently delete property');
              }
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Could not delete property.');
            } finally {
              setUpdatingId(null);
            }
          },
        },
      ]
    );
  };

  // Delete Action Press for Active Listings
  const handleDeleteActivePress = (item: any) => {
    Alert.alert(
      'Delete Listing',
      `Choose deletion option for "${item.title || 'this listing'}":`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Move to Trash (30 Days)',
          onPress: () => handleSoftDelete(item.id),
        },
        {
          text: 'Permanently Delete Now',
          style: 'destructive',
          onPress: () => confirmPermanentDelete(item.id),
        },
      ]
    );
  };

  // Restore property from Trash
  const handleRestoreProperty = async (propertyId: string) => {
    try {
      setUpdatingId(propertyId);
      const { success, error } = await restoreProperty(propertyId);
      if (success) {
        Alert.alert('Listing Restored!', 'It is now in Under Admin Review.');
        loadProperties();
      } else {
        throw error || new Error('Failed to restore listing');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not restore listing.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Calculate days remaining before permanent purge
  const calculateDaysRemaining = (deletedAt?: string | null) => {
    if (!deletedAt) return 30;
    const elapsedMs = Date.now() - new Date(deletedAt).getTime();
    const elapsedDays = Math.floor(elapsedMs / (1000 * 60 * 60 * 24));
    return Math.max(0, 30 - elapsedDays);
  };

  const renderStatusBadge = (item: any) => {
    // If viewing trash or item is soft-deleted
    if (activeTab === 'trash' || item.deleted_at) {
      return (
        <View style={[styles.statusBadge, { backgroundColor: OWNER_COLORS.dangerSoft }]}>
          <Ionicons name="trash" size={12} color={OWNER_COLORS.danger} />
          <Text style={[styles.statusBadgeText, { color: OWNER_COLORS.danger }]}>
            In Trash
          </Text>
        </View>
      );
    }

    const { status, is_approved } = item;

    if (status === 'PUBLISHED') {
      return (
        <View style={[styles.statusBadge, { backgroundColor: OWNER_COLORS.successSoft }]}>
          <Ionicons name="checkmark-circle" size={12} color={OWNER_COLORS.success} />
          <Text style={[styles.statusBadgeText, { color: OWNER_COLORS.success }]}>
            Approved · Live
          </Text>
        </View>
      );
    }

    if (status === 'UNPUBLISHED' && is_approved) {
      return (
        <View style={[styles.statusBadge, { backgroundColor: OWNER_COLORS.surfaceSubtle }]}>
          <Ionicons name="pause-circle" size={12} color={OWNER_COLORS.inkMuted} />
          <Text style={[styles.statusBadgeText, { color: OWNER_COLORS.inkMuted }]}>
            Approved · Disabled
          </Text>
        </View>
      );
    }

    if (status === 'PENDING_APPROVAL') {
      return (
        <View style={[styles.statusBadge, { backgroundColor: OWNER_COLORS.luxurySoft }]}>
          <Ionicons name="time" size={12} color={OWNER_COLORS.luxuryAccent} />
          <Text style={[styles.statusBadgeText, { color: OWNER_COLORS.luxuryAccent }]}>
            Under Admin Review
          </Text>
        </View>
      );
    }

    if (status === 'REJECTED') {
      return (
        <View style={[styles.statusBadge, { backgroundColor: OWNER_COLORS.dangerSoft }]}>
          <Ionicons name="close-circle" size={12} color={OWNER_COLORS.danger} />
          <Text style={[styles.statusBadgeText, { color: OWNER_COLORS.danger }]}>
            Rejected
          </Text>
        </View>
      );
    }

    // Default: DRAFT
    return (
      <View style={[styles.statusBadge, { backgroundColor: OWNER_COLORS.surfaceSubtle }]}>
        <Ionicons name="document-text" size={12} color={OWNER_COLORS.inkSecondary} />
        <Text style={[styles.statusBadgeText, { color: OWNER_COLORS.inkSecondary }]}>
          Draft
        </Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={OWNER_COLORS.brandPrimary} />
      </View>
    );
  }

  const displayedProperties = activeTab === 'active' ? activeProperties : trashProperties;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>My Properties</Text>
          <Text style={styles.subtitle}>
            {activeTab === 'active'
              ? `${activeCount} active listing${activeCount === 1 ? '' : 's'}`
              : `${trashCount} in trash (30-day retention)`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/(tabs)/create-property')}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Segmented Filter Chips */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={[styles.filterChip, activeTab === 'active' && styles.filterChipActive]}
          onPress={() => setActiveTab('active')}
          activeOpacity={0.7}
        >
          <Ionicons
            name="layers-outline"
            size={15}
            color={activeTab === 'active' ? OWNER_COLORS.brandPrimary : OWNER_COLORS.inkMuted}
          />
          <Text
            style={[styles.filterChipText, activeTab === 'active' && styles.filterChipTextActive]}
          >
            Active Listings ({activeCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, activeTab === 'trash' && styles.filterChipTrashActive]}
          onPress={() => setActiveTab('trash')}
          activeOpacity={0.7}
        >
          <Ionicons
            name="trash-outline"
            size={15}
            color={activeTab === 'trash' ? OWNER_COLORS.danger : OWNER_COLORS.inkMuted}
          />
          <Text
            style={[
              styles.filterChipText,
              activeTab === 'trash' && styles.filterChipTrashTextActive,
            ]}
          >
            Trash ({trashCount})
          </Text>
          {trashCount > 0 && (
            <View
              style={[
                styles.filterBadge,
                activeTab === 'trash' && styles.filterBadgeTrashActive,
              ]}
            >
              <Text
                style={[
                  styles.filterBadgeText,
                  activeTab === 'trash' && styles.filterBadgeTrashTextActive,
                ]}
              >
                {trashCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Property List */}
      <FlatList
        data={displayedProperties}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[OWNER_COLORS.brandPrimary]} />
        }
        ListEmptyComponent={
          activeTab === 'active' ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="home-outline" size={40} color={OWNER_COLORS.brandPrimary} />
              </View>
              <Text style={styles.emptyTitle}>No Active Properties</Text>
              <Text style={styles.emptyText}>
                Tap the button below to publish your first property listing!
              </Text>
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={() => router.push('/(tabs)/create-property')}
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle-outline" size={18} color="#fff" />
                <Text style={styles.emptyButtonText}>Create Listing</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIconCircle, { backgroundColor: OWNER_COLORS.dangerSoft }]}>
                <Ionicons name="trash-outline" size={40} color={OWNER_COLORS.danger} />
              </View>
              <Text style={styles.emptyTitle}>Trash is Empty</Text>
              <Text style={styles.emptyText}>
                Deleted properties will be retained here for 30 days before being permanently removed.
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const mediaList: any[] = item.property_media || [];
          const firstPhoto =
            mediaList.find((m) => m.is_featured && m.type !== 'VIDEO' && m.media_kind !== 'VIDEO')?.url ||
            mediaList.find((m) => m.type !== 'VIDEO' && m.media_kind !== 'VIDEO' && m.media_kind !== 'FLOOR_PLAN')?.url ||
            mediaList[0]?.url;
          const hasVideo = mediaList.some((m) => m.type === 'VIDEO' || m.media_kind === 'VIDEO');
          const has360 = mediaList.some((m) => m.media_kind === 'PANORAMA_360');
          const hasRera = Boolean(item.rera_id);
          const isApproved =
            item.is_approved || item.status === 'PUBLISHED' || item.status === 'UNPUBLISHED';
          const isLive = item.status === 'PUBLISHED';
          const isBusy = updatingId === item.id;
          const isTrash = activeTab === 'trash' || !!item.deleted_at;
          const isComplex = Boolean(
            item.is_complex || (item.total_units && item.total_units > 1) || item.complex_name
          );

          return (
            <View style={[styles.card, isTrash && styles.trashCard]}>
              {firstPhoto ? (
                <Image source={{ uri: firstPhoto }} style={styles.cardImage} resizeMode="cover" />
              ) : (
                <View style={styles.placeholderImage}>
                  <Ionicons name="image-outline" size={36} color={OWNER_COLORS.inkSubtle} />
                  <Text style={styles.placeholderText}>No photo available</Text>
                </View>
              )}

              <View style={styles.cardBody}>
                <View style={styles.badgeRow}>
                  {renderStatusBadge(item)}
                  <Text style={styles.typeTag}>
                    {item.prop_type} • {item.list_type}
                  </Text>
                </View>

                {(hasVideo || has360 || hasRera) && (
                  <View style={styles.richMediaRow}>
                    {hasVideo && (
                      <View style={styles.richMediaPill}>
                        <Ionicons name="videocam" size={11} color={OWNER_COLORS.brandPrimary} />
                        <Text style={styles.richMediaPillText}>Video</Text>
                      </View>
                    )}
                    {has360 && (
                      <View style={styles.richMediaPill}>
                        <Ionicons name="compass" size={11} color={OWNER_COLORS.brandPrimary} />
                        <Text style={styles.richMediaPillText}>360°</Text>
                      </View>
                    )}
                    {hasRera && (
                      <View style={styles.reraPill}>
                        <Ionicons name="shield-checkmark" size={11} color={OWNER_COLORS.luxuryAccent} />
                        <Text style={styles.reraPillText}>RERA</Text>
                      </View>
                    )}
                  </View>
                )}

                {/* Stylish Multi-Unit Tower Badge */}
                {isComplex && (
                  <View style={styles.complexBadge}>
                    <Ionicons name="business" size={12} color={OWNER_COLORS.luxuryAccent} />
                    <Text style={styles.complexBadgeText}>
                      🏢 Multi-Unit Tower ({item.total_units || 'Multi'} units)
                    </Text>
                  </View>
                )}

                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>

                <Text style={styles.cardPrice}>
                  ₹{item.price?.toLocaleString('en-IN')}
                </Text>

                {item.address ? (
                  <Text style={styles.cardAddress} numberOfLines={1}>
                    {item.address}
                  </Text>
                ) : null}

                {/* Expiration Warning text for Trash Cards */}
                {isTrash && (
                  <View style={styles.expirationNotice}>
                    <Ionicons name="time-outline" size={15} color={OWNER_COLORS.danger} />
                    <Text style={styles.expirationNoticeText}>
                      {calculateDaysRemaining(item.deleted_at)} days left before permanent deletion
                    </Text>
                  </View>
                )}

                {/* Action Footer */}
                <View style={styles.actionFooter}>
                  {isTrash ? (
                    /* Trash Card Actions: Restore & Permanently Delete */
                    <View style={styles.trashActionsRow}>
                      <TouchableOpacity
                        style={styles.restoreButton}
                        onPress={() => handleRestoreProperty(item.id)}
                        activeOpacity={0.7}
                        disabled={isBusy}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color={OWNER_COLORS.brandPrimary} />
                        ) : (
                          <>
                            <Ionicons name="refresh-outline" size={16} color={OWNER_COLORS.brandPrimary} />
                            <Text style={styles.restoreButtonText}>Restore</Text>
                          </>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.permanentDeleteButton}
                        onPress={() => confirmPermanentDelete(item.id)}
                        activeOpacity={0.7}
                        disabled={isBusy}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color={OWNER_COLORS.danger} />
                        ) : (
                          <>
                            <Ionicons name="trash-bin-outline" size={16} color={OWNER_COLORS.danger} />
                            <Text style={styles.permanentDeleteButtonText}>Permanently Delete</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  ) : (
                    /* Active Card Actions */
                    <View style={styles.activeCardFooter}>
                      {/* Draft State: Submit for Approval Button */}
                      {item.status === 'DRAFT' && (
                        <TouchableOpacity
                          style={styles.publishActionBtn}
                          onPress={() => handlePublishDraft(item.id)}
                          activeOpacity={0.7}
                          disabled={isBusy}
                        >
                          {isBusy ? (
                            <ActivityIndicator size="small" color="#fff" />
                          ) : (
                            <>
                              <Ionicons name="paper-plane-outline" size={15} color="#fff" />
                              <Text style={styles.publishActionBtnText}>Submit for Approval</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}

                      {/* Pending Approval notice */}
                      {item.status === 'PENDING_APPROVAL' && (
                        <View style={styles.reviewNotice}>
                          <Ionicons name="information-circle-outline" size={16} color={OWNER_COLORS.luxuryAccent} />
                          <Text style={styles.reviewNoticeText}>
                            Waiting for Admin verification before buyers can view
                          </Text>
                        </View>
                      )}

                      {/* Approved: Publish / Disable Toggle */}
                      {isApproved &&
                        item.status !== 'PENDING_APPROVAL' &&
                        item.status !== 'DRAFT' &&
                        item.status !== 'REJECTED' && (
                          <View style={styles.toggleRow}>
                            <View style={styles.toggleTextGroup}>
                              <Text style={styles.toggleTitle}>
                                {isLive ? 'Listing is Live' : 'Listing is Disabled'}
                              </Text>
                              <Text style={styles.toggleDesc}>
                                {isLive
                                  ? 'Visible to all buyers'
                                  : 'Hidden from searches (no re-approval needed)'}
                              </Text>
                            </View>
                            <Switch
                              value={isLive}
                              onValueChange={() => handleTogglePublish(item.id, item.status)}
                              trackColor={{ false: OWNER_COLORS.borderHairline, true: OWNER_COLORS.brandBorder }}
                              thumbColor={isLive ? OWNER_COLORS.brandPrimary : OWNER_COLORS.inkSubtle}
                              disabled={isBusy}
                            />
                          </View>
                        )}

                      {/* Primary CTA for Complexes: Manage Units ➔ */}
                      {isComplex && (
                        <TouchableOpacity
                          style={styles.manageUnitsCTA}
                          onPress={() => router.push(('/complex/' + item.id) as any)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="grid" size={16} color={OWNER_COLORS.executiveAccent} />
                          <Text style={styles.manageUnitsCTAText}>Manage Units ➔</Text>
                        </TouchableOpacity>
                      )}

                      {/* Dedicated Edit & Delete Buttons */}
                      <View style={styles.cardActionsRow}>
                        <TouchableOpacity
                          style={styles.cardEditBtn}
                          onPress={() => router.push(('/edit-property/' + item.id) as any)}
                          activeOpacity={0.7}
                          disabled={isBusy}
                        >
                          <Ionicons name="create-outline" size={16} color={OWNER_COLORS.inkPrimary} />
                          <Text style={styles.cardEditBtnText}>Edit</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.cardDeleteBtn}
                          onPress={() => handleDeleteActivePress(item)}
                          activeOpacity={0.7}
                          disabled={isBusy}
                        >
                          <Ionicons name="trash-outline" size={16} color={OWNER_COLORS.danger} />
                          <Text style={styles.cardDeleteBtnText}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: OWNER_COLORS.canvas },
  container: { flex: 1, backgroundColor: OWNER_COLORS.canvas },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: { fontSize: 24, fontWeight: '800', color: OWNER_COLORS.inkPrimary },
  subtitle: { fontSize: 13, color: OWNER_COLORS.inkMuted, marginTop: 2 },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.brandPrimary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  addButtonText: { color: OWNER_COLORS.brandForeground, fontWeight: '700', fontSize: 14 },

  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    backgroundColor: OWNER_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: OWNER_COLORS.borderHairline,
  },
  filterChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    gap: 6,
  },
  filterChipActive: {
    backgroundColor: OWNER_COLORS.brandSoft,
    borderColor: OWNER_COLORS.brandPrimary,
  },
  filterChipTrashActive: {
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderColor: OWNER_COLORS.danger,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: OWNER_COLORS.inkMuted,
  },
  filterChipTextActive: {
    color: OWNER_COLORS.brandPrimary,
    fontWeight: '700',
  },
  filterChipTrashTextActive: {
    color: OWNER_COLORS.danger,
    fontWeight: '700',
  },
  filterBadge: {
    backgroundColor: OWNER_COLORS.borderHairline,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeTrashActive: {
    backgroundColor: OWNER_COLORS.dangerBorder,
  },
  filterBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.inkMuted,
  },
  filterBadgeTrashTextActive: {
    color: OWNER_COLORS.danger,
  },

  list: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: OWNER_COLORS.surface,
    borderRadius: 18,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    shadowColor: OWNER_COLORS.inkPrimary,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  trashCard: {
    borderColor: OWNER_COLORS.dangerBorder,
    backgroundColor: '#FFFFFF',
  },
  cardImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
  },
  placeholderImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  placeholderText: {
    fontSize: 12,
    color: OWNER_COLORS.inkSubtle,
    fontWeight: '500',
  },
  cardBody: { padding: 16 },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: { fontSize: 12, fontWeight: '700' },
  typeTag: { fontSize: 12, color: OWNER_COLORS.inkMuted, fontWeight: '600' },
  richMediaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  richMediaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  richMediaPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  reraPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  reraPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.luxuryAccent,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: OWNER_COLORS.inkPrimary, marginBottom: 4 },
  cardPrice: { fontSize: 18, fontWeight: '800', color: OWNER_COLORS.brandPrimary, marginBottom: 4 },
  cardAddress: { fontSize: 13, color: OWNER_COLORS.inkMuted, marginBottom: 12 },

  expirationNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.dangerBorder,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    marginBottom: 12,
  },
  expirationNoticeText: {
    fontSize: 12,
    color: OWNER_COLORS.danger,
    fontWeight: '600',
    flex: 1,
  },

  actionFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: OWNER_COLORS.surfaceSubtle,
  },
  activeCardFooter: {
    gap: 10,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cardEditBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    paddingVertical: 9,
    borderRadius: 8,
    gap: 5,
  },
  cardEditBtnText: {
    color: OWNER_COLORS.inkPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  cardDeleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.dangerBorder,
    paddingVertical: 9,
    borderRadius: 8,
    gap: 5,
  },
  cardDeleteBtnText: {
    color: OWNER_COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  publishActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.brandPrimary,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  publishActionBtnText: {
    color: OWNER_COLORS.brandForeground,
    fontSize: 13,
    fontWeight: '700',
  },
  reviewNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: OWNER_COLORS.luxurySoft,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
  },
  reviewNoticeText: {
    fontSize: 12,
    color: OWNER_COLORS.luxuryAccent,
    fontWeight: '500',
    flex: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleTextGroup: {
    flex: 1,
    marginRight: 12,
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  toggleDesc: {
    fontSize: 11,
    color: OWNER_COLORS.inkMuted,
    marginTop: 1,
  },

  trashActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  restoreButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  restoreButtonText: {
    color: OWNER_COLORS.brandPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  permanentDeleteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.dangerBorder,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  permanentDeleteButtonText: {
    color: OWNER_COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
  },

  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: OWNER_COLORS.brandSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: OWNER_COLORS.inkPrimary, marginTop: 4 },
  emptyText: {
    fontSize: 14,
    color: OWNER_COLORS.inkMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.brandPrimary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 18,
    gap: 6,
  },
  emptyButtonText: { color: OWNER_COLORS.brandForeground, fontWeight: '700', fontSize: 14 },
  complexBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    borderRadius: 8,
    paddingVertical: 3,
    paddingHorizontal: 8,
    gap: 5,
    marginTop: 2,
    marginBottom: 6,
  },
  complexBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.luxuryAccent,
  },
  manageUnitsCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.executiveBg,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    borderRadius: 10,
    paddingVertical: 11,
    gap: 7,
  },
  manageUnitsCTAText: {
    color: OWNER_COLORS.executiveText,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});
