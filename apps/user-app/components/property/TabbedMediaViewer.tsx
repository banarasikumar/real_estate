import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Linking,
  Modal,
  useWindowDimensions,
  LayoutChangeEvent,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  CategorizedMediaItem,
  FloorPlanData,
  VirtualTourData,
  MediaCategory,
} from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { useAppTheme } from '../../theme/ThemeProvider';

export type MediaTabType = 'photos' | 'floorPlan' | 'virtualTour';

export interface TabbedMediaViewerProps {
  categorizedMedia: CategorizedMediaItem[];
  floorPlan?: FloorPlanData;
  virtualTour?: VirtualTourData;
  onOpenGallery?: (initialIndexOrCategory: number | MediaCategory) => void;
  onLaunchVirtualTour?: (url: string) => void;
  initialTab?: MediaTabType;
}

const DEFAULT_FLOOR_PLAN: FloorPlanData = {
  url: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1400&q=85',
  dimensions: '3 Beds • 2 Baths • 2,150 sq.ft.',
  totalSqft: 2150,
  rooms: [
    { name: 'Grand Living Lounge', size: "24' × 18'", sqft: 432 },
    { name: 'Primary Suite', size: "20' × 16'", sqft: 320 },
    { name: 'Chef Kitchen & Dining', size: "19' × 14'", sqft: 266 },
    { name: 'Guest Bedroom 2', size: "15' × 13'", sqft: 195 },
    { name: 'Ensuite Primary Bath', size: "14' × 10'", sqft: 140 },
    { name: 'Wrap-around Deck', size: "32' × 8'", sqft: 256 },
  ],
};

const DEFAULT_VIRTUAL_TOUR: VirtualTourData = {
  tourUrl: 'https://my.matterport.com/show/?m=sample',
  previewImageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=85',
  title: 'Interactive 3D Virtual Walkthrough',
  provider: 'Matterport',
};

const CATEGORY_ORDER: MediaCategory[] = [
  'All',
  'Living Room',
  'Master Suite',
  'Kitchen',
  'Exterior',
  'Bathroom',
  'Views',
];

const TAB_ORDER: MediaTabType[] = ['photos', 'floorPlan', 'virtualTour'];
const GRID_GAP = 10;
const MAX_PREVIEW_TILES = 5;

