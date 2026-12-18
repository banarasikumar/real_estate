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
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { CategorizedMediaItem, MediaCategory } from '../../types/propertyDetails';
import { TIMINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { useAppTheme } from '../../theme/ThemeProvider';
import { IOSZoomableImage } from '../ui/IOSZoomableImage';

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
  const [chromeVisible, setChromeVisible] = useState(true);

  const mainPagerRef = useRef<FlatList<CategorizedMediaItem>>(null);
  const thumbnailListRef = useRef<FlatList<CategorizedMediaItem>>(null);

  const dismissY = useSharedValue(0);
  const chromeOpacity = useSharedValue(1);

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
      chromeOpacity.value = 1;
      setIsZoomed(false);
      setChromeVisible(true);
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
  }, [visible, initialIndex, media.length, dismissY, chromeOpacity]);

  useEffect(() => {
    chromeOpacity.value = withTiming(chromeVisible ? 1 : 0, {
      duration: TIMINGS.chromeFade,
      easing: Easing.out(Easing.cubic),
    });
  }, [chromeVisible, chromeOpacity]);

  const handleZoomChange = useCallback((zoomed: boolean) => {
    setIsZoomed(zoomed);
    setChromeVisible(!zoomed);
  }, []);

  const handleToggleChrome = useCallback(() => {
    setChromeVisible((prev) => !prev);
  }, []);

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
    setChromeVisible(true);
    onClose();
  }, [dismissY, onClose]);

  const animatedChromeStyle = useAnimatedStyle(() => ({
    opacity: chromeOpacity.value,
  }));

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
            {/* Main Fullscreen Horizontal Pager (edge-to-edge under translucent chrome) */}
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
                    <IOSZoomableImage
                      uri={item.url}
                      width={screenWidth}
                      height={screenHeight}
                      isActive={index === currentIndex}
                      isZoomed={isZoomed}
                      onZoomChange={handleZoomChange}
                      onSingleTap={handleToggleChrome}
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

            {/* Top Bar Overlay: Close Button & Category Pills */}
            <Animated.View
              pointerEvents={chromeVisible ? 'box-none' : 'none'}
              style={[
                styles.topHeader,
                { paddingTop: insets.top > 0 ? insets.top + 8 : 20 },
                animatedChromeStyle,
              ]}
            >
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
            </Animated.View>

            {/* Bottom Overlay: Photo Caption Overlay + Thumbnail Strip */}
            <Animated.View
              pointerEvents={chromeVisible ? 'box-none' : 'none'}
              style={[
                styles.bottomContainer,
                { paddingBottom: insets.bottom > 0 ? insets.bottom + 8 : 20 },
                animatedChromeStyle,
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
            </Animated.View>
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
  },
  topHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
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
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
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
