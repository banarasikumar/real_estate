import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  FlatList,
  Modal,
  StatusBar,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GestureDetector, Gesture, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Extrapolation,
  runOnJS,
  SharedValue,
} from 'react-native-reanimated';
import { CategorizedMediaItem, MediaCategory } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { useAppTheme } from '../../theme/ThemeProvider';

const ALL_CATEGORIES: MediaCategory[] = [
  'All',
  'Exterior',
  'Living Room',
  'Kitchen',
  'Master Suite',
  'Bathroom',
  'Views',
];

export interface FullScreenPhotoGalleryModalProps {
  visible: boolean;
  onClose: () => void;
  media: CategorizedMediaItem[];
  initialIndex?: number;
}

interface ZoomableSlideProps {
  item: CategorizedMediaItem;
  isActive: boolean;
  isZoomed: boolean;
  screenWidth: number;
  screenHeight: number;
  onZoomChange: (zoomed: boolean) => void;
  onDismiss: () => void;
  dismissY: SharedValue<number>;
}

function ZoomableSlide({
  item,
  isActive,
  isZoomed,
  screenWidth,
  screenHeight,
  onZoomChange,
  onDismiss,
  dismissY,
}: ZoomableSlideProps) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // Reset zoom when slide becomes inactive
  useEffect(() => {
    if (!isActive) {
      scale.value = 1;
      savedScale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
      savedTranslateX.value = 0;
      savedTranslateY.value = 0;
    }
  }, [isActive, scale, savedScale, translateX, translateY, savedTranslateX, savedTranslateY]);

  // Double tap to toggle zoom 1x <-> 2.5x
  const doubleTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(2)
        .maxDistance(20)
        .onEnd(() => {
          'worklet';
          if (scale.value > 1.15) {
            scale.value = withSpring(1, { damping: 16, stiffness: 260 });
            savedScale.value = 1;
            translateX.value = withSpring(0, { damping: 16, stiffness: 260 });
            translateY.value = withSpring(0, { damping: 16, stiffness: 260 });
            savedTranslateX.value = 0;
            savedTranslateY.value = 0;
            runOnJS(onZoomChange)(false);
          } else {
            scale.value = withSpring(2.5, { damping: 16, stiffness: 260 });
            savedScale.value = 2.5;
            runOnJS(onZoomChange)(true);
          }
        }),
    [onZoomChange, scale, savedScale, translateX, translateY, savedTranslateX, savedTranslateY]
  );

  // Pinch to zoom (up to 3.5x)
  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onUpdate((e) => {
          'worklet';
          const target = savedScale.value * e.scale;
          scale.value = Math.min(Math.max(target, 0.9), 3.5);
        })
        .onEnd(() => {
          'worklet';
          if (scale.value <= 1.05) {
            scale.value = withSpring(1, { damping: 16, stiffness: 260 });
            savedScale.value = 1;
            translateX.value = withSpring(0, { damping: 16, stiffness: 260 });
            translateY.value = withSpring(0, { damping: 16, stiffness: 260 });
            savedTranslateX.value = 0;
            savedTranslateY.value = 0;
            runOnJS(onZoomChange)(false);
          } else if (scale.value > 3) {
            scale.value = withSpring(3, { damping: 16, stiffness: 260 });
            savedScale.value = 3;
            runOnJS(onZoomChange)(true);
          } else {
            savedScale.value = scale.value;
            runOnJS(onZoomChange)(true);
          }
        }),
    [onZoomChange, scale, savedScale, translateX, translateY, savedTranslateX, savedTranslateY]
  );

  // Pan while zoomed: locked out when at 1x so horizontal FlatList paging works effortlessly
  const zoomedPan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(isZoomed)
        .onUpdate((e) => {
          'worklet';
          const currentScale = scale.value;
          if (currentScale <= 1.05) return;
          const maxOffsetX = (screenWidth * (currentScale - 1)) / 2;
          const maxOffsetY = (screenHeight * 0.5 * (currentScale - 1)) / 2;
          translateX.value = Math.min(
            Math.max(savedTranslateX.value + e.translationX, -maxOffsetX),
            maxOffsetX
          );
          translateY.value = Math.min(
            Math.max(savedTranslateY.value + e.translationY, -maxOffsetY),
            maxOffsetY
          );
        })
        .onEnd(() => {
          'worklet';
          savedTranslateX.value = translateX.value;
          savedTranslateY.value = translateY.value;
        }),
    [
      isZoomed,
      scale,
      screenWidth,
      screenHeight,
      translateX,
      translateY,
      savedTranslateX,
      savedTranslateY,
    ]
  );

  // Pull down to dismiss when unzoomed: strictly vertical so horizontal swipes never fight it
  const dismissPan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!isZoomed)
        .activeOffsetY(16)
        .failOffsetX([-14, 14])
        .onUpdate((e) => {
          'worklet';
          if (e.translationY > 0) {
            dismissY.value = e.translationY;
          }
        })
        .onEnd((e) => {
          'worklet';
          if (e.translationY > 110 || e.velocityY > 750) {
            dismissY.value = withTiming(screenHeight, { duration: 220 }, () => {
              runOnJS(onDismiss)();
            });
          } else {
            dismissY.value = withSpring(0, { damping: 18, stiffness: 260 });
          }
        }),
    [isZoomed, dismissY, screenHeight, onDismiss]
  );

  const composedGesture = useMemo(
    () => Gesture.Simultaneous(pinchGesture, zoomedPan, dismissPan, doubleTapGesture),
    [pinchGesture, zoomedPan, dismissPan, doubleTapGesture]
  );

  const animatedImageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <View style={[styles.slideContainer, { width: screenWidth }]}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={[styles.imageWrapper, { width: screenWidth }, animatedImageStyle]}>
          <Image
            source={{ uri: item.url }}
            style={{ width: screenWidth, height: screenHeight * 0.65 }}
            resizeMode="contain"
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export function FullScreenPhotoGalleryModal({
  visible,
  onClose,
  media = [],
  initialIndex = 0,
}: FullScreenPhotoGalleryModalProps) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { colors } = useAppTheme();

  const [selectedCategory, setSelectedCategory] = useState<MediaCategory>('All');
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isZoomed, setIsZoomed] = useState(false);

  const mainPagerRef = useRef<FlatList<CategorizedMediaItem>>(null);
  const thumbnailListRef = useRef<FlatList<CategorizedMediaItem>>(null);

  const dismissY = useSharedValue(0);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: media.length };
    ALL_CATEGORIES.forEach((cat) => {
      if (cat !== 'All') {
        counts[cat] = media.filter((m) => m.category === cat).length;
      }
    });
    return counts;
  }, [media]);

  const availableCategories = useMemo(() => {
    return ALL_CATEGORIES.filter((cat) => cat === 'All' || (categoryCounts[cat] ?? 0) > 0);
  }, [categoryCounts]);

  const filteredMedia = useMemo(() => {
    if (selectedCategory === 'All') return media;
    return media.filter((m) => m.category === selectedCategory);
  }, [media, selectedCategory]);

  // Reset states when modal opens or initialIndex changes
  useEffect(() => {
    if (visible) {
      dismissY.value = 0;
      setIsZoomed(false);
      setSelectedCategory('All');
      const safeIndex = Math.min(Math.max(initialIndex, 0), Math.max(media.length - 1, 0));
      setCurrentIndex(safeIndex);

      const timer = setTimeout(() => {
        if (mainPagerRef.current && safeIndex > 0 && safeIndex < media.length) {
          mainPagerRef.current.scrollToIndex({ index: safeIndex, animated: false });
        }
        if (thumbnailListRef.current && safeIndex > 0 && safeIndex < media.length) {
          try {
            thumbnailListRef.current.scrollToIndex({
              index: safeIndex,
              animated: false,
              viewPosition: 0.5,
            });
          } catch {
            // ignore initial measurement race
          }
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [visible, initialIndex, media.length, dismissY]);

  const handleSelectCategory = useCallback((category: MediaCategory) => {
    triggerSelectionHaptic();
    setSelectedCategory(category);
    setCurrentIndex(0);
    setIsZoomed(false);
    mainPagerRef.current?.scrollToOffset({ offset: 0, animated: true });
    thumbnailListRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  const onMomentumScrollEnd = useCallback(
    (e: any) => {
      if (screenWidth <= 0) return;
      const offsetX = e.nativeEvent.contentOffset.x;
      const nextIndex = Math.round(offsetX / screenWidth);
      if (nextIndex >= 0 && nextIndex !== currentIndex) {
        setCurrentIndex(nextIndex);
        setIsZoomed(false);
        if (thumbnailListRef.current) {
          try {
            thumbnailListRef.current.scrollToIndex({
              index: nextIndex,
              animated: true,
              viewPosition: 0.5,
            });
          } catch {
            // Ignore index measurement race condition
          }
        }
      }
    },
    [screenWidth, currentIndex]
  );

  const handleThumbnailPress = useCallback((index: number) => {
    triggerSelectionHaptic();
    setCurrentIndex(index);
    setIsZoomed(false);
    mainPagerRef.current?.scrollToIndex({ index, animated: true });
    try {
      thumbnailListRef.current?.scrollToIndex({
        index,
        animated: true,
        viewPosition: 0.5,
      });
    } catch {
      // ignore index measurement race
    }
  }, []);

  const handleClose = useCallback(() => {
    dismissY.value = 0;
    setIsZoomed(false);
    onClose();
  }, [dismissY, onClose]);

  const animatedModalContainerStyle = useAnimatedStyle(() => {
    const dy = dismissY.value;
    const modalScale = interpolate(dy, [0, 320], [1.0, 0.86], Extrapolation.CLAMP);
    const modalOpacity = interpolate(dy, [0, 320], [1.0, 0.35], Extrapolation.CLAMP);

    return {
      transform: [{ translateY: dy }, { scale: modalScale }],
      opacity: modalOpacity,
    };
  });

  const currentItem = filteredMedia[currentIndex] || filteredMedia[0];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <GestureHandlerRootView style={styles.gestureRoot}>
        <StatusBar barStyle="light-content" />

        <View style={styles.modalBackground}>
          <Animated.View style={[styles.modalInner, animatedModalContainerStyle]}>
            {/* Top Bar: Close Button & Category Pills */}
            <View style={[styles.topHeader, { paddingTop: insets.top > 0 ? insets.top + 8 : 20 }]}>
              <View style={styles.topActionRow}>
                <TouchableOpacity
                  onPress={() => {
                    triggerSelectionHaptic();
                    handleClose();
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={styles.closeButton}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="Close gallery"
                >
                  <Ionicons name="close" size={23} color="#ffffff" />
                </TouchableOpacity>

                <View style={styles.topTitleBox}>
                  <Text style={styles.topTitleText}>Gallery</Text>
                  <Text style={styles.topCounterText}>
                    {filteredMedia.length > 0
                      ? `${currentIndex + 1} / ${filteredMedia.length}`
                      : '0 / 0'}
                  </Text>
                </View>

                <View style={styles.headerSpacer} />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryScrollContent}
                style={styles.categoryScrollView}
              >
                {availableCategories.map((category) => {
                  const count = categoryCounts[category] ?? 0;
                  const isSelected = selectedCategory === category;
                  return (
                    <TouchableOpacity
                      key={category}
                      activeOpacity={0.8}
                      onPress={() => handleSelectCategory(category)}
                      style={[
                        styles.categoryPill,
                        isSelected ? styles.categoryPillActive : styles.categoryPillInactive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.categoryPillText,
                          isSelected
                            ? styles.categoryPillTextActive
                            : styles.categoryPillTextInactive,
                        ]}
                      >
                        {category}
                      </Text>
                      <View
                        style={[
                          styles.categoryCountBadge,
                          isSelected
                            ? styles.categoryCountBadgeActive
                            : styles.categoryCountBadgeInactive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.categoryCountText,
                            isSelected
                              ? styles.categoryCountTextActive
                              : styles.categoryCountTextInactive,
                          ]}
                        >
                          {count}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Main Fullscreen Horizontal Pager */}
            <View style={styles.pagerContainer}>
              {filteredMedia.length > 0 ? (
                <FlatList
                  ref={mainPagerRef}
                  data={filteredMedia}
                  keyExtractor={(item, index) => item.id || `fullscreen-photo-${index}`}
                  horizontal
                  pagingEnabled
                  scrollEnabled={!isZoomed}
                  showsHorizontalScrollIndicator={false}
                  decelerationRate="fast"
                  onMomentumScrollEnd={onMomentumScrollEnd}
                  getItemLayout={(_, index) => ({
                    length: screenWidth,
                    offset: screenWidth * index,
                    index,
                  })}
                  onScrollToIndexFailed={(info) => {
                    setTimeout(() => {
                      mainPagerRef.current?.scrollToIndex({ index: info.index, animated: false });
                    }, 50);
                  }}
                  renderItem={({ item, index }) => (
                    <ZoomableSlide
                      item={item}
                      isActive={index === currentIndex}
                      isZoomed={isZoomed}
                      screenWidth={screenWidth}
                      screenHeight={screenHeight}
                      onZoomChange={setIsZoomed}
                      onDismiss={handleClose}
                      dismissY={dismissY}
                    />
                  )}
                />
              ) : (
                <View style={styles.emptyContainer}>
                  <Ionicons name="images-outline" size={48} color="#475569" />
                  <Text style={styles.emptyText}>No photos found in this category</Text>
                </View>
              )}
            </View>

            {/* Bottom Area: Photo Caption Overlay + Thumbnail Strip */}
            <View
              style={[
                styles.bottomContainer,
                { paddingBottom: insets.bottom > 0 ? insets.bottom + 8 : 20 },
              ]}
            >
              {currentItem && (
                <View style={styles.captionOverlay}>
                  <View style={styles.captionHeaderRow}>
                    <View style={[styles.categoryBadge, { backgroundColor: colors.brandPrimary }]}>
                      <Text style={[styles.categoryBadgeText, { color: colors.brandForeground }]}>
                        {currentItem.category}
                      </Text>
                    </View>
                    <Text style={styles.captionIndexText}>
                      {currentIndex + 1} of {filteredMedia.length}
                    </Text>
                  </View>
                  {currentItem.caption ? (
                    <Text style={styles.captionBodyText} numberOfLines={2}>
                      {currentItem.caption}
                    </Text>
                  ) : null}
                </View>
              )}

              {filteredMedia.length > 1 && (
                <FlatList
                  ref={thumbnailListRef}
                  data={filteredMedia}
                  keyExtractor={(item, index) => `thumb-${item.id || index}`}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbnailListContent}
                  getItemLayout={(_, index) => ({
                    length: 64,
                    offset: 64 * index,
                    index,
                  })}
                  onScrollToIndexFailed={() => {}}
                  renderItem={({ item, index }) => {
                    const isActive = index === currentIndex;
                    return (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => handleThumbnailPress(index)}
                        style={[
                          styles.thumbnailWrapper,
                          isActive ? styles.thumbnailWrapperActive : styles.thumbnailWrapperInactive,
                        ]}
                      >
                        <Image
                          source={{ uri: item.url }}
                          style={styles.thumbnailImage}
                          resizeMode="cover"
                        />
                      </TouchableOpacity>
                    );
                  }}
                />
              )}
            </View>
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  modalBackground: {
    flex: 1,
    backgroundColor: '#000000',
  },
  modalInner: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'space-between',
  },
  topHeader: {
    zIndex: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
  },
  topActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 44,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  topTitleBox: {
    alignItems: 'center',
  },
  topTitleText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  topCounterText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  headerSpacer: {
    width: 38,
  },
  categoryScrollView: {
    marginTop: 8,
    marginBottom: 10,
  },
  categoryScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  categoryPillActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
  },
  categoryPillInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  categoryPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  categoryPillTextActive: {
    color: '#0f172a',
  },
  categoryPillTextInactive: {
    color: '#cbd5e1',
  },
  categoryCountBadge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  categoryCountBadgeActive: {
    backgroundColor: '#e2e8f0',
  },
  categoryCountBadgeInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  categoryCountText: {
    fontSize: 11,
    fontWeight: '700',
  },
  categoryCountTextActive: {
    color: '#0f172a',
  },
  categoryCountTextInactive: {
    color: '#94a3b8',
  },
  pagerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  slideContainer: {
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageWrapper: {
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 15,
  },
  bottomContainer: {
    zIndex: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    paddingTop: 12,
  },
  captionOverlay: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderRadius: 14,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  captionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  captionIndexText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  captionBodyText: {
    color: '#f1f5f9',
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
    marginTop: 6,
  },
  thumbnailListContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  thumbnailWrapper: {
    width: 56,
    height: 56,
    borderRadius: 10,
    overflow: 'hidden',
  },
  thumbnailWrapperActive: {
    borderWidth: 2.5,
    borderColor: '#ffffff',
    opacity: 1,
    transform: [{ scale: 1.05 }],
  },
  thumbnailWrapperInactive: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    opacity: 0.45,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#1e293b',
  },
});
