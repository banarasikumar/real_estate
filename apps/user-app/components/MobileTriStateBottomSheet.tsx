import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  Dimensions,
  ScrollView,
  Pressable,
  TouchableOpacity,
  Linking,
  Platform,
  StatusBar,
  Alert,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import Animated, {
  Easing,
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  withDecay,
  interpolate,
  Extrapolation,
  runOnJS,
  cancelAnimation,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedReaction,
  scrollTo,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  MapBottomHudBar,
  type MapLocateFeedback,
  type MapLocateMode,
} from './map/MapFloatingControls';
import { SaveSearchHeartLensIcon } from './map/MapActionIcons';
import {
  EmptyPropertyListState,
  getNoResultsSubtitle,
} from './map/EmptyPropertyListState';
import { CardPhotoDotsOverlay } from './ui/CardPhotoDotsOverlay';
import { LazyShimmerImage } from './ui/LazyShimmerImage';
import { COLORS, SPRINGS } from '../theme/tokens';
import { useAppTheme } from '../theme/ThemeProvider';
import {
  getEnrichedPropertyDetails,
  hasPropertyVideoTour,
  isPropertyReraVerified,
} from '../types/propertyDetails';
import { triggerSelectionHaptic } from '../utils/haptics';
import { setExploreTabBarBorderHidden } from '../services/tabBarVisibilityStore';

const AnimatedFlatList = Animated.FlatList;

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 32;
const CARD_INNER_WIDTH = CARD_WIDTH - 2;
const CARD_ITEM_HEIGHT = 359;
const CARD_ITEM_GAP = 16;
const CARD_ROW_STRIDE = CARD_ITEM_HEIGHT + CARD_ITEM_GAP;
const MAP_FAB_SCROLL_DECELERATION = Platform.OS === 'ios' ? 0.998 : 0.997;
const MAP_FAB_HIT_SLOP = { top: 12, bottom: 12, left: 16, right: 16 };
const SHEET_SPRING_CONFIG = {
  damping: 24,
  stiffness: 320,
  mass: 0.45,
  overshootClamping: true,
  energyThreshold: 1e-2,
} as const;

export type SheetSnapState = 'MINI_PEEK' | 'PEEK' | 'DUAL' | 'FULL';

export interface MobileTriStateBottomSheetProps {
  availableHeight?: number;
  snapState: SheetSnapState;
  onSnapChange: (state: SheetSnapState) => void;
  properties: any[];
  isLoading?: boolean;
  isMapUpdating?: boolean;
  isZoomedOutTooFar?: boolean;
  onZoomInPress?: () => void;
  selectedPropertyId: string | null;
  onSelectProperty: (property: any) => void;
  onCheckAvailability?: (property: any) => void;
  onToggleFavorite: (id: string) => void;
  onLongPressFavorite?: (id: string) => void;
  isSaved: (id: string) => boolean;
  savedIds?: Set<string>;
  listType: 'SALE' | 'RENT' | string;
  onHeightChange?: (height: number) => void;
  onOpenFilters?: () => void;
  activeFilterCount?: number;
  mapType?: 'standard' | 'satellite';
  onToggleMapType?: () => void;
  isDrawingMode?: boolean;
  hasCustomBoundary?: boolean;
  onStartDraw?: () => void;
  onRecenter?: () => void;
  locateMode?: MapLocateMode;
  locateFeedback?: MapLocateFeedback | null;
  isSearchSaved?: boolean;
  onToggleSaveSearch?: () => void;
  searchQuery?: string;
  onOpenSearchModal?: () => void;
  onClearSearch?: () => void;
  onExpandSearchArea?: () => void;
  regionName?: string;
  translateYAnim?: SharedValue<number>;
  searchRowTotalHeight?: number;
  hideHud?: boolean;
}

// Fallback high-res luxury architectural photos for carousel preview
const FALLBACK_PHOTOS = [
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80',
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80',
];

const EMPTY_LOADING_LIST: any[] = [];

/**
 * Resolves the exact primary cover photo URL that LuxuryPropertyCard renders for slide 0.
 * Used by Explore first-launch prefetch so the initial card renders with 0ms shimmer delay.
 */
export function getPrimaryPropertyPhotoUrl(property: any): string {
  if (property) {
    if (Array.isArray(property.property_media)) {
      for (const m of property.property_media) {
        if (typeof m?.url === 'string' && m.url.trim().length > 0) return m.url;
      }
    }
    if (Array.isArray(property.images)) {
      for (const img of property.images) {
        if (typeof img === 'string' && img.trim().length > 0) return img;
      }
    }
    if (Array.isArray(property.photos)) {
      for (const p of property.photos) {
        if (typeof p === 'string' && p.trim().length > 0) return p;
      }
    }
    if (typeof property.thumbnailUrl === 'string' && property.thumbnailUrl.trim().length > 0) {
      return property.thumbnailUrl;
    }
    if (typeof property.imageUrl === 'string' && property.imageUrl.trim().length > 0) {
      return property.imageUrl;
    }
  }
  return FALLBACK_PHOTOS[0];
}

/**
 * Format property price strictly in Indian Rupees (₹ Cr / ₹ L / ₹k).
 */
