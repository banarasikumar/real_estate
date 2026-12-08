import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../theme/ThemeProvider';

export interface MobileFilterState {
  list_type?: string;
  prop_type?: string;
  bedrooms?: number;
  bathrooms?: number;
  priceRange?: string;
  isVerified?: boolean;
  hasVideoTour?: boolean;
  reraOnly?: boolean;
}

interface MobileFilterModalProps {
  visible: boolean;
  onClose: () => void;
  filters: MobileFilterState;
  onApply: (filters: MobileFilterState) => void;
  onReset: () => void;
  totalMatches: number;
}

export const MobileFilterModal: React.FC<MobileFilterModalProps> = ({
  visible,
  onClose,
  filters,
  onApply,
  onReset,
  totalMatches,
}) => {
  const { colors, shadows } = useAppTheme();
  const [localFilters, setLocalFilters] = useState<MobileFilterState>(filters);

  React.useEffect(() => {
    setLocalFilters(filters);
  }, [filters, visible]);

  const setField = (key: keyof MobileFilterState, value: any) => {
    setLocalFilters((prev) => ({
      ...prev,
      [key]: prev[key] === value ? undefined : value,
    }));
  };

  const handleReset = () => {
    setLocalFilters({});
    onReset();
  };

  const handleApply = () => {
    onApply(localFilters);
    onClose();
  };

  const PRICE_PRESETS = [
    { id: 'under_50l', label: 'Under ₹50L' },
    { id: '50l_1cr', label: '₹50L - ₹1Cr' },
    { id: '1cr_3cr', label: '₹1Cr - ₹3Cr' },
    { id: 'above_3cr', label: '₹3Cr+' },
  ];

  const PROPERTY_TYPES = [
    { id: 'APARTMENT', label: 'Apartment' },
    { id: 'VILLA', label: 'Villa' },
    { id: 'HOUSE', label: 'House' },
    { id: 'PENTHOUSE', label: 'Penthouse' },
  ];

  const BEDS_OPTIONS = [1, 2, 3, 4, 5];
  const BATHS_OPTIONS = [1, 2, 3, 4];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeContainer}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderHairline,
              },
            ]}
          >
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: colors.borderHairline }]}>
              <TouchableOpacity onPress={handleReset} style={styles.resetButton}>
                <Text style={[styles.resetText, { color: colors.brandPrimary }]}>Reset</Text>
              </TouchableOpacity>
              <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>Filters</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={22} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>

            {/* Filter Content */}
            <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Listing Type */}
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
                  Listing Type
                </Text>
                <View style={[styles.segmentedControl, { backgroundColor: colors.surfaceSubtle }]}>
                  <TouchableOpacity
                    style={[
                      styles.segmentTab,
                      !localFilters.list_type && [
                        styles.segmentTabActive,
                        { backgroundColor: colors.surface },
                        shadows.card,
                      ],
                    ]}
                    onPress={() => setField('list_type', undefined)}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        { color: !localFilters.list_type ? colors.inkPrimary : colors.inkSecondary },
                        !localFilters.list_type && styles.segmentTextActive,
                      ]}
                    >
                      Any
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.segmentTab,
                      localFilters.list_type === 'SALE' && [
                        styles.segmentTabActive,
                        { backgroundColor: colors.surface },
                        shadows.card,
                      ],
                    ]}
                    onPress={() => setField('list_type', 'SALE')}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        {
                          color:
                            localFilters.list_type === 'SALE'
                              ? colors.inkPrimary
                              : colors.inkSecondary,
                        },
                        localFilters.list_type === 'SALE' && styles.segmentTextActive,
                      ]}
                    >
                      For Sale
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.segmentTab,
                      localFilters.list_type === 'RENT' && [
                        styles.segmentTabActive,
                        { backgroundColor: colors.surface },
                        shadows.card,
                      ],
                    ]}
                    onPress={() => setField('list_type', 'RENT')}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        {
                          color:
                            localFilters.list_type === 'RENT'
                              ? colors.inkPrimary
                              : colors.inkSecondary,
                        },
                        localFilters.list_type === 'RENT' && styles.segmentTextActive,
                      ]}
                    >
                      For Rent
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Price Range Presets */}
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
                  Price Range
                </Text>
                <View style={styles.chipRow}>
                  {PRICE_PRESETS.map((preset) => {
                    const isSelected = localFilters.priceRange === preset.id;
                    return (
                      <TouchableOpacity
                        key={preset.id}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: isSelected ? colors.brandSoft : colors.surfaceSubtle,
                            borderColor: isSelected ? colors.brandPrimary : colors.borderHairline,
                          },
                        ]}
                        onPress={() => setField('priceRange', preset.id)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: isSelected ? colors.brandPrimary : colors.inkSecondary },
                            isSelected && styles.chipTextActive,
                          ]}
                        >
                          {preset.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Bedrooms */}
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>Bedrooms</Text>
                <View style={styles.chipRow}>
                  <TouchableOpacity
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          localFilters.bedrooms === undefined
                            ? colors.brandSoft
                            : colors.surfaceSubtle,
                        borderColor:
                          localFilters.bedrooms === undefined
                            ? colors.brandPrimary
                            : colors.borderHairline,
                      },
                    ]}
                    onPress={() => setField('bedrooms', undefined)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            localFilters.bedrooms === undefined
                              ? colors.brandPrimary
                              : colors.inkSecondary,
                        },
                        localFilters.bedrooms === undefined && styles.chipTextActive,
                      ]}
                    >
                      Any
                    </Text>
                  </TouchableOpacity>
                  {BEDS_OPTIONS.map((num) => {
                    const isSelected = localFilters.bedrooms === num;
                    return (
                      <TouchableOpacity
                        key={num}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: isSelected ? colors.brandSoft : colors.surfaceSubtle,
                            borderColor: isSelected ? colors.brandPrimary : colors.borderHairline,
                          },
                        ]}
                        onPress={() => setField('bedrooms', num)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: isSelected ? colors.brandPrimary : colors.inkSecondary },
                            isSelected && styles.chipTextActive,
                          ]}
                        >
                          {num}+
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Bathrooms */}
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>Bathrooms</Text>
                <View style={styles.chipRow}>
                  <TouchableOpacity
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          localFilters.bathrooms === undefined
                            ? colors.brandSoft
                            : colors.surfaceSubtle,
                        borderColor:
                          localFilters.bathrooms === undefined
                            ? colors.brandPrimary
                            : colors.borderHairline,
                      },
                    ]}
                    onPress={() => setField('bathrooms', undefined)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            localFilters.bathrooms === undefined
                              ? colors.brandPrimary
                              : colors.inkSecondary,
                        },
                        localFilters.bathrooms === undefined && styles.chipTextActive,
                      ]}
                    >
                      Any
                    </Text>
                  </TouchableOpacity>
                  {BATHS_OPTIONS.map((num) => {
                    const isSelected = localFilters.bathrooms === num;
                    return (
                      <TouchableOpacity
                        key={num}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: isSelected ? colors.brandSoft : colors.surfaceSubtle,
                            borderColor: isSelected ? colors.brandPrimary : colors.borderHairline,
                          },
                        ]}
                        onPress={() => setField('bathrooms', num)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: isSelected ? colors.brandPrimary : colors.inkSecondary },
                            isSelected && styles.chipTextActive,
                          ]}
                        >
                          {num}+
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Property Type */}
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
                  Property Type
                </Text>
                <View style={styles.chipRow}>
                  {PROPERTY_TYPES.map((type) => {
                    const isSelected = localFilters.prop_type === type.id;
                    return (
                      <TouchableOpacity
                        key={type.id}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: isSelected ? colors.brandSoft : colors.surfaceSubtle,
                            borderColor: isSelected ? colors.brandPrimary : colors.borderHairline,
                          },
                        ]}
                        onPress={() => setField('prop_type', type.id)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: isSelected ? colors.brandPrimary : colors.inkSecondary },
                            isSelected && styles.chipTextActive,
                          ]}
                        >
                          {type.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Media & Trust Toggles */}
              <View style={[styles.section, styles.switchSection]}>
                <View style={styles.switchTextWrap}>
                  <Text style={[styles.sectionTitle, { color: colors.inkPrimary, marginBottom: 2 }]}>
                    Video Walkthrough Only
                  </Text>
                  <Text style={[styles.switchSubtitle, { color: colors.inkSecondary }]}>
                    Homes with native owner video tours
                  </Text>
                </View>
                <Switch
                  value={Boolean(localFilters.hasVideoTour)}
                  onValueChange={(val) => setField('hasVideoTour', val ? true : undefined)}
                  trackColor={{ false: colors.borderHairline, true: colors.brandPrimary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.section, styles.switchSection]}>
                <View style={styles.switchTextWrap}>
                  <Text style={[styles.sectionTitle, { color: colors.inkPrimary, marginBottom: 2 }]}>
                    RERA Registered Only
                  </Text>
                  <Text style={[styles.switchSubtitle, { color: colors.inkSecondary }]}>
                    Verified RERA registration &amp; title compliance
                  </Text>
                </View>
                <Switch
                  value={Boolean(localFilters.reraOnly)}
                  onValueChange={(val) => setField('reraOnly', val ? true : undefined)}
                  trackColor={{ false: colors.borderHairline, true: colors.brandPrimary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.section, styles.switchSection]}>
                <View style={styles.switchTextWrap}>
                  <Text style={[styles.sectionTitle, { color: colors.inkPrimary, marginBottom: 2 }]}>
                    Verified Listings Only
                  </Text>
                  <Text style={[styles.switchSubtitle, { color: colors.inkSecondary }]}>
                    Properties inspected and approved by platform admins
                  </Text>
                </View>
                <Switch
                  value={Boolean(localFilters.isVerified)}
                  onValueChange={(val) => setField('isVerified', val ? true : undefined)}
                  trackColor={{ false: colors.borderHairline, true: colors.brandPrimary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </ScrollView>

            {/* Bottom Apply Button */}
            <View
              style={[
                styles.footer,
                {
                  borderTopColor: colors.borderHairline,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.applyButton,
                  { backgroundColor: colors.brandPrimary },
                  shadows.floating,
                ]}
                onPress={handleApply}
                activeOpacity={0.88}
              >
                <Text style={[styles.applyButtonText, { color: colors.brandForeground }]}>
                  View {totalMatches} {totalMatches === 1 ? 'Home' : 'Homes'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 17, 16, 0.56)',
    justifyContent: 'flex-end',
  },
  safeContainer: {
    maxHeight: '88%',
  },
  modalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    maxHeight: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  resetButton: {
    padding: 4,
  },
  resetText: {
    fontSize: 14,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 11,
  },
  segmentTabActive: {},
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextActive: {
    fontWeight: '800',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    fontWeight: '700',
  },
  switchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    marginBottom: 14,
  },
  switchTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  switchSubtitle: {
    fontSize: 12,
    marginTop: 1,
    maxWidth: 250,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  applyButton: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
  },
  applyButtonText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});

export default MobileFilterModal;
