import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  FlatList,
  Image,
  Dimensions,
  TouchableWithoutFeedback,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MultiUnitBuildingMarker } from '../utils/markerClustering';
import { useAppTheme } from '../theme/ThemeProvider';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface MobileBuildingDrawerProps {
  visible: boolean;
  building: MultiUnitBuildingMarker | null;
  onClose: () => void;
  onSelectUnit: (unit: any) => void;
  onToggleSaved: (propertyId: string) => void;
  isSaved: (propertyId: string) => boolean;
}

const DEFAULT_BUILDING_PHOTO =
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80';

const DEFAULT_UNIT_PHOTO =
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80';

/**
 * Formats a numeric price into Indian currency format (e.g. ₹45k, ₹1.5 L, ₹2.4 Cr)
 */
function formatPricePill(price: number): string {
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

/**
 * Formats property specifications (bedrooms, bathrooms, area_sqft)
 */
function formatSpecs(unit: any): string {
  const specs: string[] = [];
  if (unit.bedrooms !== undefined && unit.bedrooms !== null) {
    specs.push(`${unit.bedrooms} bed${unit.bedrooms === 1 ? '' : 's'}`);
  }
  if (unit.bathrooms !== undefined && unit.bathrooms !== null) {
    specs.push(`${unit.bathrooms} bath${unit.bathrooms === 1 ? '' : 's'}`);
  }
  if (unit.area_sqft) {
    specs.push(`${Number(unit.area_sqft).toLocaleString()} sqft`);
  }
  return specs.length > 0 ? specs.join(' · ') : (unit.prop_type || 'Residential');
}

export const MobileBuildingDrawer: React.FC<MobileBuildingDrawerProps> = ({
  visible,
  building,
  onClose,
  onSelectUnit,
  onToggleSaved,
  isSaved,
}) => {
  const { colors, shadows } = useAppTheme();

  if (!building) {
    return null;
  }

  const priceSuffix = building.list_type === 'RENT' ? '/mo' : '/sale';
  const rawPriceStr = formatPricePill(building.startingPrice);
  const cleanPrice = rawPriceStr.startsWith('₹') ? rawPriceStr.slice(1) : rawPriceStr;
  const startingPriceFormatted = `Starting from ₹${cleanPrice}${priceSuffix}`;

  const renderUnitItem = ({ item }: { item: any }) => {
    const photo =
      item.property_media?.[0]?.url ||
      building.featuredPhoto ||
      DEFAULT_UNIT_PHOTO;
    const saved = isSaved(item.id);
    const bhkLabel = item.bedrooms ? `${item.bedrooms} BHK` : '';
    const unitTitle = item.title || (bhkLabel ? `${bhkLabel} Suite` : 'Residential Unit');
    const unitSpecs = formatSpecs(item);
    const unitPriceFormatted = formatPricePill(item.price);
    const unitPriceSuffix = item.list_type === 'RENT' ? '/mo' : '';

    return (
      <TouchableOpacity
        style={[styles.unitCard, { backgroundColor: colors.surface }]}
        activeOpacity={0.88}
        onPress={() => onSelectUnit(item)}
      >
        {/* 1:1 Square Photo Thumbnail (70x70px) */}
        <Image
          source={{ uri: photo }}
          style={[styles.unitThumbnail, { backgroundColor: colors.surfaceSubtle }]}
          resizeMode="cover"
        />

        {/* Unit Details */}
        <View style={styles.unitDetails}>
          <View style={styles.unitTitleRow}>
            <Text style={[styles.unitTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
              {unitTitle}
            </Text>
            {item.isVerified && (
              <View style={styles.verifiedCheckBadge}>
                <Ionicons name="checkmark-circle" size={15} color={colors.brandPrimary} />
              </View>
            )}
          </View>

          <View
            style={[
              styles.unitPriceBadge,
              {
                backgroundColor: colors.brandSoft,
                borderColor: colors.brandBorder,
              },
            ]}
          >
            <Text style={[styles.unitPriceText, { color: colors.brandPrimary }]}>
              {unitPriceFormatted}
              {unitPriceSuffix}
            </Text>
          </View>

          <Text style={[styles.unitSpecsText, { color: colors.inkSecondary }]} numberOfLines={1}>
            {unitSpecs}
          </Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.unitActions}>
          <TouchableOpacity
            style={styles.heartButton}
            onPress={(e) => {
              e.stopPropagation();
              onToggleSaved(item.id);
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.7}
          >
            <Ionicons
              name={saved ? 'heart' : 'heart-outline'}
              size={22}
              color={saved ? colors.heartActive : colors.inkMuted}
            />
          </TouchableOpacity>

          <View style={styles.chevronButton}>
            <Ionicons name="chevron-forward" size={18} color={colors.inkSecondary} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.backdropTouchArea} />
        </TouchableWithoutFeedback>

        <View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.borderHairline,
            },
            shadows.floating,
          ]}
        >
          <SafeAreaView edges={['bottom']} style={styles.safeContainer}>
            {/* Top Drag indicator bar */}
            <View style={styles.dragIndicatorContainer}>
              <View style={[styles.dragIndicator, { backgroundColor: colors.borderHairline }]} />
            </View>

            {/* Header: Building Exterior Image & Details */}
            <View style={[styles.headerImageContainer, { backgroundColor: colors.executiveBg }]}>
              <Image
                source={{ uri: building.featuredPhoto || DEFAULT_BUILDING_PHOTO }}
                style={styles.headerImage}
                resizeMode="cover"
              />

              <View style={styles.imageDarkOverlay}>
                <View style={styles.overlayTopRow}>
                  <View
                    style={[
                      styles.unitsBadge,
                      { backgroundColor: colors.glassDark, borderColor: colors.glassDarkBorder },
                    ]}
                  >
                    <Text style={styles.unitsBadgeText}>
                      🏢 {building.unitsCount} units available
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.closeButton,
                      { backgroundColor: colors.glassDark, borderColor: colors.glassDarkBorder },
                    ]}
                    onPress={onClose}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="close" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>

                <View style={styles.overlayBottomArea}>
                  <Text style={styles.buildingName} numberOfLines={1}>
                    {building.buildingName}
                  </Text>
                  {building.address ? (
                    <View style={styles.addressRow}>
                      <Ionicons
                        name="location-sharp"
                        size={13}
                        color="rgba(255, 255, 255, 0.8)"
                        style={{ marginRight: 3 }}
                      />
                      <Text style={styles.buildingAddress} numberOfLines={1}>
                        {building.address}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Starting Price Pill & Verified Badge */}
            <View style={styles.pricePillRow}>
              <View style={[styles.startingPricePill, { backgroundColor: colors.brandPrimary }]}>
                <Ionicons
                  name="pricetag"
                  size={14}
                  color={colors.brandForeground}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.startingPriceText, { color: colors.brandForeground }]}>
                  {startingPriceFormatted}
                </Text>
              </View>

              {building.isVerified && (
                <View
                  style={[
                    styles.verifiedBuildingBadge,
                    {
                      backgroundColor: colors.brandSoft,
                      borderColor: colors.brandBorder,
                    },
                  ]}
                >
                  <Ionicons
                    name="shield-checkmark"
                    size={14}
                    color={colors.brandPrimary}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[styles.verifiedBuildingText, { color: colors.brandPrimary }]}>
                    Verified
                  </Text>
                </View>
              )}
            </View>

            {/* Section Header */}
            <View style={styles.unitsSectionHeader}>
              <Text style={[styles.unitsSectionTitle, { color: colors.inkPrimary }]}>
                Units in this building
              </Text>
              <Text style={[styles.unitsCountSubtext, { color: colors.inkSecondary }]}>
                {building.units.length} unit{building.units.length === 1 ? '' : 's'}
              </Text>
            </View>

            {/* Scrollable list of units */}
            <FlatList
              data={building.units}
              keyExtractor={(item, index) => item.id || `unit-${index}`}
              renderItem={renderUnitItem}
              ItemSeparatorComponent={() => (
                <View style={[styles.unitSeparator, { backgroundColor: colors.borderHairline }]} />
              )}
              contentContainerStyle={styles.unitsListContent}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={[styles.emptyText, { color: colors.inkMuted }]}>
                    No units currently listed in this building
                  </Text>
                </View>
              }
            />
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 17, 16, 0.48)',
    justifyContent: 'flex-end',
  },
  backdropTouchArea: {
    flex: 1,
  },
  sheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: SCREEN_HEIGHT * 0.82,
  },
  safeContainer: {
    maxHeight: '100%',
  },
  dragIndicatorContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  dragIndicator: {
    width: 42,
    height: 4.5,
    borderRadius: 3,
  },
  headerImageContainer: {
    height: 140,
    marginHorizontal: 16,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  imageDarkOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(18, 17, 16, 0.56)',
    padding: 12,
    justifyContent: 'space-between',
  },
  overlayTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unitsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  unitsBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  overlayBottomArea: {
    gap: 3,
  },
  buildingName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  buildingAddress: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.88)',
    flex: 1,
  },
  pricePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  startingPricePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  startingPriceText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  verifiedBuildingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  verifiedBuildingText: {
    fontSize: 12,
    fontWeight: '700',
  },
  unitsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  unitsSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  unitsCountSubtext: {
    fontSize: 13,
    fontWeight: '600',
  },
  unitsListContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  unitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 10,
  },
  unitThumbnail: {
    width: 70,
    height: 70,
    borderRadius: 10,
  },
  unitDetails: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
    justifyContent: 'center',
  },
  unitTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  unitTitle: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  verifiedCheckBadge: {
    marginLeft: 5,
  },
  unitPriceBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
    marginBottom: 4,
  },
  unitPriceText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  unitSpecsText: {
    fontSize: 12,
    fontWeight: '500',
  },
  unitActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heartButton: {
    padding: 6,
  },
  chevronButton: {
    padding: 4,
  },
  unitSeparator: {
    height: 1,
    marginVertical: 4,
  },
  emptyContainer: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '500',
  },
});

export default MobileBuildingDrawer;
