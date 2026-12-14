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
  Pressable,
  ScrollView,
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
  withTiming,
  SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SPRINGS } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { CategorizedMediaItem } from '../../types/propertyDetails';
import { formatINRCompact } from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';

export const HERO_HEIGHT = 376;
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
  onLongPressSave?: () => void;
  onBack?: () => void;
  onPressAI?: () => void;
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
  onLongPressSave,
  onBack,
  onPressAI,
  heroHeight = HERO_HEIGHT,
  pinToTop = false,
}: PropertyStickyNavBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, isDark } = useAppTheme();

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
  const threshold = Math.max(80, heroHeight - navTotalHeight - 24);

  const animatedSolidBgStyle = useAnimatedStyle(() => {
    const y = activeScrollY.value;
    const progress = interpolate(y, [threshold - 56, threshold], [0, 1], Extrapolation.CLAMP);
    const opacity = progress * progress * (3 - 2 * progress);
    return { opacity };
  });

  const animatedNavRootStyle = useAnimatedStyle(() => {
    const translateY = pinToTop ? Math.max(0, activeScrollY.value) : 0;
    return {
      transform: [{ translateY }],
    };
  });

  const animatedNavContentStyle = useAnimatedStyle(() => {
    const y = activeScrollY.value;
    const opacity = interpolate(y, [threshold - 28, threshold + 8], [0, 1], Extrapolation.CLAMP);
    const translateY = interpolate(y, [threshold - 28, threshold + 8], [6, 0], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const animatedButtonOverlayStyle = useAnimatedStyle(() => {
    const y = activeScrollY.value;
    const solidProgress = interpolate(y, [threshold - 32, threshold], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: solidProgress,
    };
  });

  const displayCompactPrice =
    compactPrice || (price ? formatINRCompact(price) : formattedPrice);

  const floatingIconColor = isDark ? colors.inkPrimary : '#1C1917';
  const floatingFrameBg = isDark ? 'rgba(24, 22, 20, 0.88)' : 'rgba(255, 255, 255, 0.92)';
  const floatingFrameBorder = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(28, 25, 23, 0.12)';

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
      {/* Solid scrolled backdrop */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.solidNavBackdrop,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.borderHairline,
            shadowColor: isDark ? '#000000' : '#1C1917',
          },
          animatedSolidBgStyle,
        ]}
      />

      <View style={styles.navBarInner} pointerEvents="box-none">
        {/* Back Button */}
        <View
          style={[
            styles.navButtonFrame,
            { backgroundColor: floatingFrameBg, borderColor: floatingFrameBorder },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.navButtonSolidBg,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderHairline,
              },
              animatedButtonOverlayStyle,
            ]}
          />
          <TouchableOpacity
            onPress={handleBack}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.touchableButton}
            activeOpacity={0.72}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color={floatingIconColor} />
          </TouchableOpacity>
        </View>

        {/* Center: Compact Price + 1-line Title */}
        <Animated.View
          style={[styles.navCenterContent, animatedNavContentStyle]}
          pointerEvents="none"
        >
          {displayCompactPrice ? (
            <Text style={[styles.navPriceText, { color: colors.inkPrimary }]} numberOfLines={1}>
              {displayCompactPrice}
            </Text>
          ) : null}
          <Text style={[styles.navTitle, { color: colors.inkSecondary }]} numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>

        {/* Right Action Pill: Grouped [Heart | Share] + AI Sparkle */}
        <View style={styles.navRightActions}>
          <View
            style={[
              styles.groupedActionPill,
              { backgroundColor: floatingFrameBg, borderColor: floatingFrameBorder },
            ]}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: 20,
                },
                animatedButtonOverlayStyle,
              ]}
            />
            <Animated.View style={animatedHeartStyle}>
              <TouchableOpacity
                onPress={handleToggleHeart}
                onLongPress={
                  onLongPressSave
                    ? () => {
                        triggerSelectionHaptic();
                        onLongPressSave();
                      }
                    : undefined
                }
                delayLongPress={300}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
                style={styles.groupedIconBtn}
                activeOpacity={0.72}
                accessibilityRole="button"
                accessibilityLabel={isSaved ? 'Remove from saved' : 'Save property'}
              >
                <Ionicons
                  name={isSaved ? 'heart' : 'heart-outline'}
                  size={19}
                  color={isSaved ? colors.heartActive : floatingIconColor}
                />
              </TouchableOpacity>
            </Animated.View>

            <View style={[styles.groupedDivider, { backgroundColor: floatingFrameBorder }]} />

            <TouchableOpacity
              onPress={handleShare}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
              style={styles.groupedIconBtn}
              activeOpacity={0.72}
              accessibilityRole="button"
              accessibilityLabel="Share property"
            >
              <Ionicons
                name={Platform.OS === 'ios' ? 'share-outline' : 'share-social-outline'}
                size={18}
                color={floatingIconColor}
              />
            </TouchableOpacity>
          </View>

          {onPressAI && (
            <TouchableOpacity
              onPress={() => {
                triggerSelectionHaptic();
                onPressAI();
              }}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel="Ask property AI concierge"
              style={[
                styles.aiButtonCircle,
                {
                  backgroundColor: colors.brandPrimary,
                  shadowColor: colors.brandPrimary,
                },
              ]}
            >
              <Ionicons name="sparkles" size={16} color={colors.brandForeground} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

export type MediaPillKind = 'video' | '360' | 'plan' | '3d';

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
  onLongPressSave?: () => void;
  onOpenGallery?: (initialIndex: number) => void;
  onBack?: () => void;
  onPressAI?: () => void;
  videoCount?: number;
  panoramaCount?: number;
  hasFloorPlan?: boolean;
  has3DTour?: boolean;
  onOpenVideo?: () => void;
  onOpen360?: () => void;
  onOpenFloorPlan?: () => void;
  onOpen3DTour?: () => void;
  onUnavailablePress?: (kind: MediaPillKind) => void;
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
      style={{ width, height, backgroundColor: '#1C1917' }}
    >
      <Image
        source={{ uri: url }}
        fadeDuration={isFirst ? 0 : 140}
        style={{ width, height }}
        resizeMode="cover"
      />
    </TouchableOpacity>
  );
});

