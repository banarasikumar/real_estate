import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Share,
  Platform,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  withSequence,
  withSpring,
  SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CategorizedMediaItem } from '../../types/propertyDetails';
import { formatINRCompact } from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';

export const HERO_HEIGHT = 320;
const MAX_PAGINATION_DOTS = 7;

export interface PropertyStickyNavBarProps {
  scrollY?: SharedValue<number>;
  title?: string;
  price?: number;
  formattedPrice?: string;
  compactPrice?: string;
  propertyId?: string;
  isSaved?: boolean;
  onToggleSave?: () => void;
  onBack?: () => void;
  heroHeight?: number;
  pinToTop?: boolean;
}

export function PropertyStickyNavBar({
  scrollY,
  title = 'Property Details',
  price,
  formattedPrice,
  compactPrice,
  propertyId,
  isSaved = false,
  onToggleSave,
  onBack,
  heroHeight = HERO_HEIGHT,
  pinToTop = false,
}: PropertyStickyNavBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const internalScrollY = useSharedValue(0);
  const activeScrollY = scrollY ?? internalScrollY;

  const heartScale = useSharedValue(1);

  const handleToggleHeart = useCallback(() => {
    triggerSelectionHaptic();
    heartScale.value = withSequence(
      withSpring(1.28, { damping: 8, stiffness: 380 }),
      withSpring(1.0, { damping: 12, stiffness: 280 })
    );
    onToggleSave?.();
  }, [heartScale, onToggleSave]);

  const animatedHeartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  const handleBack = useCallback(() => {
    triggerSelectionHaptic();
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }, [onBack, router]);

  const handleShare = useCallback(async () => {
    triggerSelectionHaptic();
    try {
      const shareUrl = propertyId
        ? `https://seeker.app/property/${propertyId}`
        : 'https://seeker.app';
      const priceLabel = formattedPrice || compactPrice || (price ? formatINRCompact(price) : '');
      const headline = priceLabel ? `${title} (${priceLabel})` : title;
      await Share.share({
        title: title || 'Property Details',
        message: `Check out this residence: ${headline}\n${shareUrl}`,
        url: shareUrl,
      });
    } catch (err) {
      console.error('Error sharing property:', err);
    }
  }, [title, propertyId, formattedPrice, compactPrice, price]);

  const topInset = insets.top > 0 ? insets.top : 12;
  const navTotalHeight = topInset + 54;
  const threshold = Math.max(80, heroHeight - navTotalHeight);

  // GPU-only opacity fade for solid white header layer & hairline border
  const animatedSolidBgStyle = useAnimatedStyle(() => {
    const y = activeScrollY.value;
    const opacity = interpolate(y, [threshold - 44, threshold], [0, 1], Extrapolation.CLAMP);
    return { opacity };
  });

  // Optional scroll-compensation transform only when rendered inside ScrollView
  const animatedNavRootStyle = useAnimatedStyle(() => {
    const translateY = pinToTop ? Math.max(0, activeScrollY.value) : 0;
    return {
      transform: [{ translateY }],
    };
  });

  // Animated Price & Title in sticky navbar
  const animatedNavContentStyle = useAnimatedStyle(() => {
    const y = activeScrollY.value;
    const opacity = interpolate(y, [threshold - 28, threshold + 8], [0, 1], Extrapolation.CLAMP);
    const translateY = interpolate(y, [threshold - 28, threshold + 8], [6, 0], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  // Glassmorphic buttons fade subtly into light slate surface once header turns white
  const animatedButtonOverlayStyle = useAnimatedStyle(() => {
    const y = activeScrollY.value;
    const solidProgress = interpolate(y, [threshold - 32, threshold], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: solidProgress,
    };
  });

  const displayCompactPrice =
    compactPrice || (price ? formatINRCompact(price) : formattedPrice);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.stickyNavBar,
        {
          paddingTop: topInset,
          height: navTotalHeight,
        },
        animatedNavRootStyle,
      ]}
    >
      {/* Solid white scrolled backdrop (GPU opacity only, zero Android flicker) */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.solidNavBackdrop, animatedSolidBgStyle]}
      />

      <View style={styles.navBarInner} pointerEvents="box-none">
        {/* Back Button */}
        <View style={styles.navButtonFrame}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.navButtonSolidBg, animatedButtonOverlayStyle]}
          />
          <TouchableOpacity
            onPress={handleBack}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.touchableButton}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color="#0f172a" />
          </TouchableOpacity>
        </View>

        {/* Center: Compact INR Price + 1-line Title */}
        <Animated.View
          style={[styles.navCenterContent, animatedNavContentStyle]}
          pointerEvents="none"
        >
          {displayCompactPrice ? (
            <Text style={styles.navPriceText} numberOfLines={1}>
              {displayCompactPrice}
            </Text>
          ) : null}
          <Text style={styles.navTitle} numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>

        {/* Right Action Buttons: Share & Save */}
        <View style={styles.navRightActions}>
          <View style={styles.navButtonFrame}>
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                styles.navButtonSolidBg,
                animatedButtonOverlayStyle,
              ]}
            />
            <TouchableOpacity
              onPress={handleShare}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.touchableButton}
              activeOpacity={0.72}
              accessibilityRole="button"
              accessibilityLabel="Share property"
            >
              <Ionicons
                name={Platform.OS === 'ios' ? 'share-outline' : 'share-social-outline'}
                size={19}
                color="#0f172a"
              />
            </TouchableOpacity>
          </View>

          <Animated.View style={[styles.navButtonFrame, animatedHeartStyle]}>
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                styles.navButtonSolidBg,
                animatedButtonOverlayStyle,
              ]}
            />
            <TouchableOpacity
              onPress={handleToggleHeart}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.touchableButton}
              activeOpacity={0.72}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? 'Remove from saved' : 'Save property'}
            >
              <Ionicons
                name={isSaved ? 'heart' : 'heart-outline'}
                size={20}
                color={isSaved ? '#e11d48' : '#0f172a'}
              />
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

