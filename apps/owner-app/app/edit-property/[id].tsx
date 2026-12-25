import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  getPropertyById,
  updateProperty,
  updatePropertyMediaOrder,
  deletePropertyMedia,
  uploadPropertyImage,
  deletePropertyImageFromStorage,
  deletePropertyVideoFromStorage,
  extractYouTubeShortId,
  normalizeYouTubeShortUrl,
  getYouTubeShortThumbnailUrl,
  isYouTubeShortUrl,
  isValidVirtualTourUrl,
  addPropertyMedia,
  geocodeAddress,
  supabase,
  PropertyType,
  ListingType,
} from '@repo/api';
import {
  ImageCropperModal,
  CroppedImageResult,
  CropperImageInput,
} from '../../components/ImageCropperModal';
import {
  PropertyMediaUploader,
  WalkthroughVideoItem,
  Panorama360Item,
  FloorPlanItem,
} from '../../components/PropertyMediaUploader';
import {
  OWNER_COLORS,
  ROOM_CATEGORIES,
  PhotoRoomCategory,
  FACING_OPTIONS,
  POSSESSION_OPTIONS,
} from '../../theme/tokens';

type PropTypeOption = 'Apartment' | 'House' | 'Villa' | 'Commercial';
type ListTypeOption = 'Sale' | 'Rent';

interface GalleryItem {
  key: string;
  isExisting: boolean;
  existingId?: string;
  url: string;
  croppedResult?: CroppedImageResult;
  roomCategory?: PhotoRoomCategory;
}