export function formatPropertyPrice(price: number, listType?: string): string {
  if (!price && price !== 0) return '₹--';
  const isRent = listType === 'RENT';
  const suffix = isRent ? '/mo' : '';

  // INR Crores
  if (price >= 10000000) {
    const cr = price / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr${suffix}`;
  }
  // INR Lakhs
  if (price >= 100000) {
    const l = price / 100000;
    return `₹${l % 1 === 0 ? l.toFixed(0) : l.toFixed(1)} L${suffix}`;
  }
  // INR Thousands
  if (price >= 1000) {
    return `₹${(price / 1000).toFixed(0)}k${suffix}`;
  }
  return `₹${price.toLocaleString('en-IN')}${suffix}`;
}

interface CardHeartBurstProps {
  isFavorite: boolean;
  showHalo: boolean;
  onDone: () => void;
}

const CardHeartBurst = React.memo<CardHeartBurstProps>(({ isFavorite, showHalo, onDone }) => {
  const { colors } = useAppTheme();
  const iconScale = useSharedValue(1);
  const haloScale = useSharedValue(0.85);
  const haloOpacity = useSharedValue(0);

  useEffect(() => {
    iconScale.value = withSequence(
      withTiming(0.74, { duration: 65, easing: Easing.out(Easing.quad) }),
      withSpring(1.24, SPRINGS.heart),
      withSpring(1, SPRINGS.snappy)
    );

    if (showHalo) {
      haloScale.value = 0.85;
      haloOpacity.value = 0.6;
      haloScale.value = withTiming(1.62, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
      haloOpacity.value = withTiming(0, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
    }

    const timer = setTimeout(onDone, 360);
    return () => {
      clearTimeout(timer);
      cancelAnimation(iconScale);
      cancelAnimation(haloScale);
      cancelAnimation(haloOpacity);
    };
  }, [iconScale, haloScale, haloOpacity, showHalo, onDone]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: haloOpacity.value,
    transform: [{ scale: haloScale.value }],
  }));

  return (
    <>
      {showHalo ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.cardHeartHalo,
            {
              borderColor: colors.heartActive,
              backgroundColor: 'rgba(225, 29, 72, 0.16)',
            },
            haloStyle,
          ]}
        />
      ) : null}
      <Animated.View style={iconStyle}>
        <Ionicons
          name={isFavorite ? 'heart' : 'heart-outline'}
          size={18}
          color="#FFFFFF"
        />
      </Animated.View>
    </>
  );
});
CardHeartBurst.displayName = 'CardHeartBurst';

interface CardHeartButtonProps {
  isFavorite: boolean;
  onPress: (e: any) => void;
  onLongPress?: (e: any) => void;
}

/**
 * Tap-activated Brand Rose spring heart:
 * Zero Reanimated shared values allocated while scrolling; mounts spring burst only on tap.
 */
const CardHeartButton = React.memo<CardHeartButtonProps>(({ isFavorite, onPress, onLongPress }) => {
  const { colors } = useAppTheme();
  const [burstState, setBurstState] = useState<{ key: number; showHalo: boolean } | null>(null);

  const handlePress = useCallback(
    (e: any) => {
      setBurstState((prev) => ({
        key: (prev?.key ?? 0) + 1,
        showHalo: !isFavorite,
      }));
      onPress(e);
    },
    [isFavorite, onPress]
  );

  const handleBurstDone = useCallback(() => {
    setBurstState(null);
  }, []);

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={onLongPress}
      delayLongPress={300}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityState={{ selected: isFavorite }}
      accessibilityLabel={isFavorite ? 'Remove from saved' : 'Save property'}
      style={({ pressed }) => [
        styles.cardHeartBtn,
        isFavorite && {
          backgroundColor: colors.heartActive,
          borderColor: colors.heartActive,
        },
        pressed && styles.cardHeartBtnPressed,
      ]}
    >
      {burstState ? (
        <CardHeartBurst
          key={burstState.key}
          isFavorite={isFavorite}
          showHalo={burstState.showHalo}
          onDone={handleBurstDone}
        />
      ) : (
        <Ionicons
          name={isFavorite ? 'heart' : 'heart-outline'}
          size={18}
          color="#FFFFFF"
        />
      )}
    </Pressable>
  );
});
CardHeartButton.displayName = 'CardHeartButton';

interface LuxuryPropertyCardProps {
  property: any;
  isSelected: boolean;
  isFavorite: boolean;
  listType: string;
  shimmerProgress: SharedValue<number>;
  onShimmerActiveChange: (active: boolean) => void;
  onSelect: (property: any) => void;
  onCheckAvailability?: (property: any) => void;
  onToggleFavorite: (id: string) => void;
  onLongPressFavorite?: (id: string) => void;
}

const LuxuryPropertyCard = React.memo<LuxuryPropertyCardProps>(({
  property,
  isSelected: _isSelected,
  isFavorite,
  listType,
  shimmerProgress,
  onShimmerActiveChange,
  onSelect,
  onCheckAvailability,
  onToggleFavorite,
  onLongPressFavorite,
}) => {
  const { colors, shadows } = useAppTheme();
  const hasVideo = useMemo(() => hasPropertyVideoTour(property), [property]);
  const isRera = useMemo(() => isPropertyReraVerified(property), [property]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const activePhotoIndexRef = useRef(0);
  const [loadedMaxPhotoIndex, setLoadedMaxPhotoIndex] = useState(1);
  const photoScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isSwipingPhotosRef = useRef(false);
  const swipeResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    activePhotoIndexRef.current = 0;
    setActivePhotoIndex(0);
    setLoadedMaxPhotoIndex(1);
    photoScrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [property.id]);

  useEffect(() => {
    return () => {
      if (swipeResetTimerRef.current) {
        clearTimeout(swipeResetTimerRef.current);
      }
    };
  }, []);

  // Collect up to 5 images for carousel
  const photos = useMemo(() => {
    const list: string[] = [];
    if (Array.isArray(property.property_media) && property.property_media.length > 0) {
      property.property_media.forEach((m: any) => {
        const kind = String(m?.media_kind || '').toUpperCase();
        const mediaType = String(m?.type || '').toUpperCase();
        if (kind === 'PANORAMA_360' || kind === 'VIDEO' || kind === 'FLOOR_PLAN' || mediaType === 'VIDEO') {
          return;
        }
        if (m?.url) list.push(m.url);
      });
    }
    if (Array.isArray(property.images)) {
      property.images.forEach((img: any) => {
        if (typeof img === 'string') list.push(img);
      });
    }
    if (Array.isArray(property.photos)) {
      property.photos.forEach((p: any) => {
        if (typeof p === 'string') list.push(p);
      });
    }
    if (property.thumbnailUrl) list.push(property.thumbnailUrl);
    if (property.imageUrl) list.push(property.imageUrl);

    // Complement with high-res photos to ensure 5 dots
    let i = 0;
    while (list.length < 5 && i < FALLBACK_PHOTOS.length) {
      if (!list.includes(FALLBACK_PHOTOS[i])) {
        list.push(FALLBACK_PHOTOS[i]);
      }
      i++;
    }
    return list.slice(0, 5);
  }, [property]);

  // Contextual badge (e.g. Cozy fireplace, 2 Months Free, Verified)
  const badge = useMemo(() => {
    if (property.badge) return { label: property.badge, icon: 'sparkles' };
    if (property.specialOffer) return { label: property.specialOffer, icon: 'pricetag' };
    if (property.isVerified) return { label: 'Verified', icon: 'shield-checkmark' };
    const id = String(property.id || '');
    if (id.endsWith('1') || id.endsWith('a')) {
      return { label: 'Cozy fireplace', icon: 'flame' };
    }
    if (id.endsWith('2') || id.endsWith('b')) {
      return { label: '2 Months Free', icon: 'gift' };
    }
    return { label: 'Verified', icon: 'shield-checkmark' };
  }, [property]);

  // Specs string (e.g. "1 bd | 1 ba | 756 sqft | Apartment for rent")
  const specsText = useMemo(() => {
    const parts: string[] = [];
    if (property.bedrooms !== undefined && property.bedrooms !== null) {
      parts.push(`${property.bedrooms} bd`);
    }
    if (property.bathrooms !== undefined && property.bathrooms !== null) {
      parts.push(`${property.bathrooms} ba`);
    }
    if (property.area_sqft) {
      parts.push(`${property.area_sqft.toLocaleString()} sqft`);
    }
    const rawType = property.prop_type || 'Apartment';
    const cleanType = rawType.charAt(0).toUpperCase() + rawType.slice(1).toLowerCase();
    const action = listType === 'RENT' ? 'for rent' : 'for sale';
    parts.push(`${cleanType} ${action}`);
    return parts.join(' | ');
  }, [property, listType]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / CARD_INNER_WIDTH);
      if (index >= 0 && index < photos.length && index !== activePhotoIndexRef.current) {
        activePhotoIndexRef.current = index;
        setActivePhotoIndex(index);
        const nextMax = Math.min(photos.length - 1, index + 1);
        setLoadedMaxPhotoIndex((prev) => (nextMax > prev ? nextMax : prev));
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
    const nextMax = Math.min(photos.length - 1, activePhotoIndexRef.current + 1);
    setLoadedMaxPhotoIndex((prev) => (nextMax > prev ? nextMax : prev));
  }, [photos.length]);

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

  const handleOpenDetails = useCallback(() => {
    if (isSwipingPhotosRef.current) return;
    triggerSelectionHaptic();
    onSelect(property);
  }, [property, onSelect]);

  const handleFavoritePress = useCallback(
    (e: any) => {
      e?.stopPropagation?.();
      triggerSelectionHaptic();
      onToggleFavorite(property.id);
    },
    [property.id, onToggleFavorite]
  );

  const handleFavoriteLongPress = useCallback(
    (e: any) => {
      if (!onLongPressFavorite) return;
      e?.stopPropagation?.();
      triggerSelectionHaptic();
      onLongPressFavorite(property.id);
    },
    [property.id, onLongPressFavorite]
  );

  const handleCallPress = useCallback(() => {
    triggerSelectionHaptic();
    const rawPhone = property.phone || getEnrichedPropertyDetails(property).agent.phone;
    const dialable = rawPhone.replace(/[^\d+]/g, '');
    Linking.openURL(`tel:${dialable}`).catch(() => {
      Alert.alert('Call Advisor', `Direct line: ${rawPhone}`);
    });
  }, [property]);

  const handleAvailabilityPress = useCallback(() => {
    triggerSelectionHaptic();
    if (onCheckAvailability) {
      onCheckAvailability(property);
    } else {
      onSelect(property);
    }
  }, [property, onCheckAvailability, onSelect]);

  return (
    <View
      style={[
        styles.cardContainer,
        {
          backgroundColor: colors.surface,
          borderColor: colors.borderHairline,
        },
        shadows.card,
      ]}
    >
      {/* 1. Image Carousel Container (zero per-card GestureDetector / idle Reanimated overhead) */}
      <View style={[styles.cardImageWrapper, { backgroundColor: colors.surfaceSubtle }]}>
        <ScrollView
          ref={photoScrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={handleScroll}
          onScrollBeginDrag={handlePhotoScrollBegin}
          onScrollEndDrag={handlePhotoScrollEnd}
          onMomentumScrollEnd={handlePhotoMomentumEnd}
          scrollEventThrottle={16}
          decelerationRate="fast"
          snapToInterval={CARD_INNER_WIDTH}
          directionalLockEnabled={true}
          nestedScrollEnabled={true}
        >
          {photos.map((photoUrl, idx) => (
            <Pressable
              key={`photo-${idx}`}
              onPress={handleOpenDetails}
              unstable_pressDelay={75}
              style={({ pressed }) => [
                styles.cardImageSlide,
                pressed && styles.cardPressedOpacity,
              ]}
            >
              {idx <= loadedMaxPhotoIndex ? (
                <LazyShimmerImage
                  uri={photoUrl}
                  width={CARD_INNER_WIDTH}
                  height={200}
                  shimmerProgress={shimmerProgress}
                  onShimmerActiveChange={onShimmerActiveChange}
                />
              ) : (
                <View style={[styles.cardImagePlaceholder, { backgroundColor: colors.surfaceSubtle }]} />
              )}
            </Pressable>
          ))}
        </ScrollView>

        {/* Zillow-Style Symmetrical Circular Photo Dots + Soft Vignette */}
        <CardPhotoDotsOverlay count={photos.length} activeIndex={activePhotoIndex} />

        {/* Top-Left Special Badge */}
        <View
          style={[
            styles.badgeWrapper,
            { backgroundColor: colors.glassDark, borderColor: colors.glassDarkBorder },
          ]}
          pointerEvents="none"
        >
          <Ionicons name={badge.icon as any} size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
          <Text style={styles.badgeText}>{badge.label}</Text>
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
            <Ionicons name="play" size={10} color="#FFFFFF" style={{ marginRight: 4 }} />
            <Text style={styles.videoMicroBadgeText}>Video</Text>
          </View>
        )}

        {/* Top-Right Tap-Activated Spring Heart */}
        <CardHeartButton
          isFavorite={isFavorite}
          onPress={handleFavoritePress}
          onLongPress={onLongPressFavorite ? handleFavoriteLongPress : undefined}
        />
      </View>

      {/* 2. Card Details (Lightweight swipe-safe Pressable + Sibling Action Buttons) */}
      <View style={styles.cardBody}>
        <Pressable
          onPress={handleOpenDetails}
          unstable_pressDelay={75}
          style={({ pressed }) => (pressed ? styles.cardPressedOpacity : undefined)}
        >
          {/* Price, RERA Pill & Total Monthly Price Badge */}
          <View style={styles.priceRow}>
            <Text style={[styles.priceValue, { color: colors.inkPrimary }]}>
              {formatPropertyPrice(property.price, listType)}
            </Text>
            <View style={styles.priceBadgesRight}>
              {isRera && (
                <View
                  style={[
                    styles.reraMicroPill,
                    { backgroundColor: colors.brandSoft, borderColor: colors.brandBorder },
                  ]}
                >
                  <Text style={[styles.reraMicroText, { color: colors.brandPrimary }]}>RERA</Text>
                </View>
              )}
              {listType === 'RENT' && (
                <View
                  style={[
                    styles.totalMonthlyBadge,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline },
                  ]}
                >
                  <View style={[styles.bulletDot, { backgroundColor: colors.brandPrimary }]} />
                  <Text style={[styles.totalMonthlyText, { color: colors.inkSecondary }]}>
                    Total monthly price
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Specs: 1 bd | 1 ba | 756 sqft | Apartment for rent */}
          <Text style={[styles.specsText, { color: colors.inkPrimary }]} numberOfLines={1}>
            {specsText}
          </Text>

          {/* Address */}
          <Text style={[styles.addressText, { color: colors.inkSecondary }]} numberOfLines={1}>
            {property.address || 'Bandra West, Mumbai'}
          </Text>
        </Pressable>

        {/* Actions Row: [ 📞 ] + [ Check availability / Contact agent ] */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.callButton,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline },
            ]}
            onPress={handleCallPress}
            activeOpacity={0.8}
          >
            <Ionicons name="call" size={18} color={colors.inkPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.availabilityButton, { backgroundColor: colors.brandPrimary }]}
            onPress={handleAvailabilityPress}
            activeOpacity={0.88}
          >
            <Text style={[styles.availabilityButtonText, { color: colors.brandForeground }]}>
              {listType === 'RENT' ? 'Check availability' : 'Contact advisor'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

const MobileTriStateBottomSheetComponent: React.FC<MobileTriStateBottomSheetProps> = ({
  availableHeight,
  snapState,
  onSnapChange,
  properties,
  isLoading = false,
  isMapUpdating = false,
  isZoomedOutTooFar = false,
  onZoomInPress,
  selectedPropertyId,
  onSelectProperty,
  onCheckAvailability,
  onToggleFavorite,
  onLongPressFavorite,
  isSaved,
  savedIds,
  listType,
  onHeightChange,
  onOpenFilters,
  activeFilterCount = 0,
  mapType,
  onToggleMapType,
  isDrawingMode = false,
  hasCustomBoundary = false,
  onStartDraw,
  onRecenter,
  locateMode = 'idle',
  locateFeedback = null,
  isSearchSaved: isSearchSavedProp,
  onToggleSaveSearch,
  searchQuery = '',
  onOpenSearchModal,
  onClearSearch,
  onExpandSearchArea,
  regionName,
  translateYAnim: externalTranslateYAnim,
  searchRowTotalHeight,
  hideHud = false,
}) => {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const [sortOption, setSortOption] = useState<'Recommended' | 'Price: Low' | 'Price: High'>('Recommended');
  const [localSearchSaved, setLocalSearchSaved] = useState(false);
  const isSearchSaved = isSearchSavedProp !== undefined ? isSearchSavedProp : localSearchSaved;

  const handleToggleSaveSearch = () => {
    if (onToggleSaveSearch) {
      onToggleSaveSearch();
    } else {
      setLocalSearchSaved(!localSearchSaved);
    }
  };

  // Status bar padding calculation matching Zillow
  const statusBarHeight = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;
  const headerPaddingTop = statusBarHeight + 8;
  const computedSearchRowTotalHeight = searchRowTotalHeight || (headerPaddingTop + 56);
  // Bottom of the 48px search pill is at computedSearchRowTotalHeight - 8;
  // dock FULL mode 2px beneath the pill for a tight Zillow-style header transition.
  const fullDockY = Math.max(0, computedSearchRowTotalHeight - 6);

  // Calibrated Heights & Snap Point Geometry
  const isNoResults = !isLoading && !isZoomedOutTooFar && (!properties || properties.length === 0);
  const fullHeight = availableHeight || (SCREEN_HEIGHT - 60);
  const bottomInset = insets.bottom || (Platform.OS === 'android' ? 12 : 0);
  const MINI_PEEK_HEIGHT = 28;
  const PEEK_HEIGHT = isNoResults ? 96 : 68;
  const DUAL_HEIGHT = Math.round(fullHeight * 0.44);
  // In FULL mode, the single sheet expands to the absolute top of the screen (0),
  // smoothly flattening its top corners and wiping out the search bar background.
  const fullY = 0;
  const dualY = fullHeight - DUAL_HEIGHT;
  const peekY = fullHeight - PEEK_HEIGHT;
  const miniPeekY = fullHeight - MINI_PEEK_HEIGHT;
  const midY = (dualY + computedSearchRowTotalHeight) / 2;

  const getSnapTranslateY = useCallback(
    (state: SheetSnapState) => {
      'worklet';
      switch (state) {
        case 'FULL':
          return fullY;
        case 'DUAL':
          return dualY;
        case 'PEEK':
          return peekY;
        case 'MINI_PEEK':
          return miniPeekY;
      }
    },
    [fullY, dualY, peekY, miniPeekY]
  );

  const internalTranslateY = useSharedValue(getSnapTranslateY(snapState));
  const translateYAnim = externalTranslateYAnim || internalTranslateY;
  const dragStartY = useSharedValue(getSnapTranslateY(snapState));
  const currentSnapState = useSharedValue<SheetSnapState>(snapState);
  const isDraggingSheetFromList = useSharedValue(false);
  const isDraggingFromMapFab = useSharedValue(false);
  const dragStartedInFull = useSharedValue(snapState === 'FULL');
  const listStartTranslationY = useSharedValue(0);
  const sheetMovedDuringDrag = useSharedValue(false);
  const subHeaderStartTranslationY = useSharedValue(0);

  // Strict Feed Scroll Lock: Listing cards scroll natively ONLY when settled in FULL mode
  const isSettledInFullShared = useSharedValue(snapState === 'FULL');
  const isFullSettled = snapState === 'FULL';
  const syncedReactSnapState = useSharedValue<SheetSnapState>(snapState);
  const isNoResultsShared = useSharedValue(isNoResults);
  const searchRowHeightShared = useSharedValue(computedSearchRowTotalHeight);
  const fullDockYShared = useSharedValue(fullDockY);

  useEffect(() => {
    syncedReactSnapState.value = snapState;
  }, [snapState, syncedReactSnapState]);

  useEffect(() => {
    isNoResultsShared.value = isNoResults;
  }, [isNoResults, isNoResultsShared]);

  useEffect(() => {
    searchRowHeightShared.value = computedSearchRowTotalHeight;
    fullDockYShared.value = fullDockY;
  }, [computedSearchRowTotalHeight, fullDockY, searchRowHeightShared, fullDockYShared]);

  const flatListRef = useAnimatedRef<any>();
  const scrollYRef = useRef(0);
  const scrollYShared = useSharedValue(0);
  const lockedScrollY = useSharedValue(0);
  const dragStartScrollY = useSharedValue(0);
  const isAtTopRef = useRef(true);
  const isAtTopShared = useSharedValue(true);
  const contentHeightShared = useSharedValue(0);
  const listHeightShared = useSharedValue(0);
  const fabDragStartScrollY = useSharedValue(0);
  const fabDragStartTranslationY = useSharedValue(0);
  const fabDecayScrollY = useSharedValue(0);
  const isFabDecaying = useSharedValue(false);
  const mapButtonPressScale = useSharedValue(1);
  const mapButtonPressOpacity = useSharedValue(1);
  const shimmerProgress = useSharedValue(0);
  const activeShimmerCountRef = useRef(0);

  // Tracks in-flight gesture snap target so React prop sync does NOT re-trigger or reverse gesture animations
  const pendingGestureStateRef = useRef<SheetSnapState | null>(null);
  const prevSnapStateRef = useRef<SheetSnapState>(snapState);
  const prevFullHeightRef = useRef(fullHeight);
  const prevPeekHeightRef = useRef(PEEK_HEIGHT);

  const handleShimmerActiveChange = useCallback(
    (active: boolean) => {
      const prev = activeShimmerCountRef.current;
      const next = Math.max(0, prev + (active ? 1 : -1));
      activeShimmerCountRef.current = next;
      if (prev === 0 && next > 0) {
        shimmerProgress.value = 0;
        shimmerProgress.value = withRepeat(
          withTiming(1, { duration: 1050, easing: Easing.inOut(Easing.ease) }),
          -1,
          false
        );
      } else if (prev > 0 && next === 0) {
        cancelAnimation(shimmerProgress);
        shimmerProgress.value = 0;
      }
    },
    [shimmerProgress]
  );

  useEffect(() => {
    return () => {
      cancelAnimation(fabDecayScrollY);
      cancelAnimation(mapButtonPressScale);
      cancelAnimation(mapButtonPressOpacity);
      cancelAnimation(shimmerProgress);
    };
  }, [fabDecayScrollY, mapButtonPressScale, mapButtonPressOpacity, shimmerProgress]);

  // Keep sheet aligned to the exact snap point when availableHeight settles after initial onLayout or rotation
  useEffect(() => {
    if (prevFullHeightRef.current === fullHeight) return;
    prevFullHeightRef.current = fullHeight;
    if (!isDraggingSheetFromList.value && !isDraggingFromMapFab.value) {
      cancelAnimation(translateYAnim);
      translateYAnim.value = getSnapTranslateY(snapState);
    }
  }, [
    fullHeight,
    snapState,
    getSnapTranslateY,
    translateYAnim,
    isDraggingSheetFromList,
    isDraggingFromMapFab,
  ]);

  const mapButtonPressStyle = useAnimatedStyle(() => ({
    opacity: mapButtonPressOpacity.value,
    transform: [{ scale: mapButtonPressScale.value }],
  }));

  useAnimatedReaction(
    () => fabDecayScrollY.value,
    (nextY, prevY) => {
      'worklet';
      if (!isFabDecaying.value) return;
      if (prevY !== null && Math.abs(nextY - prevY) < 0.05) return;
      const maxScroll = Math.max(0, contentHeightShared.value - listHeightShared.value);
      const clamped = Math.max(0, Math.min(maxScroll, nextY));
      scrollTo(flatListRef, 0, clamped, false);
      const normalized = clamped <= 2 ? 0 : clamped;
      scrollYShared.value = normalized;
      lockedScrollY.value = normalized;
      isAtTopShared.value = normalized <= 2;
    }
  );

  const resetListToTop = useCallback(() => {
    isFabDecaying.value = false;
    cancelAnimation(fabDecayScrollY);
    scrollYRef.current = 0;
    scrollYShared.value = 0;
    lockedScrollY.value = 0;
    isAtTopRef.current = true;
    isAtTopShared.value = true;
    try {
      flatListRef.current?.scrollToOffset?.({ offset: 0, animated: false });
    } catch (e) {
      // safe fallback
    }
  }, [isFabDecaying, fabDecayScrollY, scrollYShared, lockedScrollY, isAtTopShared, flatListRef]);

  // Ultra-fluid zero-bounce 60/120Hz GPU spring animation with critical damping (zeta = 1.00) & true px/sec velocity
  const animateToState = useCallback(
    (state: SheetSnapState, velocityPxPerSec?: number, onComplete?: () => void) => {
      const targetY = getSnapTranslateY(state);

      cancelAnimation(translateYAnim);
      isSettledInFullShared.value = state === 'FULL';

      const clampedVelocity =
        velocityPxPerSec !== undefined
          ? Math.max(-3500, Math.min(3500, velocityPxPerSec))
          : 0;

      if (Math.abs(translateYAnim.value - targetY) < 0.5 && Math.abs(clampedVelocity) < 10) {
        translateYAnim.value = targetY;
        if (onComplete) {
          onComplete();
        }
        return;
      }

      translateYAnim.value = withSpring(
        targetY,
        {
          ...SHEET_SPRING_CONFIG,
          velocity: clampedVelocity,
        },
        (finished) => {
          'worklet';
          if (finished) {
            if (state === 'FULL') {
              isSettledInFullShared.value = true;
            }
            if (onComplete) {
              runOnJS(onComplete)();
            }
          } else if (state === 'FULL' && translateYAnim.value <= fullY + 8) {
            isSettledInFullShared.value = true;
            if (onComplete) {
              runOnJS(onComplete)();
            }
          }
        }
      );
    },
    [getSnapTranslateY, translateYAnim, isSettledInFullShared]
  );

  // React to external snapState changes (e.g. user tapped map, dismissed, or routed)
  useEffect(() => {
    if (prevSnapStateRef.current === snapState) {
      return;
    }
    prevSnapStateRef.current = snapState;

    // 1. If this prop change matches what a user gesture already initiated, clear ref and DO NOT re-animate
    if (pendingGestureStateRef.current === snapState) {
      pendingGestureStateRef.current = null;
      return;
    }

    // 2. Always clear stale pending gesture state when an external prop change arrives
    pendingGestureStateRef.current = null;

    if (isDraggingSheetFromList.value || isDraggingFromMapFab.value) {
      return;
    }

    // 3. Sync UI-thread snap & scroll state cleanly for external/programmatic prop changes
    isFabDecaying.value = false;
    cancelAnimation(fabDecayScrollY);
    currentSnapState.value = snapState;
    isSettledInFullShared.value = snapState === 'FULL';
    if (snapState === 'PEEK' || snapState === 'MINI_PEEK') {
      scrollYShared.value = 0;
      lockedScrollY.value = 0;
      isAtTopShared.value = true;
    }
    animateToState(snapState);
  }, [
    snapState,
    animateToState,
    isSettledInFullShared,
    currentSnapState,
    isDraggingSheetFromList,
    isDraggingFromMapFab,
    isFabDecaying,
    fabDecayScrollY,
    scrollYShared,
    lockedScrollY,
    isAtTopShared,
  ]);

  // Smoothly re-align PEEK height when toggling between listings and unified No results header
  useEffect(() => {
    if (prevPeekHeightRef.current === PEEK_HEIGHT) return;
    prevPeekHeightRef.current = PEEK_HEIGHT;
    if (snapState === 'PEEK' && !isDraggingSheetFromList.value && !isDraggingFromMapFab.value) {
      animateToState('PEEK');
    }
  }, [
    PEEK_HEIGHT,
    snapState,
    animateToState,
    isDraggingSheetFromList,
    isDraggingFromMapFab,
  ]);

  // Auto-reset scroll to top ONLY when the property data changes (e.g. map moved)
  const prevDataKey = useRef(`${properties?.length}-${properties?.[0]?.id}`);
  useEffect(() => {
    const currentKey = `${properties?.length}-${properties?.[0]?.id}`;
    if (currentKey !== prevDataKey.current) {
      prevDataKey.current = currentKey;
      resetListToTop();
    }
  }, [properties, resetListToTop]);

  // 60/120Hz GPU Native Driver Animated Interpolations via Reanimated (transform-only: zero borderRadius/shadow outline re-rasterization)
  const sheetAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: translateYAnim.value }],
    };
  });

  // GPU-only white top cap that smoothly fades in over the last 24px into FULL mode to flush top corners cleanly behind the search bar
  const fullTopCapAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translateYAnim.value,
      [0, 24],
      [1, 0],
      Extrapolation.CLAMP
    ),
  }));

  // Docked Content Translation: stays docked at fullDockY as container moves from 0 to fullDockY
  const contentDockingStyle = useAnimatedStyle(() => {
    const dockY = fullDockYShared.value;
    const translateY = interpolate(
      translateYAnim.value,
      [0, dockY],
      [dockY, 0],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateY }],
    };
  });

  const countRowAnimatedStyle = useAnimatedStyle(() => {
    const base = searchRowHeightShared.value;
    const mid = Math.min(base + 40, Math.max(base + 1, dualY - 1));
    return {
      opacity: interpolate(
        translateYAnim.value,
        [base, mid, dualY],
        [0, 0.4, 1],
        Extrapolation.CLAMP
      ),
      transform: [
        {
          translateY: interpolate(
            translateYAnim.value,
            [base, mid, dualY],
            [-4, -2, 0],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  const sortRowAnimatedStyle = useAnimatedStyle(() => {
    const base = searchRowHeightShared.value;
    const mid = Math.min(base + 40, Math.max(base + 1, dualY - 1));
    return {
      opacity: interpolate(
        translateYAnim.value,
        [base, mid, dualY],
        [1, 0.6, 0],
        Extrapolation.CLAMP
      ),
      transform: [
        {
          translateY: interpolate(
            translateYAnim.value,
            [base, mid, dualY],
            [0, 2, 4],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  const hudAnimatedStyle = useAnimatedStyle(() => {
    const base = searchRowHeightShared.value;
    const fadeStart = Math.max(base + 1, dualY - 80);
    const fadeMid = Math.max(fadeStart + 1, dualY - 20);
    return {
      opacity: interpolate(
        translateYAnim.value,
        [base, fadeStart, fadeMid, dualY, peekY],
        [0, 0, 0.7, 1, 1],
        Extrapolation.CLAMP
      ),
    };
  });

  const bottomMapButtonAnimatedStyle = useAnimatedStyle(() => {
    // Smoothly rises & scales into place right as the sheet enters FULL view mode
    const opacity = interpolate(
      translateYAnim.value,
      [0, 10, 22],
      [1, 0.65, 0],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      translateYAnim.value,
      [0, 18],
      [1, 0.88],
      Extrapolation.CLAMP
    );
    const translateY = interpolate(
      translateYAnim.value,
      [0, 20],
      [0, 10],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY }, { scale }],
    };
  });

  // Grab handle bar in FULL mode: GPU-only opacity & transform fade (zero Yoga height relayout per frame)
  const handleBarAnimatedStyle = useAnimatedStyle(() => {
    const base = searchRowHeightShared.value;
    const mid = Math.min(base + 24, Math.max(base + 1, dualY - 1));
    return {
      opacity: interpolate(
        translateYAnim.value,
        [base, mid, dualY],
        [0, 1, 1],
        Extrapolation.CLAMP
      ),
      transform: [
        {
          translateY: interpolate(
            translateYAnim.value,
            [base, mid, dualY],
            [-8, 0, 0],
            Extrapolation.CLAMP
          ),
        },
        {
          scaleX: interpolate(
            translateYAnim.value,
            [base, mid, dualY],
            [0.7, 1, 1],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  // Smoothly glides the divider + feed up by 10px in FULL mode so the Sort/Save row
  // sits at a compact 38px height while keeping PEEK/DUAL at a spacious 48px around the grab bar.
  const fullCompactBodyStyle = useAnimatedStyle(() => {
    if (isNoResultsShared.value) {
      return {
        transform: [{ translateY: 0 }],
      };
    }
    const dockY = fullDockYShared.value;
    const mid = Math.min(dockY + 40, Math.max(dockY + 1, dualY - 1));
    const translateY = interpolate(
      translateYAnim.value,
      [dockY, mid, dualY],
      [-10, -5, 0],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateY }],
    };
  });

  // Crisp hairline below header: in normal mode visible in FULL, hidden in PEEK/DUAL;
  // in no-results mode visible in both DUAL and FULL and cleanly faded out in PEEK.
  const headerDividerAnimatedStyle = useAnimatedStyle(() => {
    if (isNoResultsShared.value) {
      return {
        opacity: interpolate(
          translateYAnim.value,
          [0, dualY, (dualY + peekY) / 2, peekY],
          [1, 1, 0.3, 0],
          Extrapolation.CLAMP
        ),
      };
    }
    const dockY = fullDockYShared.value;
    const mid = Math.min(dockY + 40, Math.max(dockY + 1, dualY - 1));
    return {
      opacity: interpolate(
        translateYAnim.value,
        [dockY, mid, dualY],
        [1, 0.5, 0],
        Extrapolation.CLAMP
      ),
    };
  });

  // Zero-bleed PEEK mode: list opacity is 0 at peekY/miniPeekY so no card image bleeds through
  const listContentAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(
        translateYAnim.value,
        [0, dualY, (dualY + peekY) / 2, peekY],
        [1, 1, 0.3, 0],
        Extrapolation.CLAMP
      ),
    };
  });

  const scrollHandler = useAnimatedScrollHandler({
    onBeginDrag: () => {
      'worklet';
      if (isFabDecaying.value) {
        isFabDecaying.value = false;
        cancelAnimation(fabDecayScrollY);
      }
    },
    onScroll: (e) => {
      'worklet';
      if (e.contentSize?.height > 0) {
        contentHeightShared.value = e.contentSize.height;
      }
      if (e.layoutMeasurement?.height > 0) {
        listHeightShared.value = e.layoutMeasurement.height;
      }
      // Do not let async native onScroll lag overwrite synchronous UI-thread FAB drag/decay offsets
      if (isDraggingFromMapFab.value || isFabDecaying.value) {
        return;
      }

      const offsetY = e.contentOffset.y;
      if (translateYAnim.value <= fullY + 2) {
        const normalized = offsetY <= 2 ? 0 : offsetY;
        lockedScrollY.value = normalized;
        scrollYShared.value = normalized;
        isAtTopShared.value = normalized <= 2;
      }
    },
    onMomentumEnd: (e) => {
      'worklet';
      if (isDraggingFromMapFab.value || isFabDecaying.value) {
        return;
      }
      const offsetY = e.contentOffset.y;
      if (translateYAnim.value <= fullY + 2) {
        const normalized = offsetY <= 2 ? 0 : offsetY;
        lockedScrollY.value = normalized;
        scrollYShared.value = normalized;
        isAtTopShared.value = normalized <= 2;
      }
    },
  });

  const onSnapFinishedJS = useCallback(
    (nextState: SheetSnapState) => {
      if (nextState !== snapState) {
        pendingGestureStateRef.current = nextState;
        onSnapChange(nextState);
      } else {
        pendingGestureStateRef.current = null;
      }
      isSettledInFullShared.value = nextState === 'FULL';
    },
    [snapState, onSnapChange, isSettledInFullShared]
  );

  // Self-heal if sheet visually settled at FULL while React's scrollEnabled prop lagged behind
  useAnimatedReaction(
    () => ({
      y: translateYAnim.value,
      snap: currentSnapState.value,
      reactSnap: syncedReactSnapState.value,
      dragging: isDraggingSheetFromList.value || isDraggingFromMapFab.value,
    }),
    (val, prev) => {
      'worklet';
      const needsSync =
        !val.dragging &&
        val.snap === 'FULL' &&
        val.y <= fullY + 1 &&
        val.reactSnap !== 'FULL';
      const prevNeededSync =
        prev !== null &&
        !prev.dragging &&
        prev.snap === 'FULL' &&
        prev.y <= fullY + 1 &&
        prev.reactSnap !== 'FULL';
      if (needsSync && !prevNeededSync) {
        isSettledInFullShared.value = true;
        runOnJS(onSnapFinishedJS)('FULL');
      }
    },
    [fullY, onSnapFinishedJS]
  );

  const syncTabBarBorderHidden = useCallback((hidden: boolean) => {
    setExploreTabBarBorderHidden(hidden);
  }, []);

  useAnimatedReaction(
    () => translateYAnim.value >= (dualY + peekY) / 2 && !isNoResultsShared.value,
    (shouldHideBorder, prevShouldHideBorder) => {
      'worklet';
      if (prevShouldHideBorder === null || shouldHideBorder !== prevShouldHideBorder) {
        runOnJS(syncTabBarBorderHidden)(shouldHideBorder);
      }
    },
    [dualY, peekY, syncTabBarBorderHidden]
  );

  useEffect(() => {
    return () => {
      setExploreTabBarBorderHidden(false);
    };
  }, []);

  const handleHeaderPress = useCallback(() => {
    const nextState: SheetSnapState | null =
      snapState === 'PEEK' ? 'DUAL' : snapState === 'DUAL' ? 'FULL' : null;
    if (!nextState || currentSnapState.value === nextState) return;
    currentSnapState.value = nextState;
    animateToState(nextState, undefined, () => {
      onSnapFinishedJS(nextState);
    });
  }, [snapState, currentSnapState, animateToState, onSnapFinishedJS]);

  const snapToRelease = useCallback(
    (currentY: number, delta: number, velocityY: number) => {
      'worklet';
      const midFullDual = (fullY + dualY) / 2;
      const midDualPeek = (dualY + peekY) / 2;
      const startY = dragStartY.value;

      let nextState: SheetSnapState;

      const isFlickUp = velocityY < -250 || delta < -35;
      const isFlickDown = velocityY > 250 || delta > 35;

      if (startY >= midDualPeek) {
        // --- 1. GESTURE STARTED FROM PEEK ZONE ---
        if (isFlickUp) {
          // ONLY go to FULL if the finger physically dragged the sheet past DUAL (currentY < dualY)
          // AND is still heading upward. Otherwise strictly snap to DUAL.
          if (currentY < dualY && (velocityY < -250 || delta < -35)) {
            nextState = 'FULL';
          } else {
            nextState = 'DUAL';
          }
        } else if (isFlickDown) {
          nextState = 'PEEK';
        } else {
          // Slow drag from PEEK:
          if (currentY < midFullDual) nextState = 'FULL';
          else if (currentY < midDualPeek) nextState = 'DUAL';
          else nextState = 'PEEK';
        }
      } else if (startY < midFullDual) {
        // --- 2. GESTURE STARTED FROM FULL ZONE ---
        if (isFlickDown) {
          // ONLY go to PEEK if the finger physically dragged the sheet past DUAL (currentY > dualY)
          // AND is still heading downward. Otherwise strictly snap to DUAL.
          if (currentY > dualY && (velocityY > 250 || delta > 35)) {
            nextState = 'PEEK';
          } else {
            nextState = 'DUAL';
          }
        } else if (isFlickUp) {
          nextState = 'FULL';
        } else {
          // Slow drag from FULL:
          if (currentY < midFullDual) nextState = 'FULL';
          else if (currentY < midDualPeek) nextState = 'DUAL';
          else nextState = 'PEEK';
        }
      } else {
        // --- 3. GESTURE STARTED FROM DUAL ZONE ---
        if (isFlickUp) {
          nextState = 'FULL';
        } else if (isFlickDown) {
          nextState = 'PEEK';
        } else {
          // Slow drag from DUAL:
          if (currentY < midFullDual) nextState = 'FULL';
          else if (currentY < midDualPeek) nextState = 'DUAL';
          else nextState = 'PEEK';
        }
      }

      currentSnapState.value = nextState;
      isSettledInFullShared.value = nextState === 'FULL';

      let targetY = fullY;
      if (nextState === 'DUAL') targetY = dualY;
      else if (nextState === 'PEEK') targetY = peekY;

      const rawVelocity = (targetY - currentY) * velocityY > 0 ? velocityY : 0;
      const springVelocity = Math.max(-3500, Math.min(3500, rawVelocity));

      if (Math.abs(currentY - targetY) < 0.5 && Math.abs(springVelocity) < 10) {
        translateYAnim.value = targetY;
        runOnJS(onSnapFinishedJS)(nextState);
        return;
      }

      translateYAnim.value = withSpring(
        targetY,
        {
          ...SHEET_SPRING_CONFIG,
          velocity: springVelocity,
        },
        (finished) => {
          'worklet';
          if (finished) {
            if (nextState === 'FULL') {
              isSettledInFullShared.value = true;
            }
            runOnJS(onSnapFinishedJS)(nextState);
          } else if (nextState === 'FULL' && translateYAnim.value <= fullY + 8) {
            // Spring was interrupted right as the sheet reached FULL: still sync React snapState so scrollEnabled unlocks
            isSettledInFullShared.value = true;
            runOnJS(onSnapFinishedJS)('FULL');
          }
        }
      );
    },
    [
      fullY,
      dualY,
      peekY,
      dragStartY,
      currentSnapState,
      translateYAnim,
      isSettledInFullShared,
      onSnapFinishedJS,
    ]
  );

  // Dedicated subheader PanGesture from react-native-gesture-handler:
  // - In PEEK/DUAL: activates on vertical drag >= 6px (taps fall through cleanly to TouchableOpacity)
  // - In FULL: activates only on deliberate downward drag >= 14px so Sort & Save taps never stutter
  const subHeaderGesture = useMemo(() => {
    const isFull = snapState === 'FULL';
    return Gesture.Pan()
      .activeOffsetY(isFull ? 14 : [-6, 6])
      .failOffsetY(isFull ? -6 : -9999)
      .failOffsetX(isFull ? [-16, 16] : [-20, 20])
      .onStart((e) => {
        'worklet';
        isFabDecaying.value = false;
        cancelAnimation(fabDecayScrollY);
        cancelAnimation(translateYAnim);
        dragStartY.value = translateYAnim.value;
        subHeaderStartTranslationY.value = e.translationY;
        isDraggingSheetFromList.value = true;
      })
      .onUpdate((e) => {
        'worklet';
        if (!isDraggingSheetFromList.value) return;
        const deltaY = e.translationY - subHeaderStartTranslationY.value;
        const target = dragStartY.value + deltaY;
        const clamped = Math.min(peekY, Math.max(fullY, target));
        translateYAnim.value = clamped;
      })
      .onEnd((e) => {
        'worklet';
        if (!isDraggingSheetFromList.value) return;
        isDraggingSheetFromList.value = false;
        const deltaY = e.translationY - subHeaderStartTranslationY.value;
        snapToRelease(translateYAnim.value, deltaY, e.velocityY);
      })
      .onFinalize((_e, success) => {
        'worklet';
        isDraggingSheetFromList.value = false;
        if (!success) {
          const isAtRest =
            Math.abs(translateYAnim.value - fullY) < 2 ||
            Math.abs(translateYAnim.value - dualY) < 2 ||
            Math.abs(translateYAnim.value - peekY) < 2 ||
            Math.abs(translateYAnim.value - miniPeekY) < 2;
          if (!isAtRest) {
            snapToRelease(translateYAnim.value, 0, 0);
          }
        }
      });
  }, [
    snapState,
    fullY,
    dualY,
    peekY,
    miniPeekY,
    translateYAnim,
    dragStartY,
    subHeaderStartTranslationY,
    isDraggingSheetFromList,
    isFabDecaying,
    fabDecayScrollY,
    snapToRelease,
  ]);

  // Unified PanGesture on the listing feed with seamless Zillow-style gesture handoff:
  const offsetForHandoff = useSharedValue(0);

  const listPanGesture = useMemo(() => {
    return Gesture.Pan()
      .activeOffsetY([-8, 8])
      .failOffsetX([-12, 12])
      .onTouchesDown(() => {
        'worklet';
        if (isFabDecaying.value) {
          isFabDecaying.value = false;
          cancelAnimation(fabDecayScrollY);
        }
      })
      .onStart((e) => {
        'worklet';
        isFabDecaying.value = false;
        cancelAnimation(fabDecayScrollY);
        cancelAnimation(translateYAnim);
        dragStartY.value = translateYAnim.value;
        dragStartScrollY.value = scrollYShared.value;
        listStartTranslationY.value = e.translationY;
        offsetForHandoff.value = e.translationY;
        sheetMovedDuringDrag.value = false;
        const visuallyAtFull =
          currentSnapState.value === 'FULL' && translateYAnim.value <= fullY + 4;
        const reactSettledInFull = syncedReactSnapState.value === 'FULL';
        if (visuallyAtFull && !reactSettledInFull) {
          // Immediately sync React snapState so native FlatList scrollEnabled unlocks without waiting
          isSettledInFullShared.value = true;
          runOnJS(onSnapFinishedJS)('FULL');
        }
        // Only treat as native-scroll FULL drag when React has actually enabled native FlatList scrolling
        dragStartedInFull.value = visuallyAtFull && reactSettledInFull;
        isDraggingSheetFromList.value = true;
      })
      .onUpdate((e) => {
        'worklet';
        if (!isDraggingSheetFromList.value) return;

        if (dragStartedInFull.value) {
          if (scrollYShared.value > 0) {
            // FlatList is scrolling natively. Don't move the sheet.
            // Constantly track handoff offset so hitting scrollY === 0 transitions seamlessly.
            offsetForHandoff.value = e.translationY;
            translateYAnim.value = fullY;
          } else {
            // FlatList is at the top. Pulling downward drags the sheet down.
            const effectiveDrag = e.translationY - offsetForHandoff.value;
            if (effectiveDrag > 0) {
              sheetMovedDuringDrag.value = true;
              translateYAnim.value = Math.min(peekY, Math.max(fullY, fullY + effectiveDrag));
              if (isSettledInFullShared.value) isSettledInFullShared.value = false;
            } else {
              translateYAnim.value = fullY;
            }
          }
        } else {
          // Started in DUAL / PEEK / MINI_PEEK mode (native FlatList scroll is disabled -> zero jitter)
          const deltaY = e.translationY - listStartTranslationY.value;
          const target = dragStartY.value + deltaY;
          sheetMovedDuringDrag.value = true;
          if (target <= fullY) {
            // Pushed all the way to FULL: seamlessly continue scrolling overflow without freezing on pull-back!
            translateYAnim.value = fullY;
            currentSnapState.value = 'FULL';
            const maxScroll = Math.max(0, contentHeightShared.value - listHeightShared.value);
            const nextScrollY = Math.min(maxScroll, fullY - target);
            scrollTo(flatListRef, 0, nextScrollY, false);
            const normalized = nextScrollY <= 2 ? 0 : nextScrollY;
            scrollYShared.value = normalized;
            lockedScrollY.value = normalized;
            isAtTopShared.value = normalized <= 2;
          } else {
            if (scrollYShared.value > 0) {
              scrollTo(flatListRef, 0, 0, false);
              scrollYShared.value = 0;
              lockedScrollY.value = 0;
              isAtTopShared.value = true;
            }
            translateYAnim.value = Math.min(peekY, target);
          }
        }
      })
      .onEnd((e) => {
        'worklet';
        if (!isDraggingSheetFromList.value) return;
        isDraggingSheetFromList.value = false;

        if (translateYAnim.value > fullY + 2) {
          const effectiveDelta = dragStartedInFull.value
            ? e.translationY - offsetForHandoff.value
            : e.translationY - listStartTranslationY.value;
          snapToRelease(translateYAnim.value, effectiveDelta, e.velocityY);
        } else if (dragStartedInFull.value && !sheetMovedDuringDrag.value) {
          // Pure native scroll in FULL mode: ensure React snapState is synced, then skip spring
          if (syncedReactSnapState.value !== 'FULL') {
            isSettledInFullShared.value = true;
            runOnJS(onSnapFinishedJS)('FULL');
          }
          return;
        } else {
          snapToRelease(fullY, 0, 0);
          // If user flicked continuously from DUAL past FULL into the list, hand off inertia smoothly
          if (!dragStartedInFull.value && scrollYShared.value > 0) {
            const maxScroll = Math.max(0, contentHeightShared.value - listHeightShared.value);
            const scrollVelocity = -e.velocityY;
            if (maxScroll > 0 && Math.abs(scrollVelocity) > 40) {
              fabDecayScrollY.value = scrollYShared.value;
              isFabDecaying.value = true;
              fabDecayScrollY.value = withDecay(
                {
                  velocity: scrollVelocity,
                  deceleration: MAP_FAB_SCROLL_DECELERATION,
                  clamp: [0, maxScroll],
                  rubberBandEffect: false,
                },
                () => {
                  'worklet';
                  isFabDecaying.value = false;
                }
              );
            }
          }
        }
      })
      .onFinalize((_e, success) => {
        'worklet';
        isDraggingSheetFromList.value = false;
        if (
          translateYAnim.value <= fullY + 2 &&
          currentSnapState.value === 'FULL' &&
          syncedReactSnapState.value !== 'FULL'
        ) {
          isSettledInFullShared.value = true;
          runOnJS(onSnapFinishedJS)('FULL');
        }
        if (!success) {
          const isAtRest =
            Math.abs(translateYAnim.value - fullY) < 2 ||
            Math.abs(translateYAnim.value - dualY) < 2 ||
            Math.abs(translateYAnim.value - peekY) < 2 ||
            Math.abs(translateYAnim.value - miniPeekY) < 2;
          if (!isAtRest) {
            snapToRelease(translateYAnim.value, 0, 0);
          }
        }
      });
  }, [
    fullY,
    dualY,
    peekY,
    miniPeekY,
    translateYAnim,
    dragStartY,
    dragStartScrollY,
    listStartTranslationY,
    sheetMovedDuringDrag,
    dragStartedInFull,
    scrollYShared,
    lockedScrollY,
    isAtTopShared,
    contentHeightShared,
    listHeightShared,
    isDraggingSheetFromList,
    isSettledInFullShared,
    currentSnapState,
    syncedReactSnapState,
    offsetForHandoff,
    isFabDecaying,
    fabDecayScrollY,
    flatListRef,
    snapToRelease,
    onSnapFinishedJS,
  ]);

  const nativeListGesture = useMemo(() => {
    return Gesture.Native();
  }, []);

  const composedListGesture = useMemo(() => {
    return Gesture.Simultaneous(listPanGesture, nativeListGesture);
  }, [listPanGesture, nativeListGesture]);

  const handleSortToggle = () => {
    if (sortOption === 'Recommended') setSortOption('Price: Low');
    else if (sortOption === 'Price: Low') setSortOption('Price: High');
    else setSortOption('Recommended');
  };

  const sortedProperties = useMemo(() => {
    if (!properties || properties.length === 0) return [];
    const copy = [...properties];
    if (sortOption === 'Price: Low') {
      copy.sort((a, b) => (a.price || 0) - (b.price || 0));
    } else if (sortOption === 'Price: High') {
      copy.sort((a, b) => (b.price || 0) - (a.price || 0));
    }
    return copy;
  }, [properties, sortOption]);

  const nounPlural = listType === 'RENT' ? 'rentals' : 'homes';
  const noResultsSubtitle = isMapUpdating
    ? 'Searching this area...'
    : getNoResultsSubtitle({ hasCustomBoundary, activeFilterCount });

  const countText = isZoomedOutTooFar
    ? 'Zoom in to see results'
    : sortedProperties.length === 0
      ? 'No matching results'
      : `${(properties || []).length.toLocaleString()} ${nounPlural} available`;

  const renderItem = useCallback(
    ({ item }: { item: any }) => (
      <View style={styles.cardItemWrapper}>
        <LuxuryPropertyCard
          property={item}
          isSelected={item.id === selectedPropertyId}
          isFavorite={isSaved(item.id)}
          listType={listType}
          shimmerProgress={shimmerProgress}
          onShimmerActiveChange={handleShimmerActiveChange}
          onSelect={onSelectProperty}
          onCheckAvailability={onCheckAvailability}
          onToggleFavorite={onToggleFavorite}
          onLongPressFavorite={onLongPressFavorite}
        />
      </View>
    ),
    [
      selectedPropertyId,
      isSaved,
      listType,
      shimmerProgress,
      handleShimmerActiveChange,
      onSelectProperty,
      onCheckAvailability,
      onToggleFavorite,
      onLongPressFavorite,
    ]
  );

  const listExtraData = useMemo(
    () => ({ savedIds, selectedPropertyId, listType }),
    [savedIds, selectedPropertyId, listType]
  );

  const getItemLayout = useCallback(
    (_data: ArrayLike<any> | null | undefined, index: number) => ({
      length: CARD_ROW_STRIDE,
      offset: CARD_ROW_STRIDE * index,
      index,
    }),
    []
  );

  const handleFloatingMapPress = useCallback(() => {
    if (currentSnapState.value === 'PEEK') return;
    isFabDecaying.value = false;
    cancelAnimation(fabDecayScrollY);
    triggerSelectionHaptic();
    // Instantly trigger GPU spring collapse on the UI thread with zero frame-1 React re-render stall
    currentSnapState.value = 'PEEK';
    isSettledInFullShared.value = false;
    animateToState('PEEK', undefined, () => {
      onSnapFinishedJS('PEEK');
    });
  }, [
    animateToState,
    onSnapFinishedJS,
    isSettledInFullShared,
    currentSnapState,
    isFabDecaying,
    fabDecayScrollY,
  ]);

  const mapButtonTapGesture = useMemo(() => {
    return Gesture.Tap()
      .maxDistance(10)
      .maxDuration(500)
      .shouldCancelWhenOutside(true)
      .hitSlop(MAP_FAB_HIT_SLOP)
      .onBegin(() => {
        'worklet';
        isFabDecaying.value = false;
        cancelAnimation(fabDecayScrollY);
        mapButtonPressScale.value = withDelay(
          60,
          withTiming(0.94, { duration: 75, easing: Easing.out(Easing.quad) })
        );
        mapButtonPressOpacity.value = withDelay(
          60,
          withTiming(0.82, { duration: 75, easing: Easing.out(Easing.quad) })
        );
      })
      .onEnd((_e, success) => {
        'worklet';
        cancelAnimation(mapButtonPressScale);
        cancelAnimation(mapButtonPressOpacity);
        if (mapButtonPressScale.value < 0.995) {
          mapButtonPressScale.value = withTiming(1, {
            duration: 95,
            easing: Easing.out(Easing.cubic),
          });
          mapButtonPressOpacity.value = withTiming(1, {
            duration: 95,
            easing: Easing.out(Easing.cubic),
          });
        } else {
          mapButtonPressScale.value = withSequence(
            withTiming(0.95, { duration: 35, easing: Easing.out(Easing.quad) }),
            withTiming(1, { duration: 70, easing: Easing.out(Easing.cubic) })
          );
          mapButtonPressOpacity.value = withSequence(
            withTiming(0.85, { duration: 35, easing: Easing.out(Easing.quad) }),
            withTiming(1, { duration: 70, easing: Easing.out(Easing.cubic) })
          );
        }
        if (success) {
          runOnJS(handleFloatingMapPress)();
        }
      })
      .onFinalize((_e, success) => {
        'worklet';
        if (!success) {
          cancelAnimation(mapButtonPressScale);
          cancelAnimation(mapButtonPressOpacity);
          if (mapButtonPressScale.value !== 1) {
            mapButtonPressScale.value = withTiming(1, {
              duration: 85,
              easing: Easing.out(Easing.cubic),
            });
          }
          if (mapButtonPressOpacity.value !== 1) {
            mapButtonPressOpacity.value = withTiming(1, {
              duration: 85,
              easing: Easing.out(Easing.cubic),
            });
          }
        }
      });
  }, [
    handleFloatingMapPress,
    isFabDecaying,
    fabDecayScrollY,
    mapButtonPressScale,
    mapButtonPressOpacity,
  ]);

  const mapButtonPanGesture = useMemo(() => {
    return Gesture.Pan()
      .activeOffsetY([-6, 6])
      .failOffsetX([-20, 20])
      .hitSlop(MAP_FAB_HIT_SLOP)
      .onTouchesDown(() => {
        'worklet';
        isFabDecaying.value = false;
        cancelAnimation(fabDecayScrollY);
      })
      .onStart((e) => {
        'worklet';
        cancelAnimation(translateYAnim);
        cancelAnimation(fabDecayScrollY);
        cancelAnimation(mapButtonPressScale);
        cancelAnimation(mapButtonPressOpacity);
        isFabDecaying.value = false;
        mapButtonPressScale.value = 1;
        mapButtonPressOpacity.value = 1;

        dragStartY.value = translateYAnim.value;
        fabDragStartScrollY.value = scrollYShared.value;
        fabDragStartTranslationY.value = e.translationY;
        isDraggingSheetFromList.value = true;
        isDraggingFromMapFab.value = true;

        scrollTo(flatListRef, 0, scrollYShared.value, false);
      })
      .onUpdate((e) => {
        'worklet';
        if (!isDraggingFromMapFab.value) return;

        const deltaY = e.translationY - fabDragStartTranslationY.value;
        const virtualStart = fabDragStartScrollY.value - (dragStartY.value - fullY);
        const rawScrollY = virtualStart - deltaY;
        const maxScroll = Math.max(0, contentHeightShared.value - listHeightShared.value);

        if (rawScrollY >= 0) {
          const nextScrollY = Math.min(maxScroll, rawScrollY);
          translateYAnim.value = fullY;
          scrollTo(flatListRef, 0, nextScrollY, false);
          const normalized = nextScrollY <= 2 ? 0 : nextScrollY;
          scrollYShared.value = normalized;
          lockedScrollY.value = normalized;
          isAtTopShared.value = normalized <= 2;
        } else {
          if (scrollYShared.value > 0) {
            scrollTo(flatListRef, 0, 0, false);
            scrollYShared.value = 0;
            lockedScrollY.value = 0;
            isAtTopShared.value = true;
          }
          const sheetPull = -rawScrollY;
          translateYAnim.value = Math.min(peekY, Math.max(fullY, fullY + sheetPull));
          if (isSettledInFullShared.value) {
            isSettledInFullShared.value = false;
          }
        }
      })
      .onEnd((e) => {
        'worklet';
        if (!isDraggingFromMapFab.value) return;
        isDraggingSheetFromList.value = false;
        isDraggingFromMapFab.value = false;

        const deltaY = e.translationY - fabDragStartTranslationY.value;
        const effectiveSheetDelta = Math.max(0, deltaY - fabDragStartScrollY.value);

        if (translateYAnim.value > fullY + 2 || (scrollYShared.value <= 2 && e.velocityY > 250)) {
          snapToRelease(translateYAnim.value, effectiveSheetDelta, e.velocityY);
        } else {
          const maxScroll = Math.max(0, contentHeightShared.value - listHeightShared.value);
          const scrollVelocity = -e.velocityY;
          if (maxScroll > 0 && Math.abs(scrollVelocity) > 40) {
            fabDecayScrollY.value = scrollYShared.value;
            isFabDecaying.value = true;
            fabDecayScrollY.value = withDecay(
              {
                velocity: scrollVelocity,
                deceleration: MAP_FAB_SCROLL_DECELERATION,
                clamp: [0, maxScroll],
                rubberBandEffect: false,
              },
              () => {
                'worklet';
                isFabDecaying.value = false;
              }
            );
          }
          if (Math.abs(translateYAnim.value - fullY) >= 0.5) {
            snapToRelease(fullY, 0, 0);
          }
        }
      })
      .onFinalize((_e, success) => {
        'worklet';
        isDraggingSheetFromList.value = false;
        isDraggingFromMapFab.value = false;
        if (!success) {
          const isAtRest =
            Math.abs(translateYAnim.value - fullY) < 2 ||
            Math.abs(translateYAnim.value - dualY) < 2 ||
            Math.abs(translateYAnim.value - peekY) < 2 ||
            Math.abs(translateYAnim.value - miniPeekY) < 2;
          if (!isAtRest) {
            snapToRelease(translateYAnim.value, 0, 0);
          }
        }
      });
  }, [
    fullY,
    dualY,
    peekY,
    miniPeekY,
    translateYAnim,
    dragStartY,
    fabDragStartScrollY,
    fabDragStartTranslationY,
    scrollYShared,
    lockedScrollY,
    isAtTopShared,
    contentHeightShared,
    listHeightShared,
    isDraggingSheetFromList,
    isDraggingFromMapFab,
    isSettledInFullShared,
    isFabDecaying,
    fabDecayScrollY,
    mapButtonPressScale,
    mapButtonPressOpacity,
    flatListRef,
    snapToRelease,
  ]);

  const mapButtonGesture = useMemo(() => {
    return Gesture.Race(mapButtonPanGesture, mapButtonTapGesture);
  }, [mapButtonPanGesture, mapButtonTapGesture]);

  return (
    <>
      <Animated.View
        style={[
          styles.sheetContainer,
          {
            height: fullHeight,
            backgroundColor: colors.surface,
            borderTopColor: colors.borderHairline,
          },
          sheetAnimatedStyle,
        ]}
      >

      {/* 0. Anchored Floating Action HUD Row: Layer | Draw | Recenter | Save Search */}
      {!hideHud && (
      <Animated.View
        style={[
          styles.anchoredHudContainer,
          hudAnimatedStyle,
        ]}
        pointerEvents={isFullSettled ? 'none' : 'box-none'}
      >
        <MapBottomHudBar
          mapType={mapType}
          onToggleMapType={onToggleMapType}
          isDrawingMode={isDrawingMode}
          hasCustomBoundary={hasCustomBoundary}
          onStartDraw={onStartDraw}
          onRecenter={onRecenter}
          locateMode={locateMode}
          locateFeedback={locateFeedback}
          isSearchSaved={isSearchSaved}
          onToggleSaveSearch={handleToggleSaveSearch}
        />
      </Animated.View>
      )}

      {/* 1C. Subheader Row & Feed Container */}
      <Animated.View
        style={[
          styles.mainContentContainer,
          { height: Math.max(200, fullHeight - fullDockY) },
          contentDockingStyle,
        ]}
      >
        {/* Subheader Row: GPU-only fading grab handle in FULL, cross-fade text */}
        <GestureDetector gesture={subHeaderGesture}>
          <View style={styles.subHeaderRowContainer}>
            {/* Grab handle container: absolutely positioned so fade/scale never triggers Yoga layout */}
            <Animated.View
              style={[
                styles.grabHandleContainer,
                handleBarAnimatedStyle,
              ]}
              pointerEvents={isFullSettled ? 'none' : 'box-none'}
            >
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleHeaderPress}
                style={styles.grabHandleArea}
                disabled={isFullSettled}
              >
                <View style={[styles.grabHandle, { backgroundColor: colors.borderHairline }]} />
              </TouchableOpacity>
            </Animated.View>

            {isNoResults ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleHeaderPress}
                disabled={isFullSettled}
                style={styles.noResultsHeaderWrapper}
              >
                <Text style={[styles.noResultsHeaderTitle, { color: colors.inkPrimary }]}>
                  No matching results
                </Text>
                <Text
                  style={[styles.noResultsHeaderSubtitle, { color: colors.inkSecondary }]}
                  numberOfLines={2}
                >
                  {noResultsSubtitle}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.headerContentWrapper}>
                {/* Layer A (PEEK / DUAL): Centered Count Available */}
                <Animated.View
                  style={[
                    styles.countSubheaderLayer,
                    countRowAnimatedStyle,
                  ]}
                  pointerEvents={isFullSettled ? 'none' : 'auto'}
                >
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={isZoomedOutTooFar && onZoomInPress ? onZoomInPress : handleHeaderPress}
                    style={styles.headerRow}
                  >
                    {isZoomedOutTooFar ? (
                      <>
                        <Ionicons
                          name="search-outline"
                          size={16}
                          color={colors.brandPrimary}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={[styles.headerTitle, { color: colors.brandPrimary }]}>
                          Zoom in to see results
                        </Text>
                      </>
                    ) : isLoading || isMapUpdating ? (
                      <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>
                        Loading...
                      </Text>
                    ) : (
                      <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>
                        {countText}
                      </Text>
                    )}
                  </TouchableOpacity>
                </Animated.View>

                {/* Layer B (FULL): Sort: {sortOption} ⇅ | Save Search */}
                <Animated.View
                  style={[
                    styles.sortSubheaderLayer,
                    sortRowAnimatedStyle,
                  ]}
                  pointerEvents={isFullSettled ? 'auto' : 'none'}
                >
                  <TouchableOpacity
                    style={styles.zillowSortButton}
                    onPress={handleSortToggle}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.zillowSortText, { color: colors.brandPrimary }]}>
                      Sort: {sortOption}
                    </Text>
                    <Ionicons
                      name="swap-vertical"
                      size={14}
                      color={colors.brandPrimary}
                      style={{ marginLeft: 4 }}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.zillowSaveButton}
                    onPress={handleToggleSaveSearch}
                    activeOpacity={0.7}
                  >
                    <View style={styles.zillowSaveIconWrap}>
                      <SaveSearchHeartLensIcon
                        saved={isSearchSaved}
                        size={17}
                        color={colors.brandPrimary}
                        heartColor={colors.heartActive}
                      />
                    </View>
                    <Text style={[styles.zillowSaveText, { color: colors.brandPrimary }]}>
                      {isSearchSaved ? 'Saved' : 'Save search'}
                    </Text>
                  </TouchableOpacity>
                </Animated.View>
              </View>
            )}
          </View>
        </GestureDetector>

        {/* Compact Body: divider + feed shift up 10px smoothly in FULL mode */}
        <Animated.View style={[styles.compactBodyWrap, fullCompactBodyStyle]}>
          {/* Crisp hairline below Sort/Save row (visible throughout FULL mode, hidden in PEEK & DUAL) */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.headerDivider,
              { backgroundColor: colors.borderHairline },
              headerDividerAnimatedStyle,
            ]}
          />

          {/* Property Cards Feed */}
          <Animated.View
            style={[
              styles.listWrapper,
              listContentAnimatedStyle,
              { overflow: 'hidden' },
            ]}
          >
          <GestureDetector gesture={composedListGesture}>
            <AnimatedFlatList
              ref={flatListRef}
              data={isLoading ? EMPTY_LOADING_LIST : sortedProperties}
              extraData={listExtraData}
              keyExtractor={(item: any) => String(item?.id)}
              getItemLayout={getItemLayout}
              showsVerticalScrollIndicator={false}
              onScroll={scrollHandler}
              onLayout={(e) => {
                listHeightShared.value = e.nativeEvent.layout.height;
              }}
              onContentSizeChange={(_w, h) => {
                contentHeightShared.value = h;
              }}
              scrollEventThrottle={16}
              overScrollMode="never"
              bounces={false}
              initialNumToRender={8}
              maxToRenderPerBatch={10}
              updateCellsBatchingPeriod={16}
              windowSize={15}
              removeClippedSubviews={false}
              decelerationRate="normal"
              scrollEnabled={isFullSettled}
              contentContainerStyle={[
                styles.listContent,
                {
                  paddingTop: isNoResults ? 2 : 10,
                  paddingBottom: Math.max(insets.bottom, 12) + (isNoResults ? 88 : 72),
                },
              ]}
              renderItem={renderItem}
              ListEmptyComponent={
                isLoading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator
                      size="small"
                      color={colors.brandPrimary}
                      style={styles.loadingSpinner}
                    />
                    <Text style={[styles.loadingTitle, { color: colors.inkSecondary }]}>
                      Loading properties...
                    </Text>
                  </View>
                ) : isZoomedOutTooFar ? (
                  <View style={styles.emptyContainer}>
                    <Ionicons
                      name="search-circle-outline"
                      size={44}
                      color={colors.brandPrimary}
                      style={{ marginBottom: 8 }}
                    />
                    <Text style={[styles.emptyTitle, { color: colors.inkPrimary }]}>
                      Zoom in to see results
                    </Text>
                    <Text style={[styles.emptySubtitle, { color: colors.inkSecondary }]}>
                      Zoom closer into a city or neighborhood to view available listings on the map.
                    </Text>
                    {onZoomInPress ? (
                      <TouchableOpacity
                        style={[styles.zoomInEmptyButton, { backgroundColor: colors.brandPrimary }]}
                        onPress={onZoomInPress}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.zoomInEmptyButtonText, { color: colors.brandForeground }]}>
                          Zoom in
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : (
                  <EmptyPropertyListState
                    listType={listType}
                    searchQuery={searchQuery}
                    regionName={regionName}
                    activeFilterCount={activeFilterCount}
                    hasCustomBoundary={hasCustomBoundary}
                    showHero={false}
                    onOpenFilters={onOpenFilters}
                    onOpenSearchModal={onOpenSearchModal}
                    onClearSearch={onClearSearch}
                    onExpandSearchArea={onExpandSearchArea}
                  />
                )
              }
            />
          </GestureDetector>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Animated.View>

    {/* GPU-only top corner cap in FULL mode: keeps sheetContainer borderRadius static (zero shadow/clip re-rasterization) */}
    <Animated.View
      pointerEvents="none"
      style={[
        styles.fullTopCap,
        { backgroundColor: colors.surface },
        fullTopCapAnimatedStyle,
      ]}
    />

    {/* When in FULL: Floating bottom pill [ 🗺️ Map ] */}
    <Animated.View
      style={[
        styles.floatingMapPillWrap,
        {
          bottom: Math.max(insets.bottom, 12) + 16,
        },
        bottomMapButtonAnimatedStyle,
      ]}
      pointerEvents={isFullSettled ? 'auto' : 'none'}
    >
      <GestureDetector gesture={mapButtonGesture}>
        <Animated.View
          style={[
            styles.floatingMapPill,
            {
              backgroundColor: colors.executiveBg,
              borderColor: colors.glassDarkBorder,
            },
            mapButtonPressStyle,
          ]}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Show Map"
        >
          <Ionicons
            name="map"
            size={14.5}
            color={colors.executiveText}
            style={styles.floatingMapIcon}
          />
          <Text style={[styles.floatingMapPillText, { color: colors.executiveText }]}>Map</Text>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
    </>
  );
};

export const MobileTriStateBottomSheet = React.memo(MobileTriStateBottomSheetComponent);
MobileTriStateBottomSheet.displayName = 'MobileTriStateBottomSheet';

const styles = StyleSheet.create({
  sheetContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowRadius: 14,
    shadowOpacity: 0.12,
    elevation: 6,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    zIndex: 40,
    overflow: 'visible',
  },
  fullTopCap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 32,
    zIndex: 41,
  },
  mainContentContainer: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  compactBodyWrap: {
    flex: 1,
    width: '100%',
    marginBottom: -10,
  },
  listWrapper: {
    flex: 1,
    width: '100%',
  },
  subHeaderRowContainer: {
    position: 'relative',
    backgroundColor: 'transparent',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    width: '100%',
  },
  grabHandleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
    zIndex: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  grabHandleArea: {
    width: '100%',
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContentWrapper: {
    height: 48,
    position: 'relative',
    width: '100%',
    justifyContent: 'center',
  },
  countSubheaderLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    height: 48,
    paddingTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortSubheaderLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  headerDivider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  zillowSortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  zillowSortText: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    includeFontPadding: false,
  },
  noResultsHeaderWrapper: {
    width: '100%',
    paddingTop: 24,
    paddingBottom: 16,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noResultsHeaderTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.3,
    lineHeight: 22,
    includeFontPadding: false,
    textAlign: 'center',
  },
  noResultsHeaderSubtitle: {
    marginTop: 6,
    fontSize: 13.5,
    lineHeight: 19,
    letterSpacing: -0.1,
    textAlign: 'center',
    includeFontPadding: false,
  },
  zillowSaveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  zillowSaveIconWrap: {
    marginRight: 5,
  },
  zillowSaveText: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    includeFontPadding: false,
  },
  anchoredHudContainer: {
    position: 'absolute',
    bottom: '100%',
    marginBottom: 12,
    left: 16,
    right: 16,
    zIndex: 45,
    overflow: 'visible',
  },
  grabHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    height: '100%',
    width: '100%',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    textAlign: 'center',
    lineHeight: 20,
    includeFontPadding: false,
  },
  listContent: {
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
  },
  loadingSpinner: {
    marginBottom: 10,
  },
  loadingTitle: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  cardItemWrapper: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: CARD_ITEM_GAP,
  },
  cardContainer: {
    width: CARD_WIDTH,
    height: CARD_ITEM_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
  },
  cardImageWrapper: {
    width: '100%',
    height: 200,
    position: 'relative',
  },
  cardImageSlide: {
    width: CARD_INNER_WIDTH,
    height: 200,
  },
  cardPressedOpacity: {
    opacity: 0.9,
  },
  cardImagePlaceholder: {
    width: CARD_INNER_WIDTH,
    height: 200,
  },
  badgeWrapper: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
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
  videoMicroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
  },
  cardHeartBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(18, 17, 16, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.26)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeartBtnPressed: {
    opacity: 0.85,
  },
  cardHeartHalo: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
  },
  cardBody: {
    padding: 14,
  },
  priceRow: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
  },
  priceValue: {
    fontSize: 20,
    lineHeight: 26,
    includeFontPadding: false,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  priceBadgesRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reraMicroPill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  reraMicroText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  totalMonthlyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  totalMonthlyText: {
    fontSize: 11,
    fontWeight: '600',
  },
  specsText: {
    height: 19,
    lineHeight: 19,
    includeFontPadding: false,
    fontSize: 13.5,
    fontWeight: '600',
    marginBottom: 4,
  },
  addressText: {
    height: 18,
    lineHeight: 18,
    includeFontPadding: false,
    fontSize: 12.5,
    fontWeight: '500',
    marginBottom: 12,
  },
  actionRow: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  availabilityButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  availabilityButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  floatingMapPillWrap: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 999,
    elevation: 30,
  },
  floatingMapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 32,
    borderWidth: 1,
  },
  floatingMapIcon: {
    marginRight: 6,
  },
  floatingMapPillText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  zoomInEmptyButton: {
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  zoomInEmptyButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

export default MobileTriStateBottomSheet;
