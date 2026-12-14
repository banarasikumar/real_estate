import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FlatList } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatINRCompact, formatINRFull } from '../utils/currency';
import { formatCompactPinPrice } from '../utils/mapGeometry';
import {
  ClusteredMarker,
  MultiUnitBuildingMarker,
  SingleUnitMarker,
} from '../utils/markerClustering';
import {
  getEnrichedPropertyDetails,
  hasPropertyVideoTour,
  isPropertyReraVerified,
} from '../types/propertyDetails';
import { useAppTheme } from '../theme/ThemeProvider';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
export const CARD_WIDTH = Math.min(SCREEN_WIDTH - 28, 392);
export const CARD_SPACING = 10;
export const SIDE_INSET = Math.max(10, (SCREEN_WIDTH - CARD_WIDTH) / 2);
const PHOTO_HEIGHT = 196;

const FALLBACK_PHOTOS = [
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80',
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80',
];

export interface CarouselProperty {
  id: string;
  title: string;
  price: number;
  prop_type?: string;
  list_type?: string;
  bedrooms?: number;
  bathrooms?: number;
  area_sqft?: number;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  property_media?: { url: string }[];
  isVerified?: boolean;
}

export interface MobilePropertyCardCarouselProps {
  markers: ClusteredMarker[];
  selectedMarkerId: string | null;
  listType?: 'SALE' | 'RENT' | string;
  onSnapToMarker: (marker: ClusteredMarker) => void;
  onOpenProperty: (property: any) => void;
  onOpenBuilding: (building: MultiUnitBuildingMarker) => void;
  onCheckAvailability?: (property: any) => void;
  onToggleSaved: (id: string) => void;
  onLongPressSaved?: (id: string) => void;
  isPropertySaved: (id: string) => boolean;
}