export interface PropertyHeroParallaxCarouselProps {
  media:
    | CategorizedMediaItem[]
    | { id?: string; url: string; category?: string; caption?: string }[];
  title?: string;
  price?: number;
  formattedPrice?: string;
  compactPrice?: string;
  propertyId?: string;
  isSaved?: boolean;
  onToggleSave?: () => void;
  onOpenGallery?: (initialIndex: number) => void;
  onBack?: () => void;
  scrollY?: SharedValue<number>;
  heroHeight?: number;
  showStickyNav?: boolean;
  pinToTop?: boolean;
}

const DEFAULT_HERO_SLIDES: CategorizedMediaItem[] = [
  {
    id: 'fallback-hero-1',
    url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=85',
    category: 'Exterior',
  },
];

interface HeroSlideImageProps {
  url: string;
  width: number;
  height: number;
  isFirst: boolean;
  onPress: () => void;
}

const HeroSlideImage = React.memo<HeroSlideImageProps>(({ url, width, height, isFirst, onPress }) => {
  return (
    <TouchableOpacity
      activeOpacity={0.96}
      onPress={onPress}
      style={{ width, height, backgroundColor: '#e2e8f0' }}
    >
      <Image
        source={{ uri: url }}
        fadeDuration={isFirst ? 100 : 160}
        style={{ width, height }}
        resizeMode="cover"
      />
    </TouchableOpacity>
  );
});

HeroSlideImage.displayName = 'HeroSlideImage';

