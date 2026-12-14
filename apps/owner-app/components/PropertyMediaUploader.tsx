import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  StyleSheet,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  validatePropertyVideo,
  PROPERTY_VIDEO_LIMITS,
  isValidVirtualTourUrl,
} from '@repo/api';
import { OWNER_COLORS, RADII } from '../theme/tokens';

export interface WalkthroughVideoItem {
  key: string;
  isExisting: boolean;
  existingId?: string;
  uri: string;
  mimeType: string;
  sizeBytes?: number | null;
  durationSec?: number | null;
  caption: string;
}

export interface Panorama360Item {
  key: string;
  isExisting: boolean;
  existingId?: string;
  uri: string;
  base64?: string | null;
  caption: string;
}

export type FloorPlanItem = {
  isExisting: boolean;
  existingId?: string;
  uri: string;
  base64?: string | null;
} | null;

interface PropertyMediaUploaderProps {
  videos: WalkthroughVideoItem[];
  onAddVideo: (item: WalkthroughVideoItem) => void;
  onRemoveVideo: (key: string) => void;
  onUpdateVideoCaption: (key: string, caption: string) => void;

  panoramas: Panorama360Item[];
  onAddPanorama: (item: Panorama360Item) => void;
  onRemovePanorama: (key: string) => void;
  onUpdatePanoramaCaption: (key: string, caption: string) => void;

  floorPlan: FloorPlanItem;
  onSetFloorPlan: (item: NonNullable<FloorPlanItem>) => void;
  onRemoveFloorPlan: () => void;
  floorPlanRequired?: boolean;
  floorPlanMissingError?: boolean;

  virtualTourUrl: string;
  onChangeVirtualTourUrl: (url: string) => void;

  disabled?: boolean;
}

const formatDuration = (sec?: number | null): string => {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) {
    return '0:00';
  }
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
};