export function formatPricePill(price: number): string {
  if (!price && price !== 0) return '₹--';
  if (price >= 10000000) {
    const cr = price / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr`;
  }
  if (price >= 100000) {
    const l = price / 100000;
    return `₹${l % 1 === 0 ? l.toFixed(0) : l.toFixed(1)} L`;
  }
  if (price >= 1000) {
    return `₹${(price / 1000).toFixed(0)}k`;
  }
  return `₹${price.toLocaleString('en-IN')}`;
}

function collectMarkerPhotos(marker: ClusteredMarker): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  const pushUrl = (u: any) => {
    if (typeof u === 'string' && u.trim().length > 0 && !seen.has(u)) {
      seen.add(u);
      urls.push(u);
    }
  };

  if (marker.type === 'multi') {
    pushUrl(marker.featuredPhoto);
    for (const unit of marker.units || []) {
      if (Array.isArray(unit?.property_media)) {
        unit.property_media.forEach((m: any) => pushUrl(m?.url));
      }
      if (Array.isArray(unit?.images)) {
        unit.images.forEach((u: any) => pushUrl(u));
      }
      if (Array.isArray(unit?.photos)) {
        unit.photos.forEach((u: any) => pushUrl(u));
      }
      pushUrl(unit?.thumbnailUrl);
      pushUrl(unit?.imageUrl);
      if (urls.length >= 5) break;
    }
  } else {
    const raw = marker.rawProperty || marker;
    if (Array.isArray(marker.property_media)) {
      marker.property_media.forEach((m: any) => pushUrl(m?.url));
    }
    if (Array.isArray(raw?.property_media)) {
      raw.property_media.forEach((m: any) => pushUrl(m?.url));
    }
    if (Array.isArray(raw?.images)) {
      raw.images.forEach((u: any) => pushUrl(u));
    }
    if (Array.isArray(raw?.photos)) {
      raw.photos.forEach((u: any) => pushUrl(u));
    }
    pushUrl(raw?.thumbnailUrl);
    pushUrl(raw?.imageUrl);
  }

  for (let i = 0; urls.length < 5 && i < FALLBACK_PHOTOS.length; i++) {
    pushUrl(FALLBACK_PHOTOS[i]);
  }

  return urls.slice(0, 5);
}

interface UnitTierPill {
  key: string;
  label: string;
  priceLabel: string;
  representativeUnit: any;
}

function buildUnitTiers(units: any[]): UnitTierPill[] {
  if (!Array.isArray(units) || units.length === 0) return [];

  const groups = new Map<number, { minPrice: number; rep: any }>();
  for (const unit of units) {
    const beds =
      typeof unit?.bedrooms === 'number' && !Number.isNaN(unit.bedrooms)
        ? Math.max(0, Math.round(unit.bedrooms))
        : 1;
    const price = Number(unit?.price) || 0;
    const existing = groups.get(beds);
    if (!existing || (price > 0 && (existing.minPrice <= 0 || price < existing.minPrice))) {
      groups.set(beds, { minPrice: price, rep: unit });
    }
  }

  return Array.from(groups.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([beds, info]) => ({
      key: `tier-${beds}`,
      label: beds === 0 ? 'Studio' : `${beds} bd`,
      priceLabel: `${formatCompactPinPrice(info.minPrice)}+`,
      representativeUnit: info.rep,
    }));
}

function formatPropertyTypeLabel(propType?: string, listType?: string): string {
  const raw = (propType || 'Property').toString().replace(/_/g, ' ').toLowerCase();
  const capitalized = raw.charAt(0).toUpperCase() + raw.slice(1);
  return `${capitalized} ${listType === 'RENT' ? 'for rent' : 'for sale'}`;
}

interface MarkerPreviewCardProps {
  marker: ClusteredMarker;
  listType: string;
  isSaved: boolean;
  onOpenProperty: (property: any) => void;
  onOpenBuilding: (building: MultiUnitBuildingMarker) => void;
  onCheckAvailability?: (property: any) => void;
  onToggleSaved: (id: string) => void;
  onLongPressSaved?: (id: string) => void;
}

const MarkerPreviewCard = React.memo<MarkerPreviewCardProps>(
  ({
    marker,
    listType,
    isSaved,
    onOpenProperty,
    onOpenBuilding,
    onCheckAvailability,
    onToggleSaved,
    onLongPressSaved,
  }) => {
    const { colors, shadows } = useAppTheme();
    const [activePhotoIndex, setActivePhotoIndex] = useState(0);
    const activePhotoIndexRef = useRef(0);
    const photoScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const isSwipingPhotosRef = useRef(false);
    const swipeResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const photos = useMemo(() => collectMarkerPhotos(marker), [marker]);

    useEffect(() => {
      activePhotoIndexRef.current = 0;
      setActivePhotoIndex(0);
      photoScrollRef.current?.scrollTo({ x: 0, animated: false });
    }, [marker.id]);

    useEffect(() => {
      return () => {
        if (swipeResetTimerRef.current) {
          clearTimeout(swipeResetTimerRef.current);
        }
      };
    }, []);

    const effectiveListType = marker.list_type || listType || 'RENT';
    const isRent = effectiveListType === 'RENT';
    const isMulti = marker.type === 'multi';

    const saveTargetId = isMulti
      ? String((marker as MultiUnitBuildingMarker).units?.[0]?.id || marker.id)
      : String(marker.id);

    const primaryUnit = isMulti
      ? (marker as MultiUnitBuildingMarker).units?.[0] || {
          id: marker.id,
          title: (marker as MultiUnitBuildingMarker).buildingName,
          address: (marker as MultiUnitBuildingMarker).address,
          price: (marker as MultiUnitBuildingMarker).startingPrice,
          list_type: effectiveListType,
          latitude: marker.latitude,
          longitude: marker.longitude,
          property_media: (marker as MultiUnitBuildingMarker).featuredPhoto
            ? [{ url: (marker as MultiUnitBuildingMarker).featuredPhoto }]
            : [],
        }
      : (marker as SingleUnitMarker).rawProperty || marker;

    const hasVideo = useMemo(() => hasPropertyVideoTour(primaryUnit), [primaryUnit]);
    const isRera = useMemo(() => isPropertyReraVerified(primaryUnit), [primaryUnit]);

    const badgeText = useMemo(() => {
      if (isMulti) {
        const b = marker as MultiUnitBuildingMarker;
        const firstUnit = b.units?.[0];
        if (firstUnit?.specialOffer) return String(firstUnit.specialOffer);
        if (firstUnit?.badge) return String(firstUnit.badge);
        return b.isVerified ? 'Verified' : isRent ? 'For rent' : 'For sale';
      }
      const s = marker as SingleUnitMarker;
      const raw = s.rawProperty;
      if (raw?.specialOffer) return String(raw.specialOffer);
      if (raw?.badge) return String(raw.badge);
      if (s.isNew) return 'New';
      if (s.isVerified) return 'Verified';
      return isRent ? 'For rent' : 'For sale';
    }, [marker, isMulti, isRent]);

    const unitTiers = useMemo(
      () => (isMulti ? buildUnitTiers((marker as MultiUnitBuildingMarker).units) : []),
      [isMulti, marker]
    );

    const handlePhotoScroll = useCallback(
      (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = e.nativeEvent.contentOffset.x;
        const index = Math.round(offsetX / CARD_WIDTH);
        if (index >= 0 && index < photos.length && index !== activePhotoIndexRef.current) {
          activePhotoIndexRef.current = index;
          setActivePhotoIndex(index);
        }
      },
      [photos.length]
    );

    const handlePhotoScrollBegin = useCallback(() => {
      if (swipeResetTimerRef.current) {
        clearTimeout(swipeResetTimerRef.current);
        swipeResetTimerRef.current = null;
      }
      isSwipingPhotosRef.current = true;
    }, []);

    const handlePhotoScrollEnd = useCallback(() => {
      if (swipeResetTimerRef.current) {
        clearTimeout(swipeResetTimerRef.current);
      }
      swipeResetTimerRef.current = setTimeout(() => {
        isSwipingPhotosRef.current = false;
        swipeResetTimerRef.current = null;
      }, 120);
    }, []);

    const handlePhotoMomentumEnd = useCallback(() => {
      if (swipeResetTimerRef.current) {
        clearTimeout(swipeResetTimerRef.current);
        swipeResetTimerRef.current = null;
      }
      isSwipingPhotosRef.current = false;
    }, []);

    const handlePrimaryCardPress = useCallback(() => {
      if (isSwipingPhotosRef.current) return;
      triggerSelectionHaptic();
      if (isMulti) {
        onOpenBuilding(marker as MultiUnitBuildingMarker);
      } else {
        onOpenProperty(primaryUnit);
      }
    }, [isMulti, marker, primaryUnit, onOpenBuilding, onOpenProperty]);

    const handleHeartPress = useCallback(
      (e: any) => {
        e?.stopPropagation?.();
        triggerSelectionHaptic();
        onToggleSaved(saveTargetId);
      },
      [saveTargetId, onToggleSaved]
    );

    const handleHeartLongPress = useCallback(
      (e: any) => {
        if (!onLongPressSaved) return;
        e?.stopPropagation?.();
        triggerSelectionHaptic();
        onLongPressSaved(saveTargetId);
      },
      [saveTargetId, onLongPressSaved]
    );

    const handleCallPress = useCallback(() => {
      triggerSelectionHaptic();
      const rawPhone =
        primaryUnit?.phone || getEnrichedPropertyDetails(primaryUnit).agent.phone;
      const dialable = String(rawPhone).replace(/[^\d+]/g, '');
      Linking.openURL(`tel:${dialable}`).catch(() => {
        Alert.alert('Call Advisor', `Direct line: ${rawPhone}`);
      });
    }, [primaryUnit]);

    const handleAvailabilityPress = useCallback(() => {
      triggerSelectionHaptic();
      if (onCheckAvailability) {
        onCheckAvailability(primaryUnit);
      } else if (isMulti) {
        onOpenBuilding(marker as MultiUnitBuildingMarker);
      } else {
        onOpenProperty(primaryUnit);
      }
    }, [onCheckAvailability, primaryUnit, isMulti, marker, onOpenBuilding, onOpenProperty]);

    const handleOverflowMenuPress = useCallback(() => {
      triggerSelectionHaptic();
      const title = isMulti
        ? (marker as MultiUnitBuildingMarker).buildingName
        : (marker as SingleUnitMarker).title || 'Property Listing';
      const priceStr = isMulti
        ? isRent
          ? `₹${Math.round((marker as MultiUnitBuildingMarker).startingPrice).toLocaleString('en-IN')}+/mo`
          : `${formatINRCompact((marker as MultiUnitBuildingMarker).startingPrice)}+`
        : isRent
          ? formatINRFull((marker as SingleUnitMarker).price, 'RENT')
          : formatINRCompact((marker as SingleUnitMarker).price, 'SALE');

      Alert.alert(title, priceStr, [
        {
          text: isMulti ? 'View all units' : 'View details',
          onPress: () => {
            if (isMulti) {
              onOpenBuilding(marker as MultiUnitBuildingMarker);
            } else {
              onOpenProperty(primaryUnit);
            }
          },
        },
        {
          text: isSaved ? 'Remove from saved' : 'Save listing',
          onPress: () => onToggleSaved(saveTargetId),
        },
        {
          text: 'Share listing',
          onPress: () => {
            const addr = marker.address ? ` • ${marker.address}` : '';
            void Share.share({
              message: `${title} (${priceStr})${addr}`,
            }).catch(() => {});
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }, [
      isMulti,
      marker,
      isRent,
      isSaved,
      primaryUnit,
      saveTargetId,
      onOpenBuilding,
      onOpenProperty,
      onToggleSaved,
    ]);

    const singlePriceLabel = useMemo(() => {
      if (isMulti) return '';
      const s = marker as SingleUnitMarker;
      return isRent
        ? formatINRFull(s.price, 'RENT')
        : formatINRCompact(s.price, 'SALE');
    }, [isMulti, marker, isRent]);

    const multiPriceLabel = useMemo(() => {
      if (!isMulti) return '';
      const m = marker as MultiUnitBuildingMarker;
      return isRent
        ? `₹${Math.round(m.startingPrice).toLocaleString('en-IN')}+`
        : `${formatINRCompact(m.startingPrice, 'SALE')}+`;
    }, [isMulti, marker, isRent]);

    return (
      <View
        style={[
          styles.cardContainer,
          {
            backgroundColor: colors.surface,
            borderColor: colors.borderHairline,
          },
          shadows.floating,
        ]}
      >
        {/* 1. Large Swipeable Photo Header */}
        <View style={[styles.cardImageContainer, { backgroundColor: colors.executiveBg }]}>
          <ScrollView
            ref={photoScrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handlePhotoScroll}
            onScrollBeginDrag={handlePhotoScrollBegin}
            onScrollEndDrag={handlePhotoScrollEnd}
            onMomentumScrollEnd={handlePhotoMomentumEnd}
            scrollEventThrottle={16}
            decelerationRate="fast"
            snapToInterval={CARD_WIDTH}
            directionalLockEnabled={true}
            nestedScrollEnabled={true}
          >
            {photos.map((photoUrl, idx) => (
              <Pressable
                key={`photo-${marker.id}-${idx}`}
                onPress={handlePrimaryCardPress}
                style={({ pressed }) => [
                  styles.photoSlide,
                  pressed && styles.photoSlidePressed,
                ]}
              >
                <Image
                  source={{ uri: photoUrl }}
                  style={styles.cardImage}
                  resizeMode="cover"
                />
              </Pressable>
            ))}
          </ScrollView>

          {/* Top-Left Contextual Pill Badge */}
          <View
            style={[
              styles.topLeftBadge,
              { backgroundColor: colors.glassDark, borderColor: colors.glassDarkBorder },
            ]}
            pointerEvents="none"
          >
            <Text style={styles.topLeftBadgeText} numberOfLines={1}>
              {badgeText}
            </Text>
          </View>

          {/* Bottom-Left Native Video Micro-Pill */}
          {hasVideo && (
            <View
              style={[
                styles.videoMicroBadge,
                { backgroundColor: colors.glassDark, borderColor: colors.glassDarkBorder },
              ]}
              pointerEvents="none"
            >
              <Ionicons name="play" size={10} color="#FFFFFF" style={{ marginRight: 3 }} />
              <Text style={styles.videoMicroText}>Video</Text>
            </View>
          )}

          {/* Top-Right Clean Heart Icon */}
          <TouchableOpacity
            style={styles.heartButton}
            onPress={handleHeartPress}
            onLongPress={onLongPressSaved ? handleHeartLongPress : undefined}
            delayLongPress={300}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? 'Remove from saved' : 'Save property'}
          >
            <Ionicons
              name={isSaved ? 'heart' : 'heart-outline'}
              size={25}
              color={isSaved ? colors.heartActive : '#FFFFFF'}
              style={styles.heartShadow}
            />
          </TouchableOpacity>

          {/* Bottom Centered Pagination Dots */}
          <View style={styles.dotsContainer} pointerEvents="none">
            {photos.map((_, idx) => (
              <View
                key={`dot-${idx}`}
                style={[styles.dot, activePhotoIndex === idx && styles.dotActive]}
              />
            ))}
          </View>
        </View>

        {/* 2. Card Body */}
        {isMulti ? (
          <View style={styles.cardDetails}>
            <Pressable
              onPress={handlePrimaryCardPress}
              style={({ pressed }) => (pressed ? styles.bodyPressed : undefined)}
            >
              {/* Starting Price + Caption + RERA + Overflow Menu */}
              <View style={styles.priceRow}>
                <View style={styles.priceLeftGroup}>
                  <Text style={[styles.priceValue, { color: colors.inkPrimary }]} numberOfLines={1}>
                    {multiPriceLabel}
                  </Text>
                  <Text style={[styles.priceCaption, { color: colors.inkSecondary }]} numberOfLines={1}>
                    {isRent ? 'Fees may apply' : `${(marker as MultiUnitBuildingMarker).unitsCount} units available`}
                  </Text>
                  {isRera && (
                    <View
                      style={[
                        styles.reraMicroPill,
                        { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
                      ]}
                    >
                      <Text style={[styles.reraMicroText, { color: colors.success }]}>RERA</Text>
                    </View>
                  )}
                </View>

                <TouchableOpacity
                  onPress={handleOverflowMenuPress}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  activeOpacity={0.7}
                  style={styles.overflowButton}
                  accessibilityRole="button"
                  accessibilityLabel="More listing options"
                >
                  <Ionicons name="ellipsis-horizontal" size={20} color={colors.brandPrimary} />
                </TouchableOpacity>
              </View>

              {/* Building Name / Location */}
              <Text style={[styles.buildingTitleText, { color: colors.inkPrimary }]} numberOfLines={1}>
                {(marker as MultiUnitBuildingMarker).buildingName}
              </Text>
            </Pressable>

            {/* Horizontal Scrollable BHK / Unit Tier Pills */}
            {unitTiers.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled={true}
                contentContainerStyle={styles.unitPillsContent}
                style={styles.unitPillsScroll}
              >
                {unitTiers.map((tier) => (
                  <TouchableOpacity
                    key={tier.key}
                    style={[styles.unitTierPill, { backgroundColor: colors.surfaceSubtle }]}
                    activeOpacity={0.8}
                    onPress={() => {
                      triggerSelectionHaptic();
                      onOpenProperty(tier.representativeUnit);
                    }}
                  >
                    <Text style={[styles.unitTierPrice, { color: colors.inkPrimary }]}>
                      {tier.priceLabel}{' '}
                    </Text>
                    <Text style={[styles.unitTierLabel, { color: colors.inkSecondary }]}>
                      {tier.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Highlight Line */}
            <Pressable
              onPress={handlePrimaryCardPress}
              style={({ pressed }) => [
                styles.highlightRow,
                pressed && styles.bodyPressed,
              ]}
            >
              <Ionicons
                name="business-outline"
                size={14}
                color={colors.inkPrimary}
                style={{ marginRight: 5 }}
              />
              <Text style={styles.highlightText} numberOfLines={1}>
                <Text style={[styles.highlightBold, { color: colors.inkPrimary }]}>
                  {(marker as MultiUnitBuildingMarker).isVerified ? 'Verified' : 'Multi-Unit'}
                </Text>
                <Text style={[styles.highlightMuted, { color: colors.inkSecondary }]}>
                  {` · ${(marker as MultiUnitBuildingMarker).unitsCount} units available`}
                </Text>
              </Text>
            </Pressable>

            {/* Action Row: Call + Adriatic Atelier CTA */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[
                  styles.callButton,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline },
                ]}
                onPress={handleCallPress}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Call property advisor"
              >
                <Ionicons name="call" size={18} color={colors.inkPrimary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.availabilityButton, { backgroundColor: colors.brandPrimary }]}
                onPress={handleAvailabilityPress}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel={isRent ? 'Check availability' : 'Contact advisor'}
              >
                <Text style={[styles.availabilityButtonText, { color: colors.brandForeground }]}>
                  {isRent ? 'Check availability' : 'Contact advisor'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={handlePrimaryCardPress}
            style={({ pressed }) => [
              styles.cardDetails,
              pressed && styles.bodyPressed,
            ]}
          >
            {/* Single-Unit Price Row + RERA + Overflow Menu */}
            <View style={styles.priceRow}>
              <View style={styles.priceLeftGroup}>
                <Text style={[styles.priceValue, { color: colors.inkPrimary }]} numberOfLines={1}>
                  {singlePriceLabel}
                </Text>
                <Text style={[styles.priceCaption, { color: colors.inkSecondary }]} numberOfLines={1}>
                  {isRent ? 'Total monthly price' : (marker as SingleUnitMarker).isVerified ? 'Verified listing' : 'Listing price'}
                </Text>
                {isRera && (
                  <View
                    style={[
                      styles.reraMicroPill,
                      { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
                    ]}
                  >
                    <Text style={[styles.reraMicroText, { color: colors.success }]}>RERA</Text>
                  </View>
                )}
              </View>

              <TouchableOpacity
                onPress={(e) => {
                  e?.stopPropagation?.();
                  handleOverflowMenuPress();
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                activeOpacity={0.7}
                style={styles.overflowButton}
                accessibilityRole="button"
                accessibilityLabel="More listing options"
              >
                <Ionicons name="ellipsis-horizontal" size={20} color={colors.brandPrimary} />
              </TouchableOpacity>
            </View>

            {/* Bold Inline Pipe-Separated Specs */}
            <Text style={[styles.specsLine, { color: colors.inkPrimary }]} numberOfLines={1}>
              {(marker as SingleUnitMarker).bedrooms !== undefined &&
              (marker as SingleUnitMarker).bedrooms !== null ? (
                <>
                  <Text style={[styles.specsBold, { color: colors.inkPrimary }]}>
                    {(marker as SingleUnitMarker).bedrooms}
                  </Text>
                  <Text style={[styles.specsNormal, { color: colors.inkSecondary }]}>
                    {(marker as SingleUnitMarker).bedrooms === 1 ? ' bd' : ' bds'}
                  </Text>
                  <Text style={[styles.specsPipe, { color: colors.borderHairline }]}> | </Text>
                </>
              ) : null}
              {(marker as SingleUnitMarker).bathrooms !== undefined &&
              (marker as SingleUnitMarker).bathrooms !== null ? (
                <>
                  <Text style={[styles.specsBold, { color: colors.inkPrimary }]}>
                    {(marker as SingleUnitMarker).bathrooms}
                  </Text>
                  <Text style={[styles.specsNormal, { color: colors.inkSecondary }]}> ba</Text>
                  <Text style={[styles.specsPipe, { color: colors.borderHairline }]}> | </Text>
                </>
              ) : null}
              {(marker as SingleUnitMarker).area_sqft ? (
                <>
                  <Text style={[styles.specsBold, { color: colors.inkPrimary }]}>
                    {Number((marker as SingleUnitMarker).area_sqft).toLocaleString('en-IN')}
                  </Text>
                  <Text style={[styles.specsNormal, { color: colors.inkSecondary }]}> sqft</Text>
                  <Text style={[styles.specsPipe, { color: colors.borderHairline }]}> | </Text>
                </>
              ) : null}
              <Text style={[styles.specsNormal, { color: colors.inkSecondary }]}>
                {formatPropertyTypeLabel((marker as SingleUnitMarker).prop_type, effectiveListType)}
              </Text>
            </Text>

            {/* Clean Single-Line Address */}
            <Text style={[styles.addressLine, { color: colors.inkSecondary }]} numberOfLines={1}>
              {(marker as SingleUnitMarker).address || (marker as SingleUnitMarker).title || 'Prime Location'}
            </Text>
          </Pressable>
        )}
      </View>
    );
  }
);
MarkerPreviewCard.displayName = 'MarkerPreviewCard';

export const MobilePropertyCardCarousel: React.FC<MobilePropertyCardCarouselProps> = ({
  markers,
  selectedMarkerId,
  listType = 'RENT',
  onSnapToMarker,
  onOpenProperty,
  onOpenBuilding,
  onCheckAvailability,
  onToggleSaved,
  onLongPressSaved,
  isPropertySaved,
}) => {
  const listRef = useRef<FlatList<ClusteredMarker>>(null);
  const isUserInteractingRef = useRef(false);
  const isProgrammaticScrollRef = useRef(false);
  const lastSettledIndexRef = useRef(-1);

  const selectedIndex = useMemo(() => {
    if (!selectedMarkerId || !markers?.length) return -1;
    return markers.findIndex((m) => String(m.id) === String(selectedMarkerId));
  }, [markers, selectedMarkerId]);

  useEffect(() => {
    if (isUserInteractingRef.current || lastSettledIndexRef.current === selectedIndex) {
      lastSettledIndexRef.current = selectedIndex;
      return;
    }

    if (selectedIndex >= 0 && selectedIndex < markers.length) {
      const wasUninitialized = lastSettledIndexRef.current === -1;
      lastSettledIndexRef.current = selectedIndex;
      isProgrammaticScrollRef.current = true;
      try {
        listRef.current?.scrollToIndex({
          index: selectedIndex,
          animated: !wasUninitialized,
        });
      } catch {
        listRef.current?.scrollToOffset({
          offset: selectedIndex * (CARD_WIDTH + CARD_SPACING),
          animated: !wasUninitialized,
        });
      }
    }
  }, [selectedIndex, markers.length]);

  const settleAtOffset = useCallback(
    (offsetX: number) => {
      if (!markers || markers.length === 0) return;
      const index = Math.round(offsetX / (CARD_WIDTH + CARD_SPACING));
      const clampedIndex = Math.max(0, Math.min(index, markers.length - 1));
      if (clampedIndex !== lastSettledIndexRef.current) {
        lastSettledIndexRef.current = clampedIndex;
        const target = markers[clampedIndex];
        if (target) {
          onSnapToMarker(target);
        }
      }
    },
    [markers, onSnapToMarker]
  );

  if (!markers || markers.length === 0) return null;

  return (
    <View style={styles.carouselWrapper}>
      <FlatList
        ref={listRef}
        data={markers}
        keyExtractor={(item) => String(item.id)}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH + CARD_SPACING}
        snapToAlignment="start"
        decelerationRate="fast"
        contentContainerStyle={[styles.listContent, { paddingHorizontal: SIDE_INSET }]}
        onScrollBeginDrag={() => {
          isUserInteractingRef.current = true;
        }}
        onMomentumScrollBegin={() => {
          isUserInteractingRef.current = true;
        }}
        onMomentumScrollEnd={(e) => {
          isUserInteractingRef.current = false;
          if (isProgrammaticScrollRef.current) {
            isProgrammaticScrollRef.current = false;
            return;
          }
          settleAtOffset(e?.nativeEvent?.contentOffset?.x ?? 0);
        }}
        onScrollEndDrag={(e) => {
          const velocityX = e?.nativeEvent?.velocity?.x;
          if (velocityX !== undefined && Math.abs(velocityX) > 0.1) {
            return;
          }
          isUserInteractingRef.current = false;
          if (isProgrammaticScrollRef.current) {
            isProgrammaticScrollRef.current = false;
            return;
          }
          settleAtOffset(e?.nativeEvent?.contentOffset?.x ?? 0);
        }}
        renderItem={({ item, index }) => {
          const saveId =
            item.type === 'multi'
              ? String(item.units?.[0]?.id || item.id)
              : String(item.id);
          return (
            <View
              style={[
                styles.cardSlotWrap,
                { marginRight: index === markers.length - 1 ? 0 : CARD_SPACING },
              ]}
            >
              <MarkerPreviewCard
                marker={item}
                listType={listType}
                isSaved={isPropertySaved(saveId)}
                onOpenProperty={onOpenProperty}
                onOpenBuilding={onOpenBuilding}
                onCheckAvailability={onCheckAvailability}
                onToggleSaved={onToggleSaved}
                onLongPressSaved={onLongPressSaved}
              />
            </View>
          );
        }}
        getItemLayout={(_, index) => ({
          length: CARD_WIDTH + CARD_SPACING,
          offset: (CARD_WIDTH + CARD_SPACING) * index,
          index,
        })}
        onScrollToIndexFailed={(info) => {
          const targetOffset = info.index * (CARD_WIDTH + CARD_SPACING);
          setTimeout(() => {
            listRef.current?.scrollToOffset({
              offset: targetOffset,
              animated: false,
            });
          }, 60);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  carouselWrapper: {
    width: '100%',
    zIndex: 50,
  },
  listContent: {
    alignItems: 'flex-end',
    paddingTop: 4,
    paddingBottom: 2,
  },
  cardSlotWrap: {
    justifyContent: 'flex-end',
  },
  cardContainer: {
    width: CARD_WIDTH,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
  },
  cardImageContainer: {
    width: '100%',
    height: PHOTO_HEIGHT,
    position: 'relative',
  },
  photoSlide: {
    width: CARD_WIDTH,
    height: PHOTO_HEIGHT,
  },
  photoSlidePressed: {
    opacity: 0.94,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  topLeftBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: CARD_WIDTH * 0.65,
  },
  topLeftBadgeText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  videoMicroBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
  },
  videoMicroText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
  },
  heartButton: {
    position: 'absolute',
    top: 9,
    right: 11,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartShadow: {
    textShadowColor: 'rgba(18, 17, 16, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  dotsContainer: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
  dotActive: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFFFFF',
  },
  cardDetails: {
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 13,
  },
  bodyPressed: {
    opacity: 0.86,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  priceLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
    gap: 7,
  },
  priceValue: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  priceCaption: {
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  reraMicroPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  reraMicroText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  overflowButton: {
    padding: 4,
  },
  buildingTitleText: {
    fontSize: 13.5,
    fontWeight: '500',
    marginBottom: 9,
  },
  unitPillsScroll: {
    marginBottom: 9,
  },
  unitPillsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unitTierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 6.5,
    borderRadius: 16,
  },
  unitTierPrice: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  unitTierLabel: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
  },
  highlightText: {
    fontSize: 12.5,
    flex: 1,
  },
  highlightBold: {
    fontWeight: '700',
  },
  highlightMuted: {
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  availabilityButton: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  availabilityButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  specsLine: {
    fontSize: 13.5,
    marginBottom: 3,
  },
  specsBold: {
    fontWeight: '800',
  },
  specsNormal: {
    fontWeight: '500',
  },
  specsPipe: {
    fontWeight: '400',
  },
  addressLine: {
    fontSize: 13.5,
    fontWeight: '400',
  },
});

export default MobilePropertyCardCarousel;