export function PropertyHeroParallaxCarousel({
  media,
  title = 'Property Details',
  price,
  formattedPrice,
  compactPrice,
  propertyId,
  isSaved = false,
  onToggleSave,
  onOpenGallery,
  onBack,
  scrollY,
  heroHeight = HERO_HEIGHT,
  showStickyNav = false,
  pinToTop = false,
}: PropertyHeroParallaxCarouselProps) {
  const { width: screenWidth } = useWindowDimensions();
  const internalScrollY = useSharedValue(0);
  const activeScrollY = scrollY ?? internalScrollY;

  const [activeIndex, setActiveIndex] = useState(0);
  const carouselRef = useRef<FlatList<any>>(null);

  const mediaList = media && media.length > 0 ? media : DEFAULT_HERO_SLIDES;
  const totalPhotos = mediaList.length;
  const currentItem = mediaList[activeIndex] || mediaList[0];

  const handleCarouselScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (screenWidth <= 0) return;
      const offsetX = event.nativeEvent.contentOffset.x;
      const page = Math.max(0, Math.min(totalPhotos - 1, Math.round(offsetX / screenWidth)));
      if (page !== activeIndex) {
        setActiveIndex(page);
      }
    },
    [activeIndex, screenWidth, totalPhotos]
  );

  // Smooth scroll parallax & pull-down zoom scale on hero container
  const animatedHeroContainerStyle = useAnimatedStyle(() => {
    const y = activeScrollY.value;

    if (y < 0) {
      const scale = interpolate(y, [-180, 0], [1.45, 1.0], Extrapolation.CLAMP);
      const translateY = y / 2;
      return {
        transform: [{ translateY }, { scale }],
      };
    }

    const translateY = interpolate(
      y,
      [0, heroHeight],
      [0, heroHeight * 0.38],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateY }],
    };
  });

  const handleOpenActiveGallery = useCallback(() => {
    triggerSelectionHaptic();
    onOpenGallery?.(activeIndex);
  }, [activeIndex, onOpenGallery]);

  // Pagination dots capped cleanly at MAX_PAGINATION_DOTS
  const dotCount = Math.min(totalPhotos, MAX_PAGINATION_DOTS);
  const activeDotIndex =
    totalPhotos <= MAX_PAGINATION_DOTS
      ? activeIndex
      : Math.min(
          dotCount - 1,
          Math.round((activeIndex / Math.max(1, totalPhotos - 1)) * (dotCount - 1))
        );

  return (
    <View style={[styles.rootContainer, { width: screenWidth, height: heroHeight }]}>
      <Animated.View
        style={[
          styles.heroAnimatedWrapper,
          { width: screenWidth, height: heroHeight },
          animatedHeroContainerStyle,
        ]}
      >
        <FlatList
          ref={carouselRef}
          data={mediaList}
          keyExtractor={(item, index) => item.id || `hero-media-${index}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          directionalLockEnabled
          nestedScrollEnabled
          scrollEventThrottle={16}
          decelerationRate="fast"
          bounces={false}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={2}
          onScroll={handleCarouselScroll}
          onMomentumScrollEnd={handleCarouselScroll}
          getItemLayout={(_, index) => ({
            length: screenWidth,
            offset: screenWidth * index,
            index,
          })}
          renderItem={({ item, index }) => (
            <HeroSlideImage
              url={item.url}
              width={screenWidth}
              height={heroHeight}
              isFirst={index === 0}
              onPress={() => {
                triggerSelectionHaptic();
                onOpenGallery?.(index);
              }}
            />
          )}
        />

        {/* Smooth Gradient Scrims (no hard rectangular edges) */}
        <LinearGradient
          colors={['rgba(15, 23, 42, 0.56)', 'rgba(15, 23, 42, 0.16)', 'rgba(15, 23, 42, 0)']}
          locations={[0, 0.55, 1]}
          style={styles.topScrim}
          pointerEvents="none"
        />
        <LinearGradient
          colors={['rgba(15, 23, 42, 0)', 'rgba(15, 23, 42, 0.24)', 'rgba(15, 23, 42, 0.64)']}
          locations={[0, 0.5, 1]}
          style={styles.bottomScrim}
          pointerEvents="none"
        />

        {/* Unobstructed Bottom Overlay Bar */}
        <View style={styles.bottomOverlayRow} pointerEvents="box-none">
          {/* Bottom-Left: Active Room Category Tag */}
          <View style={styles.bottomLeftSlot} pointerEvents="none">
            {currentItem?.category ? (
              <View style={styles.roomCategoryPill}>
                <Text style={styles.roomCategoryText} numberOfLines={1}>
                  {currentItem.category}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Bottom-Center: Pagination Dots */}
          {dotCount > 1 ? (
            <View style={styles.paginationDotsRow} pointerEvents="none">
              {Array.from({ length: dotCount }).map((_, idx) => {
                const isActive = idx === activeDotIndex;
                return (
                  <View
                    key={`hero-dot-${idx}`}
                    style={[
                      styles.paginationDot,
                      isActive ? styles.paginationDotActive : styles.paginationDotInactive,
                    ]}
                  />
                );
              })}
            </View>
          ) : (
            <View />
          )}

          {/* Bottom-Right: Tappable Photo Count Badge */}
          <View style={styles.bottomRightSlot}>
            <TouchableOpacity
              activeOpacity={0.82}
              style={styles.counterPill}
              onPress={handleOpenActiveGallery}
              accessibilityRole="button"
              accessibilityLabel={`View all ${totalPhotos} photos`}
            >
              <Ionicons
                name="images-outline"
                size={13}
                color="#ffffff"
                style={styles.counterIcon}
              />
              <Text style={styles.counterText}>
                {activeIndex + 1} / {totalPhotos}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>

      {showStickyNav && (
        <PropertyStickyNavBar
          scrollY={activeScrollY}
          title={title}
          price={price}
          formattedPrice={formattedPrice}
          compactPrice={compactPrice}
          propertyId={propertyId}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
          onBack={onBack}
          heroHeight={heroHeight}
          pinToTop={pinToTop}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    backgroundColor: '#0f172a',
    overflow: 'hidden',
  },
  heroAnimatedWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 112,
  },
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 92,
  },
  bottomOverlayRow: {
    position: 'absolute',
    bottom: 14,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomLeftSlot: {
    flex: 1,
    alignItems: 'flex-start',
  },
  roomCategoryPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  roomCategoryText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  paginationDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  paginationDot: {
    height: 5,
    borderRadius: 2.5,
  },
  paginationDotActive: {
    width: 16,
    backgroundColor: '#ffffff',
  },
  paginationDotInactive: {
    width: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
  },
  bottomRightSlot: {
    flex: 1,
    alignItems: 'flex-end',
  },
  counterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.74)',
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  counterIcon: {
    marginRight: 5,
  },
  counterText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    fontVariant: ['tabular-nums'],
  },
  stickyNavBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    elevation: 12,
    justifyContent: 'center',
  },
  solidNavBackdrop: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  navBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 48,
  },
  navButtonFrame: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  navButtonSolidBg: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 20,
  },
  touchableButton: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCenterContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  navPriceText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  navTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748b',
    textAlign: 'center',
    marginTop: 0.5,
  },
  navRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
