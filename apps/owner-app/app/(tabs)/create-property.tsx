import React, { useState } from 'react';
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
  Switch,
  Vibration,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  createProperty,
  updateProperty,
  uploadPropertyImage,
  uploadPropertyVideo,
  addPropertyMedia,
  validatePropertyVideo,
  isValidVirtualTourUrl,
  useAuth,
  geocodeAddress,
  PropertyType,
  ListingType,
} from '@repo/api';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ImageCropperModal, CroppedImageResult, CropperImageInput } from '../../components/ImageCropperModal';
import { OwnerMapPinPickerModal, FootprintPoint } from '../../components/OwnerMapPinPickerModal';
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

interface PhotoDraftItem {
  crop: CroppedImageResult;
  roomCategory?: PhotoRoomCategory;
}

export default function CreatePropertyScreen() {
  const { session } = useAuth();
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [propertyType, setPropertyType] = useState('Apartment');
  const [listingType, setListingType] = useState('Sale');
  const [price, setPrice] = useState('');
  const [area, setArea] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Map Pin Picker & Footprint State
  const [isMapModalVisible, setIsMapModalVisible] = useState(false);
  const [footprintPolygon, setFootprintPolygon] = useState<FootprintPoint[] | null>(null);

  // Multi-Unit Building / Tower State
  const [isComplex, setIsComplex] = useState(false);
  const [complexName, setComplexName] = useState('');
  const [totalUnits, setTotalUnits] = useState('48');
  const [floorCount, setFloorCount] = useState('16');

  // Cropped images with room category tags
  const [croppedImages, setCroppedImages] = useState<PhotoDraftItem[]>([]);
  const [pendingRawImages, setPendingRawImages] = useState<CropperImageInput[]>([]);
  const [isCropperVisible, setIsCropperVisible] = useState(false);

  // 4-Tier Rich Media Studio States
  const [walkthroughVideos, setWalkthroughVideos] = useState<WalkthroughVideoItem[]>([]);
  const [panoramas, setPanoramas] = useState<Panorama360Item[]>([]);
  const [floorPlan, setFloorPlan] = useState<FloorPlanItem>(null);
  const [floorPlanError, setFloorPlanError] = useState(false);
  const [virtualTourUrl, setVirtualTourUrl] = useState('');

  // Optional Indian Luxury Specs & RERA
  const [reraId, setReraId] = useState('');
  const [carpetArea, setCarpetArea] = useState('');
  const [facing, setFacing] = useState('');
  const [possessionStatus, setPossessionStatus] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');

  const pickImages = async () => {
    const remainingSlots = 6 - croppedImages.length;
    if (remainingSlots <= 0) {
      Alert.alert('Limit Reached', 'You can upload up to 6 photos per property listing.');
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

  const handleCropperComplete = (newCropped: CroppedImageResult[]) => {
    setCroppedImages((prev) => {
      const wrapped: PhotoDraftItem[] = newCropped.map((crop) => ({ crop }));
      const combined = [...prev, ...wrapped];
      return combined.slice(0, 6);
    });
    setIsCropperVisible(false);
    setPendingRawImages([]);
  };

  const updatePhotoRoomCategory = (index: number, cat: PhotoRoomCategory) => {
    setCroppedImages((prev) =>
      prev.map((item, i) =>
        i === index
          ? { ...item, roomCategory: item.roomCategory === cat ? undefined : cat }
          : item
      )
    );
  };

  const removeImage = (index: number) => {
    setCroppedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const moveImage = (index: number, direction: 'left' | 'right') => {
    setCroppedImages((prev) => {
      const updated = [...prev];
      const targetIndex = direction === 'left' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= updated.length) return prev;
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      return updated;
    });
  };

  const setAsCover = (index: number) => {
    if (index === 0) return;
    setCroppedImages((prev) => {
      const updated = [...prev];
      const [item] = updated.splice(index, 1);
      updated.unshift(item);
      return updated;
    });
  };

  // Automatically geocode address coordinates whenever owner types/changes address
  React.useEffect(() => {
    if (!address.trim()) {
      setLatitude(null);
      setLongitude(null);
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
        console.error('Error geocoding address:', err);
      } finally {
        setIsGeocoding(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [address]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPropertyType('Apartment');
    setListingType('Sale');
    setPrice('');
    setArea('');
    setBedrooms('');
    setBathrooms('');
    setAddress('');
    setLatitude(null);
    setLongitude(null);
    setFootprintPolygon(null);
    setIsComplex(false);
    setComplexName('');
    setTotalUnits('48');
    setFloorCount('16');
    setCroppedImages([]);
    setPendingRawImages([]);
    setWalkthroughVideos([]);
    setPanoramas([]);
    setFloorPlan(null);
    setFloorPlanError(false);
    setVirtualTourUrl('');
    setReraId('');
    setCarpetArea('');
    setFacing('');
    setPossessionStatus('');
  };

  const handleSubmit = async (submitStatus: 'DRAFT' | 'PENDING_APPROVAL') => {
    if (!session?.user?.id) {
      Alert.alert('Error', 'You must be logged in to create a property.');
      return;
    }

    if (!title || !price || !address) {
      Alert.alert('Missing Fields', 'Please fill in Title, Price, and Address.');
      return;
    }

    if (submitStatus === 'PENDING_APPROVAL' && !floorPlan) {
      setFloorPlanError(true);
      Alert.alert(
        'Floor Plan Required',
        'Please upload an Architectural Floor Plan before publishing your listing. You can still Save as Draft without one.'
      );
      return;
    }

    const trimmedTourUrl = virtualTourUrl.trim();
    if (trimmedTourUrl && !isValidVirtualTourUrl(trimmedTourUrl)) {
      Alert.alert(
        'Invalid 3D / VR Link',
        'Please enter a valid HTTPS link from Matterport, Kuula, CloudPano, Polycam, Scaniverse, YouTube 360, or Vimeo — or leave the field blank.'
      );
      return;
    }

    setIsLoading(true);
    setUploadStatus('Creating property record...');

    try {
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
          console.warn('Geocode resolution failed during submit:', e);
        }
      }

      const propertyData = {
        owner_id: session.user.id,
        title,
        description: description || null,
        prop_type: ['APARTMENT', 'HOUSE', 'VILLA', 'COMMERCIAL'].includes(propTypeMapped)
          ? propTypeMapped
          : 'APARTMENT',
        list_type: ['SALE', 'RENT'].includes(listTypeMapped) ? listTypeMapped : 'SALE',
        price: parseFloat(price) || 0,
        area_sqft: area ? parseFloat(area) : null,
        carpet_area_sqft: carpetArea ? parseFloat(carpetArea) : null,
        bedrooms: bedrooms ? parseInt(bedrooms) : null,
        bathrooms: bathrooms ? parseFloat(bathrooms) : null,
        address,
        latitude: effectiveLat,
        longitude: effectiveLng,
        status: submitStatus,
        is_approved: false,
        is_complex: isComplex,
        complex_name: isComplex ? (complexName.trim() || title.trim()) : null,
        total_units: isComplex ? (parseInt(totalUnits, 10) || 1) : null,
        floor_count: isComplex ? (parseInt(floorCount, 10) || null) : null,
        footprint_polygon: footprintPolygon || null,
        rera_id: reraId.trim() || null,
        facing: facing || null,
        possession_status: possessionStatus || null,
        virtual_tour_url: trimmedTourUrl || null,
      };

      const { success, data: property, error } = await createProperty(propertyData);

      if (!success || !property) {
        throw error || new Error('Failed to create property');
      }

      let nextDisplayOrder = 0;

      // Upload all cropped WebP images using reliable binary ArrayBuffer payload
      if (croppedImages.length > 0) {
        for (let i = 0; i < croppedImages.length; i++) {
          setUploadStatus(`Uploading photo ${i + 1} of ${croppedImages.length}...`);
          const photoItem = croppedImages[i];
          const img = photoItem.crop;

          const uploadPayload = img.base64
            ? { base64: img.base64, contentType: 'image/webp', fileExt: 'webp' }
            : { uri: img.uri, contentType: 'image/webp', fileExt: 'webp' };

          const { success: uploadSuccess, url: publicUrl, error: uploadErr } = await uploadPropertyImage(
            uploadPayload,
            property.id
          );

          if (uploadSuccess && publicUrl) {
            const isFeatured = i === 0;
            await addPropertyMedia(property.id, publicUrl, isFeatured, nextDisplayOrder++, {
              type: 'IMAGE',
              media_kind: 'PHOTO',
              room_category: photoItem.roomCategory ?? null,
            });
          } else {
            console.warn(`Failed to upload photo ${i + 1}:`, uploadErr);
          }
        }
      }

      // Upload walkthrough videos (Tier 2)
      if (walkthroughVideos.length > 0) {
        for (let i = 0; i < walkthroughVideos.length; i++) {
          const vid = walkthroughVideos[i];
          setUploadStatus(`Uploading walkthrough video ${i + 1} of ${walkthroughVideos.length}...`);
          const check = validatePropertyVideo(vid.mimeType, vid.sizeBytes, vid.durationSec);
          if (!check.valid) continue;

          const { success: vidOk, url: vidUrl, error: vidErr } = await uploadPropertyVideo({
            propertyId: property.id,
            body: vid.uri,
            mimeType: vid.mimeType,
            sizeBytes: vid.sizeBytes,
            durationSec: vid.durationSec,
          });
          if (vidOk && vidUrl) {
            await addPropertyMedia(property.id, vidUrl, false, nextDisplayOrder++, {
              type: 'VIDEO',
              media_kind: 'VIDEO',
              duration_sec: vid.durationSec ?? null,
              caption: vid.caption.trim() || 'Property Walkthrough',
            });
          } else {
            console.warn(`Failed to upload video ${i + 1}:`, vidErr);
          }
        }
      }

      // Upload 360° Panoramas (Tier 3A)
      if (panoramas.length > 0) {
        for (let i = 0; i < panoramas.length; i++) {
          const pano = panoramas[i];
          setUploadStatus(`Uploading 360° panorama ${i + 1} of ${panoramas.length}...`);
          const payload = pano.base64
            ? { base64: pano.base64, contentType: 'image/jpeg', fileExt: 'jpg' }
            : { uri: pano.uri, contentType: 'image/jpeg', fileExt: 'jpg' };
          const { success: panoOk, url: panoUrl, error: panoErr } = await uploadPropertyImage(
            payload,
            property.id
          );
          if (panoOk && panoUrl) {
            await addPropertyMedia(property.id, panoUrl, false, nextDisplayOrder++, {
              type: 'IMAGE',
              media_kind: 'PANORAMA_360',
              caption: pano.caption.trim() || '360° Panorama',
            });
          } else {
            console.warn(`Failed to upload panorama ${i + 1}:`, panoErr);
          }
        }
      }

      // Upload Architectural Floor Plan (Tier 3B)
      if (floorPlan) {
        setUploadStatus('Uploading architectural floor plan...');
        const fpPayload = floorPlan.base64
          ? { base64: floorPlan.base64, contentType: 'image/jpeg', fileExt: 'jpg' }
          : { uri: floorPlan.uri, contentType: 'image/jpeg', fileExt: 'jpg' };
        const { success: fpOk, url: fpUrl, error: fpErr } = await uploadPropertyImage(
          fpPayload,
          property.id
        );
        if (fpOk && fpUrl) {
          await addPropertyMedia(property.id, fpUrl, false, nextDisplayOrder++, {
            type: 'IMAGE',
            media_kind: 'FLOOR_PLAN',
            caption: 'Floor Plan',
          });
          await updateProperty(property.id, { floor_plan_url: fpUrl }, false);
        } else {
          console.warn('Failed to upload floor plan:', fpErr);
        }
      }

      if (isComplex) {
        Alert.alert(
          '🏢 Multi-Unit Complex Saved!',
          'Your complex record and building footprint have been saved. You can now manage individual unit inventory, pricing, and availability.',
          [
            {
              text: 'Manage Units Now ➔',
              onPress: () => {
                resetForm();
                router.push(('/complex/' + property.id) as any);
              },
            },
            {
              text: 'View My Properties',
              onPress: () => {
                resetForm();
                router.push('/(tabs)/properties');
              },
            },
          ]
        );
      } else {
        const successMsg =
          submitStatus === 'PENDING_APPROVAL'
            ? 'Property submitted for Admin approval! Once approved, it will be published live to buyers.'
            : 'Property saved as Draft in your properties list.';

        Alert.alert('Success', successMsg, [
          {
            text: 'View My Properties',
            onPress: () => {
              resetForm();
              router.push('/(tabs)/properties');
            },
          },
        ]);
      }
    } catch (err: any) {
      console.error(err);
      Alert.alert('Error', err.message || 'Something went wrong while submitting.');
    } finally {
      setIsLoading(false);
      setUploadStatus('');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: OWNER_COLORS.canvas }}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        <View style={styles.headerRow}>
          <Text style={styles.header}>Create Listing</Text>
          <Text style={styles.headerSubtitle}>Add your property details, specs & 4-tier media tour</Text>
        </View>

        {/* Basic Info */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Property Information</Text>

          <Text style={styles.label}>Title *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Modern 3 BHK High-Rise Apartment"
            placeholderTextColor="#94a3b8"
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
          />

          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>Property Type</Text>
              <TextInput
                style={styles.input}
                value={propertyType}
                onChangeText={setPropertyType}
                placeholder="Apartment, House, Villa"
                placeholderTextColor="#94a3b8"
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Listing Type</Text>
              <TextInput
                style={styles.input}
                value={listingType}
                onChangeText={setListingType}
                placeholder="Sale or Rent"
                placeholderTextColor="#94a3b8"
              />
            </View>
          </View>

          <Text style={styles.label}>Price (₹) *</Text>
          <TextInput
            style={styles.input}
            value={price}
            onChangeText={setPrice}
            placeholder={listingType.toLowerCase() === 'rent' ? '₹ Price per month (e.g. 75000)' : '₹ Total purchase price (e.g. 15000000)'}
            placeholderTextColor="#94a3b8"
            keyboardType="numeric"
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
          />

          {/* Interactive Mini-Map Preview Card */}
          <View style={styles.miniMapCard}>
            <View style={styles.miniMapHeaderRow}>
              <View style={styles.miniMapTitleGroup}>
                <Ionicons name="map" size={18} color={OWNER_COLORS.brandPrimary} />
                <Text style={styles.miniMapTitle}>Geographic Location</Text>
              </View>
              {latitude !== null && longitude !== null ? (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="shield-checkmark" size={13} color={OWNER_COLORS.brandPrimary} />
                  <Text style={styles.verifiedBadgeText}>GPS Precise</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.miniMapTactileCanvas}>
              {latitude !== null && longitude !== null ? (
                <View style={styles.coordsCardContent}>
                  <View style={styles.miniMapPinCircle}>
                    <Ionicons name="location-sharp" size={22} color="#ffffff" />
                  </View>
                  <View style={styles.coordsCardTextGroup}>
                    <Text style={styles.coordsDisplayTitle}>
                      📍 {Math.abs(latitude).toFixed(4)}° {latitude >= 0 ? 'N' : 'S'}, {Math.abs(longitude).toFixed(4)}° {longitude >= 0 ? 'E' : 'W'}
                    </Text>
                    <Text style={styles.coordsDisplaySubtitle} numberOfLines={1}>
                      {address.trim() || 'Custom Pinned Coordinates'}
                    </Text>
                  </View>
                </View>
              ) : isGeocoding ? (
                <View style={styles.miniMapResolvingBox}>
                  <ActivityIndicator size="small" color={OWNER_COLORS.brandPrimary} />
                  <Text style={styles.miniMapResolvingText}>Locating on 3D Mapbox...</Text>
                </View>
              ) : (
                <View style={styles.coordsCardEmpty}>
                  <Ionicons name="navigate-circle-outline" size={26} color={OWNER_COLORS.inkSubtle} />
                  <Text style={styles.coordsCardEmptyText}>
                    No pin placed yet. Tap below to adjust pin and outline footprint on 3D Mapbox.
                  </Text>
                </View>
              )}

              {footprintPolygon && footprintPolygon.length >= 3 && (
                <View style={styles.footprintSummaryBadge}>
                  <Ionicons name="crop" size={13} color={OWNER_COLORS.brandPrimary} />
                  <Text style={styles.footprintSummaryBadgeText}>
                    Building Footprint: {footprintPolygon.length} corners calibrated
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              style={styles.adjustPinButton}
              onPress={() => {
                try {
                  Vibration.vibrate(10);
                } catch (e) {}
                setIsMapModalVisible(true);
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="pin" size={16} color={OWNER_COLORS.brandPrimary} />
              <Text style={styles.adjustPinButtonText}>
                {latitude !== null && longitude !== null
                  ? '📍 Adjust Pin on Map'
                  : '📍 Pin Location on Map'}
              </Text>
            </TouchableOpacity>
          </View>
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
              />
            </View>
          </View>

          <Text style={styles.label}>Vastu Facing</Text>
          <View style={styles.optionChipsRow}>
            {FACING_OPTIONS.map((opt) => {
              const selected = facing === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[styles.optionChip, selected && styles.optionChipActive]}
                  onPress={() => setFacing(selected ? '' : opt)}
                >
                  <Text style={[styles.optionChipText, selected && styles.optionChipTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Possession Status</Text>
          <View style={styles.optionChipsRow}>
            {POSSESSION_OPTIONS.map((opt) => {
              const selected = possessionStatus === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[styles.optionChip, selected && styles.optionChipActive]}
                  onPress={() => setPossessionStatus(selected ? '' : opt)}
                >
                  <Text style={[styles.optionChipText, selected && styles.optionChipTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Multi-Unit Building / Tower Section */}
        <View style={styles.sectionCard}>
          <View style={styles.complexToggleRow}>
            <View style={styles.complexToggleIconCircle}>
              <Ionicons name="business" size={22} color={OWNER_COLORS.brandPrimary} />
            </View>
            <View style={styles.complexToggleTextGroup}>
              <Text style={styles.complexToggleTitle}>Multi-Unit Building / Tower</Text>
              <Text style={styles.complexToggleSubtitle}>
                Residential tower, condominium, or apartment complex with multiple units
              </Text>
            </View>
            <Switch
              value={isComplex}
              onValueChange={(val) => {
                try {
                  Vibration.vibrate(10);
                } catch (e) {}
                setIsComplex(val);
                if (val && !complexName && title) {
                  setComplexName(title);
                }
              }}
              trackColor={{ false: OWNER_COLORS.borderHairline, true: OWNER_COLORS.brandBorder }}
              thumbColor={isComplex ? OWNER_COLORS.brandPrimary : OWNER_COLORS.inkSubtle}
            />
          </View>

          {isComplex && (
            <View style={styles.complexExpandedContainer}>
              <View style={styles.complexDivider} />

              <Text style={styles.label}>Tower / Complex Name *</Text>
              <TextInput
                style={styles.input}
                value={complexName}
                onChangeText={setComplexName}
                placeholder="e.g. Skyline Residences Tower B"
                placeholderTextColor={OWNER_COLORS.inkSubtle}
              />

              <View style={styles.row}>
                <View style={styles.col}>
                  <Text style={styles.label}>Total Planned Units</Text>
                  <TextInput
                    style={styles.input}
                    value={totalUnits}
                    onChangeText={setTotalUnits}
                    placeholder="e.g. 48"
                    placeholderTextColor={OWNER_COLORS.inkSubtle}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Total Floors</Text>
                  <TextInput
                    style={styles.input}
                    value={floorCount}
                    onChangeText={setFloorCount}
                    placeholder="e.g. 18"
                    placeholderTextColor={OWNER_COLORS.inkSubtle}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* Footprint Summary Badge */}
              <View style={styles.footprintStatusBox}>
                <Ionicons
                  name={footprintPolygon && footprintPolygon.length >= 3 ? 'checkmark-circle' : 'information-circle'}
                  size={18}
                  color={footprintPolygon && footprintPolygon.length >= 3 ? OWNER_COLORS.brandPrimary : OWNER_COLORS.luxuryAccent}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.footprintStatusTitle}>
                    {footprintPolygon && footprintPolygon.length >= 3
                      ? `Building Footprint Calibrated (${footprintPolygon.length} corners)`
                      : 'Building Footprint Polygon'}
                  </Text>
                  <Text style={styles.footprintStatusDesc}>
                    {footprintPolygon && footprintPolygon.length >= 3
                      ? 'Perimeter polygon recorded for 3D extrusion on Mapbox.'
                      : 'Tap "Adjust Pin on Map" above to outline the 4 corners of the building footprint.'}
                  </Text>
                </View>
              </View>

              {/* Explanatory Bronze Alert Card */}
              <View style={styles.complexExplainerCard}>
                <Ionicons name="layers-outline" size={20} color={OWNER_COLORS.luxuryAccent} />
                <Text style={styles.complexExplainerText}>
                  You can add individual unit floor plans, pricing, and availability after saving this complex.
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Photos Section */}
        <View style={styles.sectionCard}>
          <View style={styles.photoHeaderRow}>
            <View>
              <Text style={styles.sectionTitle}>Property Photos</Text>
              <Text style={styles.photoSubtitle}>
                Up to 6 photos · 4:3 Aspect Ratio · Tag room categories
              </Text>
            </View>
            <Text style={styles.photoCountText}>{croppedImages.length} / 6</Text>
          </View>

          {croppedImages.length < 6 && (
            <TouchableOpacity style={styles.pickButton} onPress={pickImages}>
              <Ionicons name="images-outline" size={22} color={OWNER_COLORS.brandPrimary} />
              <Text style={styles.pickButtonText}>
                {croppedImages.length === 0 ? 'Select Photos (1 to 6)' : 'Add More Photos'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Photo Gallery with Cover badge, Room Tag chips, and reordering */}
          {croppedImages.length > 0 && (
            <View style={styles.galleryList}>
              {croppedImages.map((photoItem, index) => {
                const isCover = index === 0;
                return (
                  <View key={index} style={styles.photoCard}>
                    <Image source={{ uri: photoItem.crop.uri }} style={styles.photoCardImg} />

                    {/* Cover Photo Badge */}
                    {isCover ? (
                      <View style={styles.coverBadge}>
                        <Ionicons name="star" size={11} color="#fff" />
                        <Text style={styles.coverBadgeText}>Cover Photo</Text>
                      </View>
                    ) : (
                      <TouchableOpacity style={styles.makeCoverBtn} onPress={() => setAsCover(index)}>
                        <Text style={styles.makeCoverBtnText}>Set Cover</Text>
                      </TouchableOpacity>
                    )}

                    {/* Delete Button */}
                    <TouchableOpacity style={styles.deletePhotoBtn} onPress={() => removeImage(index)}>
                      <Ionicons name="close" size={14} color="#fff" />
                    </TouchableOpacity>

                    {/* Compact Room Category Tags */}
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.roomTagsRow}
                    >
                      {ROOM_CATEGORIES.map((cat) => {
                        const active = photoItem.roomCategory === cat;
                        return (
                          <TouchableOpacity
                            key={cat}
                            style={[styles.roomTagChip, active && styles.roomTagChipActive]}
                            onPress={() => updatePhotoRoomCategory(index, cat)}
                          >
                            <Text style={[styles.roomTagText, active && styles.roomTagTextActive]}>
                              {cat}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {/* Reordering Controls */}
                    <View style={styles.reorderBar}>
                      <TouchableOpacity
                        style={[styles.reorderBtn, index === 0 && styles.reorderBtnDisabled]}
                        onPress={() => moveImage(index, 'left')}
                        disabled={index === 0}
                      >
                        <Ionicons name="chevron-back" size={16} color={index === 0 ? OWNER_COLORS.inkSubtle : OWNER_COLORS.inkPrimary} />
                      </TouchableOpacity>

                      <Text style={styles.reorderIndex}>#{index + 1}</Text>

                      <TouchableOpacity
                        style={[
                          styles.reorderBtn,
                          index === croppedImages.length - 1 && styles.reorderBtnDisabled,
                        ]}
                        onPress={() => moveImage(index, 'right')}
                        disabled={index === croppedImages.length - 1}
                      >
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={index === croppedImages.length - 1 ? OWNER_COLORS.inkSubtle : OWNER_COLORS.inkPrimary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* 4-Tier Media Studio: Video Walkthrough, 360° Panoramas, Floor Plan & External 3D Embed */}
        <PropertyMediaUploader
          videos={walkthroughVideos}
          onAddVideo={(item) => setWalkthroughVideos((prev) => [...prev, item].slice(0, 3))}
          onRemoveVideo={(key) => setWalkthroughVideos((prev) => prev.filter((v) => v.key !== key))}
          onUpdateVideoCaption={(key, caption) =>
            setWalkthroughVideos((prev) =>
              prev.map((v) => (v.key === key ? { ...v, caption } : v))
            )
          }
          panoramas={panoramas}
          onAddPanorama={(item) => setPanoramas((prev) => [...prev, item].slice(0, 4))}
          onRemovePanorama={(key) => setPanoramas((prev) => prev.filter((p) => p.key !== key))}
          onUpdatePanoramaCaption={(key, caption) =>
            setPanoramas((prev) =>
              prev.map((p) => (p.key === key ? { ...p, caption } : p))
            )
          }
          floorPlan={floorPlan}
          onSetFloorPlan={(item) => {
            setFloorPlan(item);
            setFloorPlanError(false);
          }}
          onRemoveFloorPlan={() => setFloorPlan(null)}
          floorPlanRequired={true}
          floorPlanMissingError={floorPlanError}
          virtualTourUrl={virtualTourUrl}
          onChangeVirtualTourUrl={setVirtualTourUrl}
          disabled={isLoading}
        />

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          {isLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={OWNER_COLORS.brandPrimary} />
              <Text style={styles.loadingStatusText}>{uploadStatus}</Text>
            </View>
          ) : (
            <View style={styles.actionButtonsRow}>
              <TouchableOpacity
                style={styles.draftButton}
                onPress={() => handleSubmit('DRAFT')}
              >
                <Ionicons name="bookmark-outline" size={18} color={OWNER_COLORS.inkSecondary} />
                <Text style={styles.draftButtonText}>Save as Draft</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.publishButton}
                onPress={() => handleSubmit('PENDING_APPROVAL')}
              >
                <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
                <Text style={styles.publishButtonText}>Publish Listing</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Interactive 4:3 Multi-Image Cropper Modal */}
      <ImageCropperModal
        visible={isCropperVisible}
        images={pendingRawImages}
        onCancel={() => {
          setIsCropperVisible(false);
          setPendingRawImages([]);
        }}
        onComplete={handleCropperComplete}
      />

      {/* iOS-Grade Mapbox Pin-Dropper & Footprint Selector Modal */}
      <OwnerMapPinPickerModal
        visible={isMapModalVisible}
        onClose={() => setIsMapModalVisible(false)}
        onConfirm={(result) => {
          setLatitude(result.latitude);
          setLongitude(result.longitude);
          if (result.footprint) {
            setFootprintPolygon(result.footprint);
          }
        }}
        initialLatitude={latitude}
        initialLongitude={longitude}
        initialFootprint={footprintPolygon}
        address={address}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: OWNER_COLORS.canvas,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  headerRow: {
    marginBottom: 16,
  },
  header: {
    fontSize: 24,
    fontWeight: '800',
    color: OWNER_COLORS.inkPrimary,
  },
  headerSubtitle: {
    fontSize: 13,
    color: OWNER_COLORS.inkMuted,
    marginTop: 2,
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
    marginBottom: 12,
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
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  optionChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
  },
  optionChipActive: {
    backgroundColor: OWNER_COLORS.brandPrimary,
    borderColor: OWNER_COLORS.brandPrimary,
  },
  optionChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: OWNER_COLORS.inkSecondary,
  },
  optionChipTextActive: {
    color: OWNER_COLORS.brandForeground,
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
  deletePhotoBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: OWNER_COLORS.danger,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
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
    padding: 4,
    borderRadius: 4,
  },
  reorderBtnDisabled: {
    opacity: 0.3,
  },
  reorderIndex: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.inkMuted,
  },
  buttonContainer: {
    marginTop: 8,
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadingStatusText: {
    fontSize: 13,
    color: OWNER_COLORS.inkMuted,
    fontWeight: '500',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  draftButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.surface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 6,
  },
  draftButtonText: {
    color: OWNER_COLORS.inkSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  publishButton: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.brandPrimary,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 6,
    shadowColor: OWNER_COLORS.brandPrimary,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 2,
  },
  publishButtonText: {
    color: OWNER_COLORS.brandForeground,
    fontSize: 14,
    fontWeight: '700',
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
  miniMapCard: {
    backgroundColor: OWNER_COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    padding: 14,
    marginTop: 12,
    shadowColor: OWNER_COLORS.inkPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  miniMapHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  miniMapTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniMapTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  miniMapTactileCanvas: {
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    padding: 12,
    marginBottom: 12,
  },
  coordsCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  miniMapPinCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: OWNER_COLORS.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: OWNER_COLORS.brandPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  coordsCardTextGroup: {
    flex: 1,
  },
  coordsDisplayTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  coordsDisplaySubtitle: {
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
    marginTop: 2,
  },
  miniMapResolvingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  miniMapResolvingText: {
    fontSize: 13,
    color: OWNER_COLORS.brandPrimary,
    fontWeight: '600',
  },
  coordsCardEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  coordsCardEmptyText: {
    flex: 1,
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
    lineHeight: 16,
  },
  footprintSummaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 5,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  footprintSummaryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  adjustPinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    borderWidth: 1.5,
    borderColor: OWNER_COLORS.brandBorder,
    borderRadius: 10,
    paddingVertical: 10,
    gap: 6,
  },
  adjustPinButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  complexToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  complexToggleIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: OWNER_COLORS.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  complexToggleTextGroup: {
    flex: 1,
    paddingRight: 8,
  },
  complexToggleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  complexToggleSubtitle: {
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
    marginTop: 1,
  },
  complexExpandedContainer: {
    marginTop: 12,
  },
  complexDivider: {
    height: 1,
    backgroundColor: OWNER_COLORS.borderHairline,
    marginBottom: 12,
  },
  footprintStatusBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    borderRadius: 10,
    padding: 12,
    gap: 10,
    marginTop: 4,
    marginBottom: 12,
  },
  footprintStatusTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
  },
  footprintStatusDesc: {
    fontSize: 12,
    color: OWNER_COLORS.inkMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  complexExplainerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  complexExplainerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: OWNER_COLORS.luxuryAccent,
    lineHeight: 16,
  },
});