HeroSlideImage.displayName = 'HeroSlideImage';

interface AnimatedMediaPillProps {
  kind: MediaPillKind;
  label: string;
  iconLib: 'ion' | 'mci';
  iconName: string;
  iconSize: number;
  available: boolean;
  onPressAvailable?: () => void;
  onPressUnavailable?: (kind: MediaPillKind) => void;
}

const AnimatedMediaPill = React.memo<AnimatedMediaPillProps>(
  ({
    kind,
    label,
    iconLib,
    iconName,
    iconSize,
    available,
    onPressAvailable,
    onPressUnavailable,
  }) => {
    const pressScale = useSharedValue(1);
    const nudgeX = useSharedValue(0);

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: nudgeX.value }, { scale: pressScale.value }],
    }));

    const fgColor = available ? '#FFFFFF' : 'rgba(255, 255, 255, 0.50)';

    return (
      <Animated.View style={animatedStyle}>
        <Pressable
          onPressIn={() => {
            pressScale.value = withSpring(0.93, SPRINGS.iosButtonPress);
          }}
          onPressOut={() => {
            pressScale.value = withSpring(1, SPRINGS.iosButtonPress);
          }}
          onPress={() => {
            triggerSelectionHaptic();
            if (available) {
              onPressAvailable?.();
            } else {
              nudgeX.value = withSequence(
                withTiming(-3.5, { duration: 45 }),
                withTiming(3.5, { duration: 55 }),
                withSpring(0, SPRINGS.iosButtonPress)
              );
              onPressUnavailable?.(kind);
            }
          }}
          style={[
            styles.mediaGlassPill,
            available ? styles.mediaGlassPillActive : styles.mediaGlassPillDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel={available ? label : `${label} (unavailable)`}
          accessibilityState={{ disabled: !available }}
        >
          {iconLib === 'mci' ? (
            <MaterialCommunityIcons name={iconName as any} size={iconSize} color={fgColor} />
          ) : (
            <Ionicons name={iconName as any} size={iconSize} color={fgColor} />
          )}
          <Text
            style={[
              styles.mediaGlassText,
              !available && styles.mediaGlassTextDisabled,
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </Pressable>
      </Animated.View>
    );
  }
);

AnimatedMediaPill.displayName = 'AnimatedMediaPill';

export function PropertyHeroParallaxCarousel({
  media,
  title = 'Property Details',
  price,
  formattedPrice,
  compactPrice,
  propertyId,
  isSaved = false,
  onToggleSave,
  onLongPressSave,
  onOpenGallery,
  onBack,
  onPressAI,
  videoCount = 0,
  panoramaCount = 0,
  hasFloorPlan = true,
  has3DTour = false,
  onOpenVideo,
  onOpen360,
  onOpenFloorPlan,
  onOpen3DTour,
  onUnavailablePress,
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
      [0, heroHeight * 0.36],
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

        {/* Subtle Scrims */}
        <LinearGradient
          colors={['rgba(28, 25, 23, 0.56)', 'rgba(28, 25, 23, 0.14)', 'rgba(28, 25, 23, 0)']}
          locations={[0, 0.55, 1]}
          style={styles.topScrim}
          pointerEvents="none"
        />
        <LinearGradient
          colors={['rgba(28, 25, 23, 0)', 'rgba(28, 25, 23, 0.28)', 'rgba(28, 25, 23, 0.72)']}
          locations={[0, 0.45, 1]}
          style={styles.bottomScrim}
          pointerEvents="none"
        />

        {/* Pagination Dots slightly above Media Switcher Bar */}
        {dotCount > 1 && (
          <View style={styles.paginationDotsWrap} pointerEvents="none">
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
        )}

        {/* Always-Visible 4-Tier Media Switcher Pills + Photo Counter (above overlapping sheet) */}
        <View style={styles.bottomOverlayRow} pointerEvents="box-none">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            bounces={false}
            style={styles.mediaPillsScroll}
            contentContainerStyle={styles.mediaPillsRow}
          >
            <AnimatedMediaPill
              kind="video"
              label="Video"
              iconLib="ion"
              iconName="play"
              iconSize={10.5}
              available={videoCount > 0 && Boolean(onOpenVideo)}
              onPressAvailable={onOpenVideo}
              onPressUnavailable={onUnavailablePress}
            />
            <AnimatedMediaPill
              kind="360"
              label="360°"
              iconLib="mci"
              iconName="rotate-3d-variant"
              iconSize={12.5}
              available={panoramaCount > 0 && Boolean(onOpen360)}
              onPressAvailable={onOpen360}
              onPressUnavailable={onUnavailablePress}
            />
            <AnimatedMediaPill
              kind="plan"
              label="Plan"
              iconLib="mci"
              iconName="floor-plan"
              iconSize={11.5}
              available={hasFloorPlan && Boolean(onOpenFloorPlan)}
              onPressAvailable={onOpenFloorPlan}
              onPressUnavailable={onUnavailablePress}
            />
            <AnimatedMediaPill
              kind="3d"
              label="3D/VR"
              iconLib="ion"
              iconName="cube-outline"
              iconSize={11.5}
              available={has3DTour && Boolean(onOpen3DTour)}
              onPressAvailable={onOpen3DTour}
              onPressUnavailable={onUnavailablePress}
            />
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.82}
            style={styles.counterPill}
            onPress={handleOpenActiveGallery}
            accessibilityRole="button"
            accessibilityLabel={`View all ${totalPhotos} photos`}
          >
            <Ionicons
              name="images-outline"
              size={12}
              color="#FFFFFF"
              style={{ marginRight: 5 }}
            />
            <Text style={styles.counterText}>
              {activeIndex + 1} / {totalPhotos}
            </Text>
          </TouchableOpacity>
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
          onLongPressSave={onLongPressSave}
          onBack={onBack}
          onPressAI={onPressAI}
          heroHeight={heroHeight}
          pinToTop={pinToTop}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    backgroundColor: '#1C1917',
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
    height: 116,
  },
  paginationDotsWrap: {
    position: 'absolute',
    bottom: 72,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  paginationDot: {
    height: 5,
    borderRadius: 2.5,
  },
  paginationDotActive: {
    width: 16,
    backgroundColor: '#FFFFFF',
  },
  paginationDotInactive: {
    width: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.50)',
  },
  bottomOverlayRow: {
    position: 'absolute',
    bottom: 34,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mediaPillsScroll: {
    flex: 1,
  },
  mediaPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingRight: 2,
  },
  mediaGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8.5,
    paddingVertical: 5.5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  mediaGlassPillActive: {
    backgroundColor: 'rgba(28, 25, 23, 0.78)',
    borderColor: 'rgba(255, 255, 255, 0.30)',
  },
  mediaGlassPillDisabled: {
    backgroundColor: 'rgba(28, 25, 23, 0.36)',
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  mediaGlassText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  mediaGlassTextDisabled: {
    color: 'rgba(255, 255, 255, 0.50)',
  },
  counterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    backgroundColor: 'rgba(28, 25, 23, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5.5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.30)',
  },
  counterText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.2,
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
    borderBottomWidth: 1,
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
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  navButtonSolidBg: {
    borderWidth: 1,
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
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  navTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 0.5,
  },
  navRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  groupedActionPill: {
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    overflow: 'hidden',
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  groupedIconBtn: {
    width: 34,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupedDivider: {
    width: 1,
    height: 16,
  },
  aiButtonCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.26,
    shadowRadius: 6,
    elevation: 4,
  },
});