export const TabbedMediaViewer: React.FC<TabbedMediaViewerProps> = ({
  categorizedMedia = [],
  floorPlan = DEFAULT_FLOOR_PLAN,
  virtualTour = DEFAULT_VIRTUAL_TOUR,
  onOpenGallery,
  onLaunchVirtualTour,
  initialTab = 'photos',
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, shadows } = useAppTheme();

  const [containerWidth, setContainerWidth] = useState(Math.max(260, windowWidth - 40));
  const [segmentTrackWidth, setSegmentTrackWidth] = useState(Math.max(252, windowWidth - 48));

  const [activeTab, setActiveTab] = useState<MediaTabType>(initialTab);
  const [isBlueprintZoomed, setIsBlueprintZoomed] = useState(false);
  const [selectedPhotoCategory, setSelectedPhotoCategory] = useState<MediaCategory>('All');
  const [fullscreenModalVisible, setFullscreenModalVisible] = useState(false);
  const [activeModalImage, setActiveModalImage] = useState<string | null>(null);

  const initialTabIdx = Math.max(0, TAB_ORDER.indexOf(initialTab));
  const tabWidth = segmentTrackWidth > 0 ? segmentTrackWidth / 3 : 0;
  const sliderX = useSharedValue(initialTabIdx * tabWidth);

  const handleContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 100) {
      setContainerWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
    }
  }, []);

  const handleSegmentTrackLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const innerWidth = Math.max(0, e.nativeEvent.layout.width - 8);
      if (innerWidth > 0) {
        setSegmentTrackWidth((prev) => (Math.abs(prev - innerWidth) > 0.5 ? innerWidth : prev));
        const currentIdx = Math.max(0, TAB_ORDER.indexOf(activeTab));
        sliderX.value = currentIdx * (innerWidth / 3);
      }
    },
    [activeTab, sliderX]
  );

  const handleSelectTab = useCallback(
    (nextTab: MediaTabType) => {
      if (nextTab === activeTab) return;
      triggerSelectionHaptic();
      setActiveTab(nextTab);
      const nextIdx = TAB_ORDER.indexOf(nextTab);
      if (tabWidth > 0) {
        sliderX.value = withSpring(nextIdx * tabWidth, {
          damping: 20,
          stiffness: 320,
          mass: 0.5,
          energyThreshold: 2e-5,
        });
      }
    },
    [activeTab, sliderX, tabWidth]
  );

  const animatedSliderStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sliderX.value }],
  }));

  const halfTileWidth = Math.max(120, Math.floor((containerWidth - GRID_GAP) / 2));

  const handleLaunch3D = useCallback(() => {
    triggerSelectionHaptic();
    const url = virtualTour?.tourUrl || DEFAULT_VIRTUAL_TOUR.tourUrl;
    if (onLaunchVirtualTour) {
      onLaunchVirtualTour(url);
    } else {
      Linking.openURL(url).catch((err) =>
        console.warn('Unable to open 3D virtual tour URL:', err)
      );
    }
  }, [virtualTour?.tourUrl, onLaunchVirtualTour]);

  const handleCategoryPress = useCallback((category: MediaCategory) => {
    triggerSelectionHaptic();
    setSelectedPhotoCategory(category);
  }, []);

  const handleThumbnailPress = useCallback(
    (item: CategorizedMediaItem) => {
      triggerSelectionHaptic();
      if (onOpenGallery) {
        const exactIdx = categorizedMedia.findIndex(
          (m) => m.id === item.id && m.url === item.url
        );
        onOpenGallery(exactIdx >= 0 ? exactIdx : 0);
      } else {
        setActiveModalImage(item.url);
        setFullscreenModalVisible(true);
      }
    },
    [categorizedMedia, onOpenGallery]
  );

  const availableCategories = useMemo(
    () =>
      Array.from(new Set(categorizedMedia.map((m) => m.category))).sort(
        (a, b) => CATEGORY_ORDER.indexOf(a) - CATEGORY_ORDER.indexOf(b)
      ),
    [categorizedMedia]
  );

  const filteredMedia = useMemo(
    () =>
      selectedPhotoCategory === 'All'
        ? categorizedMedia
        : categorizedMedia.filter((m) => m.category === selectedPhotoCategory),
    [categorizedMedia, selectedPhotoCategory]
  );

  const visibleMedia = useMemo(
    () => filteredMedia.slice(0, MAX_PREVIEW_TILES),
    [filteredMedia]
  );
  const remainingCount = Math.max(0, filteredMedia.length - MAX_PREVIEW_TILES);

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]} onLayout={handleContainerLayout}>
      {/* UI-Thread Reanimated Segmented Control */}
      <View style={styles.segmentedControlContainer}>
        <View
          style={[
            styles.segmentedPillBackground,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderHairline,
            },
          ]}
          onLayout={handleSegmentTrackLayout}
        >
          {tabWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.segmentActiveThumb,
                {
                  width: tabWidth,
                  backgroundColor: colors.surface,
                  shadowColor: colors.inkPrimary,
                },
                animatedSliderStyle,
              ]}
            />
          )}

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.segmentButton}
            onPress={() => handleSelectTab('photos')}
          >
            <Ionicons
              name={activeTab === 'photos' ? 'camera' : 'camera-outline'}
              size={15}
              color={activeTab === 'photos' ? colors.brandPrimary : colors.inkSecondary}
              style={styles.segmentIcon}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeTab === 'photos' ? colors.inkPrimary : colors.inkSecondary },
                activeTab === 'photos' && styles.segmentTextActive,
              ]}
            >
              Photos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.segmentButton}
            onPress={() => handleSelectTab('floorPlan')}
          >
            <MaterialCommunityIcons
              name="floor-plan"
              size={15}
              color={activeTab === 'floorPlan' ? colors.brandPrimary : colors.inkSecondary}
              style={styles.segmentIcon}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeTab === 'floorPlan' ? colors.inkPrimary : colors.inkSecondary },
                activeTab === 'floorPlan' && styles.segmentTextActive,
              ]}
            >
              Floor Plan
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.segmentButton}
            onPress={() => handleSelectTab('virtualTour')}
          >
            <Ionicons
              name={activeTab === 'virtualTour' ? 'cube' : 'cube-outline'}
              size={15}
              color={activeTab === 'virtualTour' ? colors.brandPrimary : colors.inkSecondary}
              style={styles.segmentIcon}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeTab === 'virtualTour' ? colors.inkPrimary : colors.inkSecondary },
                activeTab === 'virtualTour' && styles.segmentTextActive,
              ]}
            >
              3D Tour
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Content for Photos Tab */}
      {activeTab === 'photos' && (
        <View style={styles.tabContent}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryChipsContainer}
          >
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.categoryChip,
                {
                  backgroundColor: selectedPhotoCategory === 'All' ? colors.inkPrimary : colors.surfaceSubtle,
                  borderColor: selectedPhotoCategory === 'All' ? colors.inkPrimary : colors.borderHairline,
                },
              ]}
              onPress={() => handleCategoryPress('All')}
            >
              <Text
                style={[
                  styles.categoryChipText,
                  {
                    color: selectedPhotoCategory === 'All' ? colors.surface : colors.inkSecondary,
                  },
                  selectedPhotoCategory === 'All' && styles.categoryChipTextActive,
                ]}
              >
                All ({categorizedMedia.length})
              </Text>
            </TouchableOpacity>

            {availableCategories.map((cat) => {
              const count = categorizedMedia.filter((m) => m.category === cat).length;
              const isSelected = selectedPhotoCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  activeOpacity={0.8}
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: isSelected ? colors.inkPrimary : colors.surfaceSubtle,
                      borderColor: isSelected ? colors.inkPrimary : colors.borderHairline,
                    },
                  ]}
                  onPress={() => handleCategoryPress(cat)}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      { color: isSelected ? colors.surface : colors.inkSecondary },
                      isSelected && styles.categoryChipTextActive,
                    ]}
                  >
                    {cat} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* 2-column Mosaic capped at 5 tiles */}
          <View style={styles.photoGrid}>
            {visibleMedia.map((item, index) => {
              const isFullWidth =
                (index === 0 && selectedPhotoCategory === 'All') || visibleMedia.length === 1;
              const isLastWithOverflow =
                index === visibleMedia.length - 1 && remainingCount > 0;

              return (
                <TouchableOpacity
                  key={item.id || `media-${index}`}
                  activeOpacity={0.88}
                  style={[
                    styles.photoGridItem,
                    { backgroundColor: colors.surfaceSubtle },
                    isFullWidth
                      ? styles.photoGridItemLarge
                      : { width: halfTileWidth, height: 124 },
                  ]}
                  onPress={() => handleThumbnailPress(item)}
                >
                  <Image
                    source={{ uri: item.url }}
                    style={styles.photoGridImage}
                    resizeMode="cover"
                  />

                  <LinearGradient
                    colors={['rgba(18, 17, 16, 0)', 'rgba(18, 17, 16, 0.72)']}
                    style={styles.photoGradientScrim}
                    pointerEvents="none"
                  />

                  {isLastWithOverflow ? (
                    <View style={styles.morePhotosOverlay}>
                      <Text style={styles.morePhotosCount}>+{remainingCount} more</Text>
                      <Text style={styles.morePhotosLabel}>Open gallery</Text>
                    </View>
                  ) : (
                    <View style={styles.photoOverlayMeta} pointerEvents="none">
                      <View
                        style={[
                          styles.photoCategoryBadge,
                          { backgroundColor: colors.glassLight },
                        ]}
                      >
                        <Text style={[styles.photoCategoryBadgeText, { color: colors.inkPrimary }]}>
                          {item.category}
                        </Text>
                      </View>
                      {item.caption && isFullWidth ? (
                        <Text style={styles.photoCaption} numberOfLines={1}>
                          {item.caption}
                        </Text>
                      ) : null}
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={[
              styles.viewAllGalleryButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderHairline,
              },
            ]}
            onPress={() => {
              triggerSelectionHaptic();
              const firstIdx =
                visibleMedia.length > 0
                  ? Math.max(
                      0,
                      categorizedMedia.findIndex(
                        (m) => m.id === visibleMedia[0].id && m.url === visibleMedia[0].url
                      )
                    )
                  : 0;
              onOpenGallery?.(firstIdx);
            }}
            activeOpacity={0.82}
          >
            <Ionicons
              name="images-outline"
              size={18}
              color={colors.inkPrimary}
              style={{ marginRight: 8 }}
            />
            <Text style={[styles.viewAllGalleryText, { color: colors.inkPrimary }]}>
              View All {categorizedMedia.length} Photos in Lightbox
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.inkSecondary}
              style={{ marginLeft: 'auto' }}
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Content for Floor Plan Tab */}
      {activeTab === 'floorPlan' && (
        <View style={styles.tabContent}>
          <View
            style={[
              styles.dimensionPillCard,
              {
                backgroundColor: colors.brandSoft,
                borderColor: colors.brandBorder,
              },
            ]}
          >
            <View style={styles.dimensionPillBadge}>
              <MaterialCommunityIcons
                name="ruler-square"
                size={18}
                color={colors.brandPrimary}
              />
              <Text style={[styles.dimensionPillText, { color: colors.brandPrimary }]}>
                {floorPlan.dimensions || `${floorPlan.totalSqft} sq.ft.`}
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.zoomToggleButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderHairline,
                },
              ]}
              onPress={() => {
                triggerSelectionHaptic();
                setIsBlueprintZoomed((prev) => !prev);
              }}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isBlueprintZoomed ? 'contract-outline' : 'expand-outline'}
                size={15}
                color={colors.inkPrimary}
              />
              <Text style={[styles.zoomToggleText, { color: colors.inkPrimary }]}>
                {isBlueprintZoomed ? 'Fit' : 'Expand'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.92}
            onPress={() => {
              triggerSelectionHaptic();
              setActiveModalImage(floorPlan.url);
              setFullscreenModalVisible(true);
            }}
            style={[
              styles.blueprintWrapper,
              {
                backgroundColor: colors.executiveBg,
                borderColor: colors.borderHairline,
              },
              isBlueprintZoomed && styles.blueprintWrapperZoomed,
            ]}
          >
            <Image
              source={{ uri: floorPlan.url }}
              style={[
                styles.blueprintImage,
                isBlueprintZoomed ? styles.blueprintImageZoomed : styles.blueprintImageNormal,
              ]}
              resizeMode="contain"
            />
            <View style={[styles.blueprintWatermark, { backgroundColor: colors.glassDark }]}>
              <Ionicons
                name="checkmark-circle"
                size={13}
                color={colors.executiveAccent}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.blueprintWatermarkText, { color: colors.executiveText }]}>
                Architectural CAD • Tap to inspect
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.roomBreakdownSection}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
                  Room Dimensions
                </Text>
                <Text style={[styles.sectionSubtitle, { color: colors.inkSecondary }]}>
                  Laser-measured interior room proportions
                </Text>
              </View>
              <View style={[styles.totalAreaBadge, { backgroundColor: colors.surfaceSubtle }]}>
                <Text style={[styles.totalAreaBadgeLabel, { color: colors.inkSecondary }]}>
                  Carpet / Total
                </Text>
                <Text style={[styles.totalAreaBadgeValue, { color: colors.inkPrimary }]}>
                  {floorPlan.totalSqft.toLocaleString('en-IN')} sq.ft.
                </Text>
              </View>
            </View>

            <View style={styles.roomDimensionsGrid}>
              {floorPlan.rooms.map((room, idx) => (
                <View
                  key={`room-${idx}`}
                  style={[
                    styles.roomDimensionCard,
                    {
                      width: halfTileWidth,
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderHairline,
                    },
                  ]}
                >
                  <View style={styles.roomCardHeader}>
                    <MaterialCommunityIcons
                      name={
                        room.name.toLowerCase().includes('bed') ||
                        room.name.toLowerCase().includes('suite')
                          ? 'bed-double-outline'
                          : room.name.toLowerCase().includes('bath')
                          ? 'shower'
                          : room.name.toLowerCase().includes('kitchen')
                          ? 'silverware-fork-knife'
                          : room.name.toLowerCase().includes('terrace') ||
                            room.name.toLowerCase().includes('deck') ||
                            room.name.toLowerCase().includes('balcony')
                          ? 'balcony'
                          : 'sofa-outline'
                      }
                      size={17}
                      color={colors.inkPrimary}
                    />
                    <Text style={[styles.roomName, { color: colors.inkPrimary }]} numberOfLines={1}>
                      {room.name}
                    </Text>
                  </View>
                  <View style={styles.roomMetricsRow}>
                    <View
                      style={[
                        styles.dimensionTag,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.borderHairline,
                        },
                      ]}
                    >
                      <Text style={[styles.dimensionTagText, { color: colors.inkPrimary }]}>
                        {room.size}
                      </Text>
                    </View>
                    <Text style={[styles.roomSqftText, { color: colors.inkSecondary }]}>
                      {room.sqft} sq.ft.
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* Content for 3D Tour Tab */}
      {activeTab === 'virtualTour' && (
        <View style={styles.tabContent}>
          <TouchableOpacity
            style={[styles.virtualTourCard, { backgroundColor: colors.executiveBg }]}
            activeOpacity={0.92}
            onPress={handleLaunch3D}
          >
            <Image
              source={{ uri: virtualTour.previewImageUrl }}
              style={styles.virtualTourImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['rgba(18, 17, 16, 0.4)', 'rgba(18, 17, 16, 0.72)']}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />

            <View
              style={[
                styles.tour360Badge,
                {
                  backgroundColor: colors.glassDark,
                  borderColor: colors.glassDarkBorder,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="rotate-3d-variant"
                size={16}
                color={colors.executiveText}
              />
              <Text style={[styles.tour360BadgeText, { color: colors.executiveText }]}>
                360° IMMERSIVE TOUR
              </Text>
            </View>

            <View style={[styles.tourProviderPill, { backgroundColor: colors.glassLight }]}>
              <Text style={[styles.tourProviderText, { color: colors.inkPrimary }]}>
                {virtualTour.provider}
              </Text>
            </View>

            <View style={styles.playButtonContainer}>
              <View style={styles.playButtonOuterRing}>
                <View
                  style={[
                    styles.playButtonInnerCircle,
                    { backgroundColor: colors.brandPrimary },
                    shadows.floating,
                  ]}
                >
                  <Ionicons
                    name="play"
                    size={26}
                    color={colors.brandForeground}
                    style={{ marginLeft: 3 }}
                  />
                </View>
              </View>
              <Text style={styles.playButtonTitle}>{virtualTour.title}</Text>
              <Text style={styles.playButtonSubtitle}>
                Tap to explore dollhouse view & walkthrough
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.tourFeaturesRow}>
            <View
              style={[
                styles.tourFeatureItem,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              <View style={[styles.tourFeatureIconBox, { backgroundColor: colors.surface }]}>
                <Ionicons name="cube-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={[styles.tourFeatureTitle, { color: colors.inkPrimary }]}>
                Dollhouse 3D
              </Text>
              <Text style={[styles.tourFeatureDesc, { color: colors.inkSecondary }]}>
                Full spatial layout
              </Text>
            </View>

            <View
              style={[
                styles.tourFeatureItem,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              <View style={[styles.tourFeatureIconBox, { backgroundColor: colors.surface }]}>
                <MaterialCommunityIcons
                  name="tape-measure"
                  size={18}
                  color={colors.inkPrimary}
                />
              </View>
              <Text style={[styles.tourFeatureTitle, { color: colors.inkPrimary }]}>
                Measure Tool
              </Text>
              <Text style={[styles.tourFeatureDesc, { color: colors.inkSecondary }]}>
                Check furniture fit
              </Text>
            </View>

            <View
              style={[
                styles.tourFeatureItem,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              <View style={[styles.tourFeatureIconBox, { backgroundColor: colors.surface }]}>
                <Ionicons name="glasses-outline" size={18} color={colors.inkPrimary} />
              </View>
              <Text style={[styles.tourFeatureTitle, { color: colors.inkPrimary }]}>VR Ready</Text>
              <Text style={[styles.tourFeatureDesc, { color: colors.inkSecondary }]}>
                Headset compatible
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.tourLaunchButton, { backgroundColor: colors.brandPrimary }]}
            onPress={handleLaunch3D}
            activeOpacity={0.85}
          >
            <Ionicons
              name="scan-outline"
              size={19}
              color={colors.brandForeground}
              style={{ marginRight: 8 }}
            />
            <Text style={[styles.tourLaunchButtonText, { color: colors.brandForeground }]}>
              Launch 3D Walkthrough
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Fullscreen Blueprint / Single Photo Preview Modal */}
      <Modal
        visible={fullscreenModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFullscreenModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={[
              styles.modalCloseButton,
              { top: insets.top > 0 ? insets.top + 10 : 44 },
            ]}
            onPress={() => setFullscreenModalVisible(false)}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          {activeModalImage && (
            <Image
              source={{ uri: activeModalImage }}
              style={styles.fullscreenImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {},
  segmentedControlContainer: {
    marginBottom: 14,
  },
  segmentedPillBackground: {
    position: 'relative',
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
  },
  segmentActiveThumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 12,
    zIndex: 1,
  },
  segmentIcon: {
    marginRight: 5,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextActive: {
    fontWeight: '700',
  },
  tabContent: {
    width: '100%',
  },
  categoryChipsContainer: {
    paddingBottom: 12,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 16,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  categoryChipTextActive: {
    fontWeight: '700',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  photoGridItem: {
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  photoGridItemLarge: {
    width: '100%',
    height: 196,
  },
  photoGridImage: {
    width: '100%',
    height: '100%',
  },
  photoGradientScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 76,
  },
  photoOverlayMeta: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
  },
  photoCategoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    marginBottom: 3,
  },
  photoCategoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  photoCaption: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  morePhotosOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18, 17, 16, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  morePhotosCount: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  morePhotosLabel: {
    color: '#F5F4F0',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  viewAllGalleryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 12,
  },
  viewAllGalleryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  dimensionPillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  dimensionPillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    paddingRight: 8,
  },
  dimensionPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  zoomToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
  },
  zoomToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  blueprintWrapper: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  blueprintWrapperZoomed: {
    height: 360,
  },
  blueprintImage: {
    width: '100%',
  },
  blueprintImageNormal: {
    height: 215,
  },
  blueprintImageZoomed: {
    height: 360,
  },
  blueprintWatermark: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  blueprintWatermarkText: {
    fontSize: 10,
    fontWeight: '600',
  },
  roomBreakdownSection: {
    marginTop: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  totalAreaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignItems: 'flex-end',
  },
  totalAreaBadgeLabel: {
    fontSize: 9,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  totalAreaBadgeValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  roomDimensionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  roomDimensionCard: {
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
  },
  roomCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  roomName: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  roomMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dimensionTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  dimensionTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  roomSqftText: {
    fontSize: 11,
    fontWeight: '500',
  },
  virtualTourCard: {
    width: '100%',
    height: 230,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  virtualTourImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  tour360Badge: {
    position: 'absolute',
    top: 14,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  tour360BadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  tourProviderPill: {
    position: 'absolute',
    top: 14,
    right: 14,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tourProviderText: {
    fontSize: 11,
    fontWeight: '700',
  },
  playButtonContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  playButtonOuterRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  playButtonInnerCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 2,
  },
  playButtonSubtitle: {
    fontSize: 12,
    color: '#F5F4F0',
    textAlign: 'center',
  },
  tourFeaturesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
  },
  tourFeatureItem: {
    flex: 1,
    borderRadius: 14,
    padding: 11,
    alignItems: 'center',
    borderWidth: 1,
  },
  tourFeatureIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  tourFeatureTitle: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  tourFeatureDesc: {
    fontSize: 10,
    textAlign: 'center',
    marginTop: 2,
  },
  tourLaunchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 12,
  },
  tourLaunchButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButton: {
    position: 'absolute',
    right: 18,
    zIndex: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenImage: {
    width: '100%',
    height: '80%',
  },
});

export default TabbedMediaViewer;