const formatMb = (bytes?: number | null): string | null => {
  if (typeof bytes !== 'number' || bytes <= 0) return null;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const PropertyMediaUploader: React.FC<PropertyMediaUploaderProps> = ({
  videos,
  onAddVideo,
  onRemoveVideo,
  onUpdateVideoCaption,
  panoramas,
  onAddPanorama,
  onRemovePanorama,
  onUpdatePanoramaCaption,
  floorPlan,
  onSetFloorPlan,
  onRemoveFloorPlan,
  floorPlanRequired = false,
  floorPlanMissingError = false,
  virtualTourUrl,
  onChangeVirtualTourUrl,
  disabled = false,
}) => {
  const maxVideoMb = Math.round(PROPERTY_VIDEO_LIMITS.MAX_BYTES / (1024 * 1024));

  const handlePickVideo = async () => {
    if (disabled) return;
    if (videos.length >= 3) {
      Alert.alert('Limit Reached', 'You can attach up to 3 walkthrough video clips.');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        videoMaxDuration: PROPERTY_VIDEO_LIMITS.MAX_DURATION_SEC,
        quality: 0.8,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      const rawDur = asset.duration;
      const durationSec =
        typeof rawDur === 'number'
          ? Math.round(rawDur > 300 ? rawDur / 1000 : rawDur)
          : null;
      const mimeType = asset.mimeType || 'video/mp4';
      const sizeBytes = asset.fileSize ?? null;

      const validation = validatePropertyVideo(mimeType, sizeBytes, durationSec);
      if (!validation.valid) {
        Alert.alert(
          'Video Not Supported',
          validation.error || 'Please pick an MP4/MOV/WebM clip under 90s and 50 MB.'
        );
        return;
      }

      onAddVideo({
        key: `vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        isExisting: false,
        uri: asset.uri,
        mimeType,
        sizeBytes,
        durationSec,
        caption: `Walkthrough Clip ${videos.length + 1}`,
      });
    } catch (err) {
      console.error('Video picker error:', err);
      Alert.alert('Error', 'Unable to open video library.');
    }
  };

  const handlePickPanorama = async () => {
    if (disabled) return;
    if (panoramas.length >= 4) {
      Alert.alert('Limit Reached', 'You can add up to 4 panoramic 360° scenes.');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        base64: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      onAddPanorama({
        key: `pano_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        isExisting: false,
        uri: asset.uri,
        base64: asset.base64 ?? null,
        caption: `Living Room 360°`,
      });
    } catch (err) {
      console.error('Panorama picker error:', err);
      Alert.alert('Error', 'Unable to select 360° panorama image.');
    }
  };

  const handlePickFloorPlan = async () => {
    if (disabled) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        base64: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      onSetFloorPlan({
        isExisting: false,
        uri: asset.uri,
        base64: asset.base64 ?? null,
      });
    } catch (err) {
      console.error('Floor plan picker error:', err);
      Alert.alert('Error', 'Unable to select architectural floor plan.');
    }
  };

  const trimmedTourUrl = virtualTourUrl.trim();
  const isTourUrlValid = trimmedTourUrl.length > 0 && isValidVirtualTourUrl(trimmedTourUrl);

  return (
    <View style={styles.sectionCard}>
      {/* Section Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerTextWrap}>
          <View style={styles.tierBadge}>
            <Ionicons name="sparkles" size={11} color={OWNER_COLORS.luxuryAccent} />
            <Text style={styles.tierBadgeText}>4-TIER ZERO-COST STUDIO</Text>
          </View>
          <Text style={styles.sectionTitle}>Video, 360° Panorama & Floor Plan</Text>
          <Text style={styles.sectionSubtitle}>
            Boost buyer trust with phone-recorded walkthroughs, 360° views, and blueprint layouts.
          </Text>
        </View>
      </View>

      {/* Tier 2: Walkthrough Video Clips */}
      <View style={styles.subSection}>
        <View style={styles.subHeaderRow}>
          <View style={styles.subTitleRow}>
            <Ionicons name="videocam" size={16} color={OWNER_COLORS.brandPrimary} />
            <Text style={styles.subTitle}>Walkthrough Video Clips</Text>
          </View>
          <Text style={styles.countPill}>{videos.length} / 3</Text>
        </View>
        <Text style={styles.helperText}>
          MP4 / MOV / WebM · Max {PROPERTY_VIDEO_LIMITS.MAX_DURATION_SEC}s · Max {maxVideoMb} MB
        </Text>

        {videos.length < 3 && (
          <TouchableOpacity
            style={styles.pickDashedBtn}
            onPress={handlePickVideo}
            disabled={disabled}
            activeOpacity={0.8}
          >
            <Ionicons name="film-outline" size={18} color={OWNER_COLORS.brandPrimary} />
            <Text style={styles.pickDashedText}>
              {videos.length === 0 ? 'Add Walkthrough Video' : 'Add Another Video Clip'}
            </Text>
          </TouchableOpacity>
        )}

        {videos.map((vid) => {
          const sizeLabel = formatMb(vid.sizeBytes);
          return (
            <View key={vid.key} style={styles.mediaItemCard}>
              <View style={styles.mediaItemTop}>
                <View style={styles.videoIconBox}>
                  <Ionicons name="play" size={16} color={OWNER_COLORS.brandForeground} />
                </View>
                <View style={styles.mediaItemMeta}>
                  <View style={styles.metaPillRow}>
                    <View style={styles.emeraldPill}>
                      <Text style={styles.emeraldPillText}>
                        {formatDuration(vid.durationSec)}
                      </Text>
                    </View>
                    {sizeLabel ? (
                      <View style={styles.stonePill}>
                        <Text style={styles.stonePillText}>{sizeLabel}</Text>
                      </View>
                    ) : null}
                    {!vid.isExisting && (
                      <View style={styles.bronzePill}>
                        <Text style={styles.bronzePillText}>NEW</Text>
                      </View>
                    )}
                  </View>
                  <TextInput
                    style={styles.captionInput}
                    value={vid.caption}
                    onChangeText={(txt) => onUpdateVideoCaption(vid.key, txt)}
                    placeholder="e.g. Full 3 BHK Living & Balcony Walkthrough"
                    placeholderTextColor={OWNER_COLORS.inkSubtle}
                    editable={!disabled}
                  />
                </View>
                <TouchableOpacity
                  style={styles.removeCircleBtn}
                  onPress={() => onRemoveVideo(vid.key)}
                  disabled={disabled}
                >
                  <Ionicons name="close" size={14} color={OWNER_COLORS.danger} />
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.divider} />

      {/* Tier 3A: 360° Panoramas */}
      <View style={styles.subSection}>
        <View style={styles.subHeaderRow}>
          <View style={styles.subTitleRow}>
            <Ionicons name="compass" size={16} color={OWNER_COLORS.brandPrimary} />
            <Text style={styles.subTitle}>360° Panorama Scenes</Text>
          </View>
          <Text style={styles.countPill}>{panoramas.length} / 4</Text>
        </View>
        <Text style={styles.helperText}>
          Wide equirectangular or panorama shots stitched from your phone camera.
        </Text>

        {panoramas.length < 4 && (
          <TouchableOpacity
            style={styles.pickDashedBtn}
            onPress={handlePickPanorama}
            disabled={disabled}
            activeOpacity={0.8}
          >
            <Ionicons name="scan-outline" size={18} color={OWNER_COLORS.brandPrimary} />
            <Text style={styles.pickDashedText}>
              {panoramas.length === 0 ? 'Add 360° Panorama' : 'Add Another 360° Scene'}
            </Text>
          </TouchableOpacity>
        )}

        {panoramas.map((pano) => (
          <View key={pano.key} style={styles.mediaItemCard}>
            <View style={styles.mediaItemTop}>
              <Image source={{ uri: pano.uri }} style={styles.panoThumb} />
              <View style={styles.mediaItemMeta}>
                <View style={styles.metaPillRow}>
                  <View style={styles.emeraldPill}>
                    <Text style={styles.emeraldPillText}>360° VIEW</Text>
                  </View>
                  {!pano.isExisting && (
                    <View style={styles.bronzePill}>
                      <Text style={styles.bronzePillText}>NEW</Text>
                    </View>
                  )}
                </View>
                <TextInput
                  style={styles.captionInput}
                  value={pano.caption}
                  onChangeText={(txt) => onUpdatePanoramaCaption(pano.key, txt)}
                  placeholder="Scene label (e.g. Master Suite 360°)"
                  placeholderTextColor={OWNER_COLORS.inkSubtle}
                  editable={!disabled}
                />
              </View>
              <TouchableOpacity
                style={styles.removeCircleBtn}
                onPress={() => onRemovePanorama(pano.key)}
                disabled={disabled}
              >
                <Ionicons name="close" size={14} color={OWNER_COLORS.danger} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.divider} />

      {/* Tier 3B: CAD Floor Plan */}
      <View style={styles.subSection}>
        <View style={styles.subHeaderRow}>
          <View style={styles.subTitleRow}>
            <Ionicons name="grid-outline" size={16} color={OWNER_COLORS.brandPrimary} />
            <Text style={styles.subTitle}>Architectural Floor Plan</Text>
          </View>
          {floorPlan ? (
            <View style={styles.emeraldPill}>
              <Text style={styles.emeraldPillText}>Attached</Text>
            </View>
          ) : floorPlanRequired ? (
            <View style={floorPlanMissingError ? styles.dangerPill : styles.bronzePill}>
              <Text style={floorPlanMissingError ? styles.dangerPillText : styles.bronzePillText}>
                Required to Publish
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.helperText}>
          {floorPlanMissingError && !floorPlan
            ? 'Please upload a 2D CAD layout or builder floor plan before publishing (optional for drafts).'
            : 'High-res 2D CAD layout or builder brochure plan for buyer verification.'}
        </Text>

        {floorPlan ? (
          <View style={styles.floorPlanCard}>
            <Image source={{ uri: floorPlan.uri }} style={styles.floorPlanPreview} resizeMode="cover" />
            <View style={styles.floorPlanActions}>
              <TouchableOpacity
                style={styles.replacePlanBtn}
                onPress={handlePickFloorPlan}
                disabled={disabled}
              >
                <Ionicons name="refresh" size={14} color={OWNER_COLORS.brandPrimary} />
                <Text style={styles.replacePlanText}>Replace Plan</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deletePlanBtn}
                onPress={onRemoveFloorPlan}
                disabled={disabled}
              >
                <Ionicons name="trash-outline" size={14} color={OWNER_COLORS.danger} />
                <Text style={styles.deletePlanText}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={[
              styles.pickDashedBtn,
              floorPlanMissingError && styles.pickDashedBtnError,
            ]}
            onPress={handlePickFloorPlan}
            disabled={disabled}
            activeOpacity={0.8}
          >
            <Ionicons
              name="document-outline"
              size={18}
              color={floorPlanMissingError ? OWNER_COLORS.danger : OWNER_COLORS.brandPrimary}
            />
            <Text
              style={[
                styles.pickDashedText,
                floorPlanMissingError && { color: OWNER_COLORS.danger },
              ]}
            >
              Upload Floor Plan Image
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.divider} />

      {/* Tier 4: Optional External 3D / VR Embed URL */}
      <View style={styles.subSection}>
        <View style={styles.subHeaderRow}>
          <View style={styles.subTitleRow}>
            <Ionicons name="cube-outline" size={16} color={OWNER_COLORS.luxuryAccent} />
            <Text style={styles.subTitle}>Optional External 3D / VR Tour URL</Text>
          </View>
        </View>
        <TextInput
          style={[
            styles.urlInput,
            trimmedTourUrl.length > 0 && isTourUrlValid && styles.urlInputValid,
            trimmedTourUrl.length > 0 && !isTourUrlValid && styles.urlInputInvalid,
          ]}
          value={virtualTourUrl}
          onChangeText={onChangeVirtualTourUrl}
          placeholder="https://my.matterport.com/show/?m=..."
          placeholderTextColor={OWNER_COLORS.inkSubtle}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          editable={!disabled}
        />

        {isTourUrlValid ? (
          <View style={styles.validTourBadge}>
            <Ionicons name="checkmark-circle" size={14} color={OWNER_COLORS.brandPrimary} />
            <Text style={styles.validTourText}>
              Verified HTTPS 3D Embed · ₹0 Platform API Cost
            </Text>
          </View>
        ) : (
          <View style={styles.bronzeInfoBox}>
            <Ionicons name="information-circle-outline" size={14} color={OWNER_COLORS.luxuryAccent} />
            <Text style={styles.bronzeInfoText}>
              {trimmedTourUrl.length > 0
                ? 'Must be an HTTPS link from Matterport, Kuula, CloudPano, Polycam, Scaniverse, YouTube 360, or Vimeo.'
                : 'Supported: Matterport, Kuula, CloudPano, Polycam, Scaniverse, YouTube 360, Vimeo'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: OWNER_COLORS.surface,
    borderRadius: RADII.card,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    shadowColor: OWNER_COLORS.inkPrimary,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  headerRow: {
    marginBottom: 14,
  },
  headerTextWrap: {
    gap: 4,
  },
  tierBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    marginBottom: 4,
  },
  tierBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: OWNER_COLORS.luxuryAccent,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: OWNER_COLORS.inkPrimary,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
    lineHeight: 17,
  },
  subSection: {
    gap: 8,
  },
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  helperText: {
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
    lineHeight: 16,
  },
  countPill: {
    fontSize: 12,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  pickDashedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1.5,
    borderColor: OWNER_COLORS.brandBorder,
    borderStyle: 'dashed',
    borderRadius: RADII.button,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  pickDashedBtnError: {
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderColor: OWNER_COLORS.danger,
  },
  pickDashedText: {
    fontSize: 13,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  mediaItemCard: {
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderRadius: RADII.button,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    padding: 10,
  },
  mediaItemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  videoIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: OWNER_COLORS.executiveBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panoThumb: {
    width: 56,
    height: 44,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.borderHairline,
  },
  mediaItemMeta: {
    flex: 1,
    gap: 6,
  },
  metaPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  emeraldPill: {
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  emeraldPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  stonePill: {
    backgroundColor: OWNER_COLORS.surface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  stonePillText: {
    fontSize: 10,
    fontWeight: '600',
    color: OWNER_COLORS.inkSecondary,
  },
  bronzePill: {
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  bronzePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: OWNER_COLORS.luxuryAccent,
  },
  dangerPill: {
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.dangerBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  dangerPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: OWNER_COLORS.danger,
  },
  captionInput: {
    backgroundColor: OWNER_COLORS.surface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    color: OWNER_COLORS.inkPrimary,
  },
  removeCircleBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: OWNER_COLORS.borderHairline,
    marginVertical: 14,
  },
  floorPlanCard: {
    borderRadius: RADII.button,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    overflow: 'hidden',
    backgroundColor: OWNER_COLORS.surfaceSubtle,
  },
  floorPlanPreview: {
    width: '100%',
    height: 140,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
  },
  floorPlanActions: {
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: OWNER_COLORS.borderHairline,
    backgroundColor: OWNER_COLORS.surface,
  },
  replacePlanBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
  },
  replacePlanText: {
    fontSize: 12,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  deletePlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.dangerBorder,
  },
  deletePlanText: {
    fontSize: 12,
    fontWeight: '700',
    color: OWNER_COLORS.danger,
  },
  urlInput: {
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: OWNER_COLORS.inkPrimary,
  },
  urlInputValid: {
    borderColor: OWNER_COLORS.brandPrimary,
    backgroundColor: OWNER_COLORS.brandSoft,
  },
  urlInputInvalid: {
    borderColor: OWNER_COLORS.luxuryAccent,
  },
  validTourBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  validTourText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: OWNER_COLORS.brandPrimary,
  },
  bronzeInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  bronzeInfoText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '500',
    color: OWNER_COLORS.luxuryAccent,
    lineHeight: 15,
  },
});