export default function EditPropertyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  // Loading and initial fetch state
  const [property, setProperty] = useState<any | null>(null);
  const [isLoadingProperty, setIsLoadingProperty] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form inputs
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [propertyType, setPropertyType] = useState<PropTypeOption>('Apartment');
  const [listingType, setListingType] = useState<ListTypeOption>('Sale');
  const [price, setPrice] = useState('');
  const [area, setArea] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Optional Indian Luxury Specs & RERA
  const [reraId, setReraId] = useState('');
  const [carpetArea, setCarpetArea] = useState('');
  const [facing, setFacing] = useState('');
  const [possessionStatus, setPossessionStatus] = useState('');

  // Media Management States
  const [existingMedia, setExistingMedia] = useState<
    { id: string; url: string; is_featured: boolean; display_order: number }[]
  >([]);
  const [newCroppedImages, setNewCroppedImages] = useState<CroppedImageResult[]>([]);
  const [deletedMediaIds, setDeletedMediaIds] = useState<string[]>([]);

  // Unified Gallery display and order state
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);

  // 4-Tier Rich Media Studio States
  const [walkthroughVideos, setWalkthroughVideos] = useState<WalkthroughVideoItem[]>([]);
  const [panoramas, setPanoramas] = useState<Panorama360Item[]>([]);
  const [floorPlan, setFloorPlan] = useState<FloorPlanItem>(null);
  const [floorPlanError, setFloorPlanError] = useState(false);
  const [virtualTourUrl, setVirtualTourUrl] = useState('');

  // Image Cropper Modal states
  const [pendingRawImages, setPendingRawImages] = useState<CropperImageInput[]>([]);
  const [isCropperVisible, setIsCropperVisible] = useState(false);

  // Saving state
  const [isSaving, setIsSaving] = useState(false);
  const [savingStatus, setSavingStatus] = useState('');

  // Map to retain original media URLs & bucket kind for storage deletion
  const originalMediaMap = useRef<Map<string, { url: string; isVideo: boolean }>>(new Map());

  // Load property details
  const fetchProperty = useCallback(async () => {
    if (!id) {
      setLoadError('Invalid property ID');
      setIsLoadingProperty(false);
      return;
    }

    try {
      setIsLoadingProperty(true);
      setLoadError(null);
      const data = await getPropertyById(id);

      if (!data) {
        setLoadError('Property not found');
        setIsLoadingProperty(false);
        return;
      }

      setProperty(data);

      // Populate form fields
      setTitle(data.title || '');
      setDescription(data.description || '');

      // Normalize property type
      const propUpper = (data.prop_type || 'APARTMENT').toUpperCase();
      if (propUpper === 'HOUSE') setPropertyType('House');
      else if (propUpper === 'VILLA') setPropertyType('Villa');
      else if (propUpper === 'COMMERCIAL') setPropertyType('Commercial');
      else setPropertyType('Apartment');

      // Normalize listing type
      const listUpper = (data.list_type || 'SALE').toUpperCase();
      if (listUpper === 'RENT') setListingType('Rent');
      else setListingType('Sale');

      setPrice(data.price != null ? String(data.price) : '');
      setArea(data.area_sqft != null ? String(data.area_sqft) : '');
      setBedrooms(data.bedrooms != null ? String(data.bedrooms) : '');
      setBathrooms(data.bathrooms != null ? String(data.bathrooms) : '');
      setAddress(data.address || '');
      setLatitude(typeof data.latitude === 'number' ? data.latitude : null);
      setLongitude(typeof data.longitude === 'number' ? data.longitude : null);

      // Hydrate RERA & Indian Luxury Specs
      setReraId(data.rera_id || '');
      setCarpetArea(data.carpet_area_sqft != null ? String(data.carpet_area_sqft) : '');
      setFacing(data.facing || '');
      setPossessionStatus(data.possession_status || '');
      setVirtualTourUrl(data.virtual_tour_url || '');

      // Partition Existing Media across 4 Tiers
      const rawMedia: any[] = (data.property_media || []).sort(
        (a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0)
      );

      setExistingMedia(rawMedia);

      // Populate original media map for cloud storage cleanup
      const mediaMap = new Map<string, { url: string; isVideo: boolean }>();
      const photoItems: GalleryItem[] = [];
      const loadedVideos: WalkthroughVideoItem[] = [];
      const loadedPanos: Panorama360Item[] = [];
      let loadedFloorPlan: FloorPlanItem = null;

      rawMedia.forEach((m: any) => {
        const isVideo = m.type === 'VIDEO' || m.media_kind === 'VIDEO';
        mediaMap.set(m.id, { url: m.url, isVideo });

        if (isVideo) {
          const shortId = extractYouTubeShortId(m.url);
          loadedVideos.push({
            key: `existing_vid_${m.id}`,
            isExisting: true,
            existingId: m.id,
            uri: m.url,
            videoId: shortId,
            thumbnailUrl: m.thumbnail_url || (shortId ? getYouTubeShortThumbnailUrl(shortId) : null),
            mimeType: shortId ? 'video/youtube-short' : 'video/mp4',
            durationSec: m.duration_sec ?? null,
            caption: m.caption || 'Property Walkthrough Short',
          });
        } else if (m.media_kind === 'PANORAMA_360') {
          loadedPanos.push({
            key: `existing_pano_${m.id}`,
            isExisting: true,
            existingId: m.id,
            uri: m.url,
            caption: m.caption || '360° Panorama',
          });
        } else if (m.media_kind === 'FLOOR_PLAN') {
          if (!loadedFloorPlan) {
            loadedFloorPlan = {
              isExisting: true,
              existingId: m.id,
              uri: m.url,
            };
          }
        } else {
          const rc = ROOM_CATEGORIES.includes(m.room_category)
            ? (m.room_category as PhotoRoomCategory)
            : undefined;
          photoItems.push({
            key: `existing_${m.id}`,
            isExisting: true,
            existingId: m.id,
            url: m.url,
            roomCategory: rc,
          });
        }
      });

      if (!loadedFloorPlan && data.floor_plan_url) {
        loadedFloorPlan = {
          isExisting: true,
          uri: data.floor_plan_url,
        };
      }

      originalMediaMap.current = mediaMap;
      setGalleryItems(photoItems);
      setWalkthroughVideos(loadedVideos);
      setPanoramas(loadedPanos);
      setFloorPlan(loadedFloorPlan);
    } catch (err: any) {
      console.error('Error fetching property for edit:', err);
      setLoadError(err.message || 'Failed to load property');
    } finally {
      setIsLoadingProperty(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProperty();
  }, [fetchProperty]);

  // Automatically re-geocode coordinates when address changes
  useEffect(() => {
    if (!address.trim()) {
      return;
    }
    // If address hasn't changed from original and coordinates exist, skip re-geocoding
    if (
      property &&
      address.trim() === (property.address || '').trim() &&
      latitude !== null &&
      longitude !== null
    ) {
      return;
    }

    const timer = setTimeout(async () => {
      setIsGeocoding(true);
      try {
        const coords = await geocodeAddress(address);
        if (coords) {
          setLatitude(coords.latitude);
          setLongitude(coords.longitude);
        }
      } catch (err) {
        console.error('Error geocoding address in edit:', err);
      } finally {
        setIsGeocoding(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [address, property]);

  // Image Picker & Cropper launcher
  const pickImages = async () => {
    const remainingSlots = 6 - galleryItems.length;
    if (remainingSlots <= 0) {
      Alert.alert('Limit Reached', 'You can have up to 6 photos per property listing.');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const assets: CropperImageInput[] = result.assets.map((asset) => ({
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
        }));
        setPendingRawImages(assets);
        setIsCropperVisible(true);
      }
    } catch (err: any) {
      console.error('Image picker error:', err);
      Alert.alert('Error', 'Could not open image picker.');
    }
  };

  // Append newly cropped images to state
  const handleCropperComplete = (newCropped: CroppedImageResult[]) => {
    setIsCropperVisible(false);
    setPendingRawImages([]);

    if (!newCropped || newCropped.length === 0) return;

    setNewCroppedImages((prev) => [...prev, ...newCropped]);

    setGalleryItems((prev) => {
      const remainingSlots = 6 - prev.length;
      const toAdd = newCropped.slice(0, remainingSlots);
      const newItems: GalleryItem[] = toAdd.map((crop, idx) => ({
        key: `new_${Date.now()}_${idx}_${Math.random()}`,
        isExisting: false,
        url: crop.uri,
        croppedResult: crop,
      }));
      return [...prev, ...newItems];
    });
  };

  // Remove photo handler
  const removeImage = (index: number) => {
    const item = galleryItems[index];
    if (!item) return;

    if (item.isExisting && item.existingId) {
      setDeletedMediaIds((prev) => [...prev, item.existingId!]);
      setExistingMedia((prev) => prev.filter((m) => m.id !== item.existingId));
    } else if (!item.isExisting && item.croppedResult) {
      setNewCroppedImages((prev) =>
        prev.filter((crop) => crop !== item.croppedResult && crop.uri !== item.url)
      );
    }

    setGalleryItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Set as Cover Photo (moves item to index 0)
  const setAsCover = (index: number) => {
    if (index === 0) return;
    setGalleryItems((prev) => {
      const updated = [...prev];
      const [item] = updated.splice(index, 1);
      updated.unshift(item);
      return updated;
    });
  };

  // Move photo left/right
  const moveImage = (index: number, direction: 'left' | 'right') => {
    setGalleryItems((prev) => {
      const updated = [...prev];
      const targetIndex = direction === 'left' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= updated.length) return prev;
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      return updated;
    });
  };

  const updatePhotoRoomCategory = (index: number, cat: PhotoRoomCategory) => {
    setGalleryItems((prev) =>
      prev.map((item, i) =>
        i === index
          ? { ...item, roomCategory: item.roomCategory === cat ? undefined : cat }
          : item
      )
    );
  };

  const handleRemoveVideo = (key: string) => {
    const target = walkthroughVideos.find((v) => v.key === key);
    if (target?.isExisting && target.existingId) {
      setDeletedMediaIds((prev) => [...prev, target.existingId!]);
    }
    setWalkthroughVideos((prev) => prev.filter((v) => v.key !== key));
  };

  const handleRemovePanorama = (key: string) => {
    const target = panoramas.find((p) => p.key === key);
    if (target?.isExisting && target.existingId) {
      setDeletedMediaIds((prev) => [...prev, target.existingId!]);
    }
    setPanoramas((prev) => prev.filter((p) => p.key !== key));
  };

  const handleSetFloorPlan = (nextPlan: NonNullable<FloorPlanItem>) => {
    if (floorPlan?.isExisting && floorPlan.existingId) {
      setDeletedMediaIds((prev) => [...prev, floorPlan.existingId!]);
    }
    setFloorPlan(nextPlan);
    setFloorPlanError(false);
  };

  const handleRemoveFloorPlan = () => {
    if (floorPlan?.isExisting && floorPlan.existingId) {
      setDeletedMediaIds((prev) => [...prev, floorPlan.existingId!]);
    }
    setFloorPlan(null);
  };

  // Validation and Save Trigger
  const handleSaveChanges = () => {
    if (!title.trim()) {
      Alert.alert('Missing Field', 'Please enter a property title.');
      return;
    }
    if (!price || isNaN(Number(price)) || Number(price) <= 0) {
      Alert.alert('Missing Field', 'Please enter a valid price.');
      return;
    }
    if (!propertyType) {
      Alert.alert('Missing Field', 'Please select a property type.');
      return;
    }
    if (!listingType) {
      Alert.alert('Missing Field', 'Please select a listing type.');
      return;
    }
    if (!address.trim()) {
      Alert.alert('Missing Field', 'Please enter a property address.');
      return;
    }
    const isDraft = String(property?.status || '').toUpperCase() === 'DRAFT';
    if (!isDraft && !floorPlan) {
      setFloorPlanError(true);
      Alert.alert(
        'Floor Plan Required',
        'Architectural Floor Plan is required for submitted and published listings.'
      );
      return;
    }
    const trimmedTourUrl = virtualTourUrl.trim();
    if (trimmedTourUrl && !isValidVirtualTourUrl(trimmedTourUrl)) {
      Alert.alert(
        'Invalid 3D / VR Link',
        'Please enter a valid HTTPS link from Matterport, Kuula, CloudPano, Polycam, Scaniverse, YouTube 360, or Vimeo — or leave it empty.'
      );
      return;
    }

    if (property?.status === 'PUBLISHED') {
      Alert.alert(
        'Update Published Listing?',
        'Saving these changes will submit the property for Admin verification before it goes live again.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm & Save',
            style: 'default',
            onPress: () => performSave(),
          },
        ]
      );
    } else {
      performSave();
    }
  };

  // Execution of the Save sequence
  const performSave = async () => {
    setIsSaving(true);
    setSavingStatus('Removing deleted media...');

    try {
      // 1. Delete removed media records and clean up corresponding storage bucket
      const uniqueDeleted = Array.from(new Set(deletedMediaIds));
      for (const mediaId of uniqueDeleted) {
        const entry = originalMediaMap.current.get(mediaId);
        await deletePropertyMedia(mediaId);
        if (entry?.url) {
          if (entry.isVideo) {
            if (!isYouTubeShortUrl(entry.url)) {
              await deletePropertyVideoFromStorage(entry.url);
            }
          } else {
            await deletePropertyImageFromStorage(entry.url);
          }
        }
      }

      // 2. Upload newly cropped photos and update order + room tags
      let nextOrder = galleryItems.length;
      for (let order = 0; order < galleryItems.length; order++) {
        const item = galleryItems[order];
        const isFeatured = order === 0;

        if (!item.isExisting && item.croppedResult) {
          setSavingStatus(`Uploading photo ${order + 1} of ${galleryItems.length}...`);
          const img = item.croppedResult;
          const uploadPayload = img.base64
            ? { base64: img.base64, contentType: 'image/webp', fileExt: 'webp' }
            : { uri: img.uri, contentType: 'image/webp', fileExt: 'webp' };

          const { success, url, error: uploadErr } = await uploadPropertyImage(uploadPayload, id);

          if (success && url) {
            await addPropertyMedia(id, url, isFeatured, order, {
              type: 'IMAGE',
              media_kind: 'PHOTO',
              room_category: item.roomCategory ?? null,
            });
          } else {
            console.warn(`Failed to upload photo ${order + 1}:`, uploadErr);
          }
        } else if (item.isExisting && item.existingId) {
          await updatePropertyMediaOrder(item.existingId, order, isFeatured);
          try {
            await supabase
              .from('property_media')
              .update({ room_category: item.roomCategory ?? null })
              .eq('id', item.existingId);
          } catch {
            // Optional column fallback when migration 16 isn't applied yet
          }
        }
      }

      // 2B. Save new YouTube Shorts (Tier 2 — zero storage upload)
      for (let i = 0; i < walkthroughVideos.length; i++) {
        const vid = walkthroughVideos[i];
        if (!vid.isExisting) {
          const shortId = extractYouTubeShortId(vid.uri);
          if (!shortId) continue;
          setSavingStatus(`Linking YouTube Short ${i + 1}...`);
          await addPropertyMedia(id, normalizeYouTubeShortUrl(shortId), false, nextOrder++, {
            type: 'VIDEO',
            media_kind: 'VIDEO',
            thumbnail_url: vid.thumbnailUrl || getYouTubeShortThumbnailUrl(shortId),
            duration_sec: vid.durationSec ?? 45,
            caption: vid.caption.trim() || 'Property Walkthrough Short',
          });
        } else if (vid.existingId) {
          try {
            await supabase
              .from('property_media')
              .update({ caption: vid.caption.trim() || 'Property Walkthrough Short' })
              .eq('id', vid.existingId);
          } catch {}
        }
      }

      // 2C. Upload new 360° Panoramas (Tier 3A)
      for (let i = 0; i < panoramas.length; i++) {
        const pano = panoramas[i];
        if (!pano.isExisting) {
          setSavingStatus(`Uploading 360° panorama ${i + 1}...`);
          const payload = pano.base64
            ? { base64: pano.base64, contentType: 'image/jpeg', fileExt: 'jpg' }
            : { uri: pano.uri, contentType: 'image/jpeg', fileExt: 'jpg' };
          const { success: panoOk, url: panoUrl, error: panoErr } = await uploadPropertyImage(payload, id);
          if (panoOk && panoUrl) {
            await addPropertyMedia(id, panoUrl, false, nextOrder++, {
              type: 'IMAGE',
              media_kind: 'PANORAMA_360',
              caption: pano.caption.trim() || '360° Panorama',
            });
          } else {
            console.warn('Failed to upload panorama:', panoErr);
          }
        } else if (pano.existingId) {
          try {
            await supabase
              .from('property_media')
              .update({ caption: pano.caption.trim() || '360° Panorama' })
              .eq('id', pano.existingId);
          } catch {}
        }
      }

      // 2D. Upload new Architectural Floor Plan (Tier 3B)
      let resolvedFloorPlanUrl: string | null = floorPlan ? floorPlan.uri : null;
      if (floorPlan && !floorPlan.isExisting) {
        setSavingStatus('Uploading architectural floor plan...');
        const fpPayload = floorPlan.base64
          ? { base64: floorPlan.base64, contentType: 'image/jpeg', fileExt: 'jpg' }
          : { uri: floorPlan.uri, contentType: 'image/jpeg', fileExt: 'jpg' };
        const { success: fpOk, url: fpUrl, error: fpErr } = await uploadPropertyImage(fpPayload, id);
        if (fpOk && fpUrl) {
          resolvedFloorPlanUrl = fpUrl;
          await addPropertyMedia(id, fpUrl, false, nextOrder++, {
            type: 'IMAGE',
            media_kind: 'FLOOR_PLAN',
            caption: 'Floor Plan',
          });
        } else {
          console.warn('Failed to upload floor plan:', fpErr);
        }
      }

      // 3. Update property data payload
      setSavingStatus('Updating listing details...');
      const propTypeMapped = propertyType.toUpperCase() as PropertyType;
      const listTypeMapped = listingType.toUpperCase() as ListingType;

      let effectiveLat = latitude;
      let effectiveLng = longitude;
      if ((effectiveLat === null || effectiveLng === null) && address.trim()) {
        try {
          const resolved = await geocodeAddress(address.trim());
          if (resolved) {
            effectiveLat = resolved.latitude;
            effectiveLng = resolved.longitude;
            setLatitude(resolved.latitude);
            setLongitude(resolved.longitude);
          }
        } catch (e) {
          console.warn('Geocoding on update failed:', e);
        }
      }

      const updatePayload = {
        title: title.trim(),
        description: description.trim() || null,
        prop_type: propTypeMapped,
        list_type: listTypeMapped,
        price: parseFloat(price) || 0,
        area_sqft: area ? parseFloat(area) : null,
        carpet_area_sqft: carpetArea ? parseFloat(carpetArea) : null,
        bedrooms: bedrooms ? parseInt(bedrooms, 10) : null,
        bathrooms: bathrooms ? parseFloat(bathrooms) : null,
        address: address.trim(),
        latitude: effectiveLat,
        longitude: effectiveLng,
        rera_id: reraId.trim() || null,
        facing: facing || null,
        possession_status: possessionStatus || null,
        floor_plan_url: resolvedFloorPlanUrl,
        virtual_tour_url: virtualTourUrl.trim() || null,
      };

      const isPublished = property?.status === 'PUBLISHED';
      const { success: updateSuccess, error: updateErr } = await updateProperty(
        id,
        updatePayload,
        isPublished
      );

      if (!updateSuccess) {
        throw updateErr || new Error('Failed to update property details');
      }

      const successMessage = isPublished
        ? 'Changes saved! The property has been submitted for Admin re-verification before going live again.'
        : 'Property details updated successfully!';

      Alert.alert('Success', successMessage, [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (err: any) {
      console.error('Error saving property changes:', err);
      Alert.alert('Error', err.message || 'Something went wrong while saving changes.');
    } finally {
      setIsSaving(false);
      setSavingStatus('');
    }
  };

  if (isLoadingProperty) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={OWNER_COLORS.brandPrimary} />
        <Text style={styles.loadingText}>Loading property details...</Text>
      </SafeAreaView>
    );
  }

  if (loadError || !property) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={54} color={OWNER_COLORS.danger} />
        <Text style={styles.errorTitle}>Unable to Load Property</Text>
        <Text style={styles.errorText}>{loadError || 'Listing could not be found.'}</Text>
        <TouchableOpacity style={styles.backButtonOutline} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={18} color={OWNER_COLORS.brandPrimary} />
          <Text style={styles.backButtonOutlineText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isPublished = property.status === 'PUBLISHED';

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Navigation Header */}
      <View style={styles.navHeader}>
        <TouchableOpacity
          style={styles.navBackBtn}
          onPress={() => router.back()}
          disabled={isSaving}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={22} color={OWNER_COLORS.inkPrimary} />
        </TouchableOpacity>
        <View style={styles.navTitleBox}>
          <Text style={styles.navTitle}>Edit Property</Text>
          <Text style={styles.navSubtitle} numberOfLines={1}>
            ID: {id.substring(0, 8)}...
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* Published Listing Warning Banner */}
        {isPublished && (
          <View style={styles.warningCard}>
            <Ionicons name="warning-outline" size={24} color={OWNER_COLORS.luxuryAccent} style={styles.warningIcon} />
            <View style={styles.warningTextBox}>
              <Text style={styles.warningTitle}>Published Listing</Text>
              <Text style={styles.warningText}>
                ⚠️ Note: Editing a published listing requires Admin re-approval. It will be submitted
                for review upon saving.
              </Text>
            </View>
          </View>
        )}

        {/* Basic Property Information */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Listing Information</Text>

          <Text style={styles.label}>Title *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Modern 3 BHK High-Rise Apartment"
            placeholderTextColor="#94a3b8"
            editable={!isSaving}
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Key highlights, amenities, furnishings..."
            placeholderTextColor="#94a3b8"
            multiline
            numberOfLines={4}
            editable={!isSaving}
          />

          {/* Property Type Selector */}
          <Text style={styles.label}>Property Type *</Text>
          <View style={styles.chipRow}>
            {(['Apartment', 'House', 'Villa', 'Commercial'] as const).map((type) => {
              const isSelected = propertyType === type;
              return (
                <TouchableOpacity
                  key={type}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setPropertyType(type)}
                  disabled={isSaving}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {type}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Listing Type Selector */}
          <Text style={styles.label}>Listing Type *</Text>
          <View style={styles.chipRow}>
            {(['Sale', 'Rent'] as const).map((type) => {
              const isSelected = listingType === type;
              return (
                <TouchableOpacity
                  key={type}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setListingType(type)}
                  disabled={isSaving}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {type === 'Sale' ? 'For Sale' : 'For Rent'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Price (₹) *</Text>
          <TextInput
            style={styles.input}
            value={price}
            onChangeText={setPrice}
            placeholder="e.g. 15000000"
            placeholderTextColor={OWNER_COLORS.inkSubtle}
            keyboardType="numeric"
            editable={!isSaving}
          />

          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>Area (sqft)</Text>
              <TextInput
                style={styles.input}
                value={area}
                onChangeText={setArea}
                placeholder="1450"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                editable={!isSaving}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Bedrooms</Text>
              <TextInput
                style={styles.input}
                value={bedrooms}
                onChangeText={setBedrooms}
                placeholder="3"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                editable={!isSaving}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Baths</Text>
              <TextInput
                style={styles.input}
                value={bathrooms}
                onChangeText={setBathrooms}
                placeholder="2"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                editable={!isSaving}
              />
            </View>
          </View>

          <Text style={styles.label}>Address / Locality *</Text>
          <TextInput
            style={styles.input}
            value={address}
            onChangeText={setAddress}
            placeholder="e.g. Bandra West, Mumbai"
            placeholderTextColor="#94a3b8"
            editable={!isSaving}
          />

          {/* Location Preview Box */}
          {latitude !== null && longitude !== null ? (
            <View style={styles.locationPreviewBox}>
              <View style={styles.coordsInfoRow}>
                <Ionicons name="location-sharp" size={16} color={OWNER_COLORS.brandPrimary} />
                <Text style={styles.coordsText}>
                  📍 Coordinates: {latitude.toFixed(4)}, {longitude.toFixed(4)}
                </Text>
              </View>
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={OWNER_COLORS.brandPrimary} />
                <Text style={styles.verifiedBadgeText}>Verified</Text>
              </View>
            </View>
          ) : isGeocoding ? (
            <View style={styles.locationLoadingBox}>
              <ActivityIndicator size="small" color={OWNER_COLORS.brandPrimary} />
              <Text style={styles.locationLoadingText}>Resolving coordinates...</Text>
            </View>
          ) : null}
        </View>

        {/* Indian Luxury Specs & RERA Compliance */}
        <View style={styles.sectionCard}>
          <View style={styles.luxuryHeaderBadge}>
            <Ionicons name="shield-checkmark-outline" size={12} color={OWNER_COLORS.luxuryAccent} />
            <Text style={styles.luxuryHeaderBadgeText}>TRUST & COMPLIANCE (OPTIONAL)</Text>
          </View>
          <Text style={styles.sectionTitle}>Indian Luxury Specs & RERA</Text>

          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>RERA Registration ID</Text>
              <TextInput
                style={styles.input}
                value={reraId}
                onChangeText={setReraId}
                placeholder="e.g. P51900012345"
                placeholderTextColor={OWNER_COLORS.inkSubtle}
                autoCapitalize="characters"
                editable={!isSaving}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Carpet Area (sq.ft.)</Text>
              <TextInput
                style={styles.input}
                value={carpetArea}
                onChangeText={setCarpetArea}
                placeholder="e.g. 1180"
                placeholderTextColor={OWNER_COLORS.inkSubtle}
                keyboardType="numeric"
                editable={!isSaving}
              />
            </View>
          </View>

          <Text style={styles.label}>Vastu Facing</Text>
          <View style={styles.chipRow}>
            {FACING_OPTIONS.map((opt) => {
              const isSelected = facing === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setFacing(isSelected ? '' : opt)}
                  disabled={isSaving}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Possession Status</Text>
          <View style={styles.chipRow}>
            {POSSESSION_OPTIONS.map((opt) => {
              const isSelected = possessionStatus === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setPossessionStatus(isSelected ? '' : opt)}
                  disabled={isSaving}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Media Management Section */}
        <View style={styles.sectionCard}>
          <View style={styles.photoHeaderRow}>
            <View>
              <Text style={styles.sectionTitle}>Property Photos</Text>
              <Text style={styles.photoSubtitle}>
                Up to 6 photos · 4:3 Aspect Ratio · Tag room categories
              </Text>
            </View>
            <Text style={styles.photoCountText}>{galleryItems.length} / 6</Text>
          </View>

          {/* Add More Photos Button */}
          {galleryItems.length < 6 && (
            <TouchableOpacity
              style={styles.pickButton}
              onPress={pickImages}
              disabled={isSaving}
            >
              <Ionicons name="images-outline" size={20} color={OWNER_COLORS.brandPrimary} />
              <Text style={styles.pickButtonText}>
                {galleryItems.length === 0 ? 'Select Photos (up to 6)' : 'Add More Photos'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Photo Gallery Grid */}
          {galleryItems.length > 0 ? (
            <View style={styles.galleryList}>
              {galleryItems.map((item, index) => {
                const isCover = index === 0;
                return (
                  <View key={item.key} style={styles.photoCard}>
                    <Image source={{ uri: item.url }} style={styles.photoCardImg} />

                    {/* Cover Photo Badge or Set as Cover Button */}
                    {isCover ? (
                      <View style={styles.coverBadge}>
                        <Ionicons name="star" size={11} color="#fff" />
                        <Text style={styles.coverBadgeText}>Cover Photo</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.makeCoverBtn}
                        onPress={() => setAsCover(index)}
                        disabled={isSaving}
                      >
                        <Ionicons name="star-outline" size={11} color="#fff" />
                        <Text style={styles.makeCoverBtnText}>Set Cover</Text>
                      </TouchableOpacity>
                    )}

                    {/* New photo indicator pill */}
                    {!item.isExisting && (
                      <View style={styles.newBadge}>
                        <Text style={styles.newBadgeText}>NEW</Text>
                      </View>
                    )}

                    {/* Remove Photo Button */}
                    <TouchableOpacity
                      style={styles.deletePhotoBtn}
                      onPress={() => removeImage(index)}
                      disabled={isSaving}
                    >
                      <Ionicons name="close" size={14} color="#fff" />
                    </TouchableOpacity>

                    {/* Compact Room Category Tags */}
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.roomTagsRow}
                    >
                      {ROOM_CATEGORIES.map((cat) => {
                        const active = item.roomCategory === cat;
                        return (
                          <TouchableOpacity
                            key={cat}
                            style={[styles.roomTagChip, active && styles.roomTagChipActive]}
                            onPress={() => updatePhotoRoomCategory(index, cat)}
                            disabled={isSaving}
                          >
                            <Text style={[styles.roomTagText, active && styles.roomTagTextActive]}>
                              {cat}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {/* Reordering Controls Bar */}
                    <View style={styles.reorderBar}>
                      <TouchableOpacity
                        style={[styles.reorderBtn, index === 0 && styles.reorderBtnDisabled]}
                        onPress={() => moveImage(index, 'left')}
                        disabled={index === 0 || isSaving}
                      >
                        <Ionicons
                          name="chevron-back"
                          size={16}
                          color={index === 0 ? OWNER_COLORS.inkSubtle : OWNER_COLORS.inkPrimary}
                        />
                      </TouchableOpacity>

                      <Text style={styles.reorderIndex}>#{index + 1}</Text>

                      <TouchableOpacity
                        style={[
                          styles.reorderBtn,
                          index === galleryItems.length - 1 && styles.reorderBtnDisabled,
                        ]}
                        onPress={() => moveImage(index, 'right')}
                        disabled={index === galleryItems.length - 1 || isSaving}
                      >
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={index === galleryItems.length - 1 ? OWNER_COLORS.inkSubtle : OWNER_COLORS.inkPrimary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyGalleryBox}>
              <Ionicons name="image-outline" size={32} color={OWNER_COLORS.inkSubtle} />
              <Text style={styles.emptyGalleryText}>No photos added yet</Text>
            </View>
          )}
        </View>

        {/* 4-Tier Rich Media Studio */}
        <PropertyMediaUploader
          videos={walkthroughVideos}
          onAddVideo={(item) => setWalkthroughVideos((prev) => [...prev, item].slice(0, 3))}
          onRemoveVideo={handleRemoveVideo}
          onUpdateVideoCaption={(key, caption) =>
            setWalkthroughVideos((prev) =>
              prev.map((v) => (v.key === key ? { ...v, caption } : v))
            )
          }
          panoramas={panoramas}
          onAddPanorama={(item) => setPanoramas((prev) => [...prev, item].slice(0, 4))}
          onRemovePanorama={handleRemovePanorama}
          onUpdatePanoramaCaption={(key, caption) =>
            setPanoramas((prev) =>
              prev.map((p) => (p.key === key ? { ...p, caption } : p))
            )
          }
          floorPlan={floorPlan}
          onSetFloorPlan={handleSetFloorPlan}
          onRemoveFloorPlan={handleRemoveFloorPlan}
          floorPlanRequired={String(property?.status || '').toUpperCase() !== 'DRAFT'}
          floorPlanMissingError={floorPlanError}
          virtualTourUrl={virtualTourUrl}
          onChangeVirtualTourUrl={setVirtualTourUrl}
          disabled={isSaving}
        />

        {/* Action Button Section */}
        <View style={styles.buttonContainer}>
          {isSaving ? (
            <View style={styles.savingBox}>
              <ActivityIndicator size="large" color={OWNER_COLORS.brandPrimary} />
              <Text style={styles.savingStatusText}>{savingStatus || 'Saving changes...'}</Text>
            </View>
          ) : (
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => router.back()}
                disabled={isSaving}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleSaveChanges}
                disabled={isSaving}
              >
                <Ionicons name="checkmark-done" size={18} color="#fff" />
                <Text style={styles.saveButtonText}>Save Changes</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      {/* 4:3 Aspect Ratio Image Cropper Modal */}
      <ImageCropperModal
        visible={isCropperVisible}
        images={pendingRawImages}
        onCancel={() => {
          setIsCropperVisible(false);
          setPendingRawImages([]);
        }}
        onComplete={handleCropperComplete}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: OWNER_COLORS.canvas,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: OWNER_COLORS.canvas,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: OWNER_COLORS.inkMuted,
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
    marginTop: 12,
    marginBottom: 6,
  },
  errorText: {
    fontSize: 14,
    color: OWNER_COLORS.inkMuted,
    textAlign: 'center',
    marginBottom: 20,
  },
  backButtonOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: OWNER_COLORS.brandPrimary,
    gap: 6,
  },
  backButtonOutlineText: {
    fontSize: 14,
    fontWeight: '600',
    color: OWNER_COLORS.brandPrimary,
  },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: OWNER_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: OWNER_COLORS.borderHairline,
  },
  navBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navTitleBox: {
    alignItems: 'center',
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  navSubtitle: {
    fontSize: 11,
    color: OWNER_COLORS.inkMuted,
    marginTop: 1,
  },
  container: {
    flex: 1,
    backgroundColor: OWNER_COLORS.canvas,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  warningCard: {
    flexDirection: 'row',
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderColor: OWNER_COLORS.luxuryBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    alignItems: 'flex-start',
  },
  warningIcon: {
    marginRight: 10,
    marginTop: 2,
  },
  warningTextBox: {
    flex: 1,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: OWNER_COLORS.luxuryAccent,
    marginBottom: 3,
  },
  warningText: {
    fontSize: 13,
    lineHeight: 18,
    color: OWNER_COLORS.inkSecondary,
  },
  sectionCard: {
    backgroundColor: OWNER_COLORS.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    shadowColor: OWNER_COLORS.inkPrimary,
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  luxuryHeaderBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 8,
  },
  luxuryHeaderBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: OWNER_COLORS.luxuryAccent,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    marginBottom: 6,
    fontWeight: '600',
    color: OWNER_COLORS.inkSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    borderRadius: 10,
    fontSize: 15,
    color: OWNER_COLORS.inkPrimary,
  },
  textArea: {
    height: 85,
    textAlignVertical: 'top',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
  },
  chipActive: {
    backgroundColor: OWNER_COLORS.brandPrimary,
    borderColor: OWNER_COLORS.brandPrimary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: OWNER_COLORS.inkSecondary,
  },
  chipTextActive: {
    color: OWNER_COLORS.brandForeground,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  photoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  photoSubtitle: {
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
    marginTop: 1,
  },
  photoCountText: {
    fontSize: 13,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1.5,
    borderColor: OWNER_COLORS.brandBorder,
    borderStyle: 'dashed',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginBottom: 14,
  },
  pickButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  galleryList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoCard: {
    width: '47.5%',
    backgroundColor: OWNER_COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: OWNER_COLORS.inkPrimary,
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  photoCardImg: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
  },
  coverBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: OWNER_COLORS.brandPrimary,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  coverBadgeText: {
    color: OWNER_COLORS.brandForeground,
    fontSize: 10,
    fontWeight: '700',
  },
  makeCoverBtn: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(22, 26, 27, 0.78)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  makeCoverBtnText: {
    color: OWNER_COLORS.brandForeground,
    fontSize: 10,
    fontWeight: '600',
  },
  newBadge: {
    position: 'absolute',
    top: 6,
    right: 32,
    backgroundColor: OWNER_COLORS.luxuryAccent,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  newBadgeText: {
    color: OWNER_COLORS.brandForeground,
    fontSize: 9,
    fontWeight: '800',
  },
  deletePhotoBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: OWNER_COLORS.danger,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  roomTagsRow: {
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 4,
    backgroundColor: OWNER_COLORS.surface,
  },
  roomTagChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
  },
  roomTagChipActive: {
    backgroundColor: OWNER_COLORS.brandSoft,
    borderColor: OWNER_COLORS.brandPrimary,
  },
  roomTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: OWNER_COLORS.inkMuted,
  },
  roomTagTextActive: {
    color: OWNER_COLORS.brandPrimary,
    fontWeight: '700',
  },
  reorderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderTopWidth: 1,
    borderTopColor: OWNER_COLORS.borderHairline,
  },
  reorderBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: OWNER_COLORS.surface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reorderBtnDisabled: {
    opacity: 0.35,
  },
  reorderIndex: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.inkMuted,
  },
  emptyGalleryBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    borderStyle: 'dashed',
  },
  emptyGalleryText: {
    marginTop: 6,
    fontSize: 13,
    color: OWNER_COLORS.inkSubtle,
  },
  buttonContainer: {
    marginTop: 8,
  },
  savingBox: {
    backgroundColor: OWNER_COLORS.surface,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    gap: 8,
  },
  savingStatusText: {
    fontSize: 14,
    color: OWNER_COLORS.brandPrimary,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    backgroundColor: OWNER_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: OWNER_COLORS.inkSecondary,
  },
  saveButton: {
    flex: 2,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: OWNER_COLORS.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: OWNER_COLORS.brandPrimary,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: OWNER_COLORS.brandForeground,
  },
  locationPreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
  },
  coordsInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  coordsText: {
    fontSize: 12,
    fontWeight: '600',
    color: OWNER_COLORS.brandPressed,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  verifiedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  locationLoadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  locationLoadingText: {
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
  },
});
