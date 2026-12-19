import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  SearchRegion,
  RECENT_SEARCH_HISTORY,
  SUGGESTED_SEARCHES,
  getSearchSuggestions,
  findRegionByNameOrCity,
  getRegionById,
} from '../data/searchRegions';
import { useAppTheme } from '../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../utils/haptics';
import { SearchClearCircleIcon } from './map/MapActionIcons';

export interface MobileSearchModalProps {
  visible: boolean;
  initialQuery?: string;
  initialListType?: 'SALE' | 'RENT' | string;
  onClose: () => void;
  onSelectRegion: (region: SearchRegion, listType: string) => void;
  onSelectQuery: (query: string, listType: string) => void;
  onSelectCurrentLocation?: (listType: string) => void;
  onListTypeChange?: (listType: 'SALE' | 'RENT') => void;
  onOpenVoiceSearch?: () => void;
}

type TabType = 'SALE' | 'RENT' | 'SOLD';

export const MobileSearchModal: React.FC<MobileSearchModalProps> = ({
  visible,
  initialQuery = '',
  initialListType = 'SALE',
  onClose,
  onSelectRegion,
  onSelectQuery,
  onSelectCurrentLocation,
  onListTypeChange,
  onOpenVoiceSearch,
}) => {
  const { colors, isDark } = useAppTheme();
  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<TabType>(
    initialListType === 'RENT' ? 'RENT' : 'SALE'
  );

  // Sync state when modal is opened or props change
  useEffect(() => {
    if (visible) {
      setQuery(initialQuery);
      setActiveTab(initialListType === 'RENT' ? 'RENT' : 'SALE');
    }
  }, [visible, initialQuery, initialListType]);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    if (tab === 'SALE') {
      onListTypeChange?.('SALE');
    } else if (tab === 'RENT') {
      onListTypeChange?.('RENT');
    } else {
      onListTypeChange?.('SALE');
    }
  };

  const getPlaceholder = () => {
    if (activeTab === 'RENT') {
      return 'Try "Rentals with patios"';
    }
    if (activeTab === 'SALE') {
      return 'Try "Homes with pools"';
    }
    return 'Try "Recently sold homes"';
  };

  const handleSelectItem = (text: string, regionId?: string) => {
    if (regionId) {
      const region = getRegionById(regionId);
      if (region) {
        onSelectRegion(region, activeTab);
        onClose();
        return;
      }
    }

    const matchedRegion = findRegionByNameOrCity(text);
    if (matchedRegion) {
      onSelectRegion(matchedRegion, activeTab);
      onClose();
      return;
    }

    onSelectQuery(text, activeTab);
    onClose();
  };

  const handleSearchSubmit = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    handleSelectItem(trimmed);
  };

  const handleCurrentLocation = () => {
    triggerSelectionHaptic();
    onClose();
    if (onSelectCurrentLocation) {
      onSelectCurrentLocation(activeTab);
    } else {
      onSelectQuery('Current location', activeTab);
    }
  };

  const liveSuggestions = useMemo(() => {
    if (!query.trim()) return [];
    return getSearchSuggestions(query);
  }, [query]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.surface }]}
        edges={['top', 'left', 'right', 'bottom']}
      >
        <KeyboardAvoidingView
          style={styles.keyboardAvoid}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Top Search Input Capsule Bar */}
          <View style={[styles.header, { backgroundColor: colors.surface }]}>
            <View style={[styles.searchBar, { backgroundColor: colors.surfaceSubtle }]}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="arrow-back" size={22} color={colors.inkPrimary} />
              </TouchableOpacity>

              <TextInput
                style={[styles.input, { color: colors.inkPrimary }]}
                placeholder={getPlaceholder()}
                placeholderTextColor={colors.inkMuted}
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={handleSearchSubmit}
                returnKeyType="search"
                autoFocus
                autoCorrect={false}
                clearButtonMode="never"
              />

              {query.length > 0 ? (
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => setQuery('')}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search text"
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <SearchClearCircleIcon
                    size={20}
                    backgroundColor={
                      isDark ? 'rgba(151, 168, 174, 0.2)' : 'rgba(62, 72, 75, 0.12)'
                    }
                    iconColor={isDark ? '#C5D1D5' : colors.inkMuted}
                  />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onClose();
                    onOpenVoiceSearch?.();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Voice search"
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="mic" size={22} color={colors.inkPrimary} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Tab Switcher: [ For sale | For rent | Sold ] */}
          <View
            style={[
              styles.tabsContainer,
              {
                borderBottomColor: colors.borderHairline,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.tabItem}
              onPress={() => handleTabChange('SALE')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: activeTab === 'SALE' ? colors.brandPrimary : colors.inkSecondary },
                  activeTab === 'SALE' && styles.tabTextActive,
                ]}
              >
                For sale
              </Text>
              {activeTab === 'SALE' && (
                <View style={[styles.tabIndicator, { backgroundColor: colors.brandPrimary }]} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tabItem}
              onPress={() => handleTabChange('RENT')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: activeTab === 'RENT' ? colors.brandPrimary : colors.inkSecondary },
                  activeTab === 'RENT' && styles.tabTextActive,
                ]}
              >
                For rent
              </Text>
              {activeTab === 'RENT' && (
                <View style={[styles.tabIndicator, { backgroundColor: colors.brandPrimary }]} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tabItem}
              onPress={() => handleTabChange('SOLD')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: activeTab === 'SOLD' ? colors.brandPrimary : colors.inkSecondary },
                  activeTab === 'SOLD' && styles.tabTextActive,
                ]}
              >
                Sold
              </Text>
              {activeTab === 'SOLD' && (
                <View style={[styles.tabIndicator, { backgroundColor: colors.brandPrimary }]} />
              )}
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Quick Action: Current location */}
            <TouchableOpacity
              style={styles.locationRow}
              onPress={handleCurrentLocation}
              activeOpacity={0.65}
            >
              <Ionicons name="navigate-sharp" size={20} color={colors.brandPrimary} />
              <Text style={[styles.locationText, { color: colors.inkPrimary }]}>
                Current location
              </Text>
            </TouchableOpacity>

            <View
              style={[
                styles.sectionBand,
                {
                  backgroundColor: colors.canvas,
                  borderColor: colors.borderHairline,
                },
              ]}
            />

            {/* When query is empty, show Search History & Suggested Searches */}
            {query.trim().length === 0 ? (
              <>
                {/* Search history Section */}
                <View style={[styles.section, { backgroundColor: colors.surface }]}>
                  <Text style={[styles.sectionHeader, { color: colors.inkPrimary }]}>
                    Search history
                  </Text>
                  {RECENT_SEARCH_HISTORY.map((item, index) => (
                    <TouchableOpacity
                      key={item.id || `hist-${index}`}
                      style={[styles.rowItem, { borderBottomColor: colors.borderHairline }]}
                      onPress={() => handleSelectItem(item.text, item.regionId)}
                      activeOpacity={0.65}
                    >
                      <Ionicons
                        name="time-outline"
                        size={18}
                        color={colors.inkSecondary}
                        style={styles.rowIcon}
                      />
                      <View style={styles.rowTextWrap}>
                        <Text style={[styles.rowText, { color: colors.inkPrimary }]}>
                          {item.text}
                        </Text>
                        {item.subtext ? (
                          <Text style={[styles.rowSubtext, { color: colors.inkSecondary }]}>
                            {item.subtext}
                          </Text>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>

                <View
                  style={[
                    styles.sectionBand,
                    {
                      backgroundColor: colors.canvas,
                      borderColor: colors.borderHairline,
                    },
                  ]}
                />

                {/* Suggested searches Section */}
                <View style={[styles.section, { backgroundColor: colors.surface }]}>
                  <Text style={[styles.sectionHeader, { color: colors.inkPrimary }]}>
                    Suggested searches
                  </Text>
                  {SUGGESTED_SEARCHES.map((item, index) => (
                    <TouchableOpacity
                      key={item.id || `sugg-${index}`}
                      style={[styles.rowItem, { borderBottomColor: colors.borderHairline }]}
                      onPress={() => handleSelectItem(item.text, item.regionId)}
                      activeOpacity={0.65}
                    >
                      <Ionicons
                        name="search-outline"
                        size={18}
                        color={colors.inkSecondary}
                        style={styles.rowIcon}
                      />
                      <View style={styles.rowTextWrap}>
                        <Text style={[styles.rowText, { color: colors.inkPrimary }]}>
                          {item.text}
                        </Text>
                        {item.subtitle ? (
                          <Text style={[styles.rowSubtext, { color: colors.inkSecondary }]}>
                            {item.subtitle}
                          </Text>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : (
              /* Live Dynamic Search Results */
              <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <Text style={[styles.sectionHeader, { color: colors.inkPrimary }]}>
                  Locations &amp; Suggestions
                </Text>
                {liveSuggestions.map((item, index) => (
                  <TouchableOpacity
                    key={item.id || `live-${index}`}
                    style={[styles.rowItem, { borderBottomColor: colors.borderHairline }]}
                    onPress={() => handleSelectItem(item.text, item.regionId)}
                    activeOpacity={0.65}
                  >
                    <Ionicons
                      name={item.regionId ? 'location-outline' : 'search-outline'}
                      size={20}
                      color={colors.inkSecondary}
                      style={styles.rowIcon}
                    />
                    <View style={styles.rowTextWrap}>
                      <Text style={[styles.rowText, { color: colors.inkPrimary }]}>
                        {item.text}
                      </Text>
                      {item.subtitle ? (
                        <Text style={[styles.rowSubtext, { color: colors.inkSecondary }]}>
                          {item.subtitle}
                        </Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    height: 48,
    paddingHorizontal: 12,
  },
  backButton: {
    padding: 6,
    marginRight: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  actionButton: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  tabText: {
    fontSize: 15,
    fontWeight: '500',
  },
  tabTextActive: {
    fontWeight: '700',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: -1,
    left: '20%',
    right: '20%',
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  scrollContent: {
    flex: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 52,
  },
  locationText: {
    marginLeft: 16,
    fontSize: 16,
    fontWeight: '500',
  },
  sectionBand: {
    height: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  section: {},
  sectionHeader: {
    fontSize: 16,
    fontWeight: '700',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: {
    width: 24,
    textAlign: 'center',
  },
  rowTextWrap: {
    flex: 1,
    marginLeft: 16,
    justifyContent: 'center',
  },
  rowText: {
    fontSize: 15,
    fontWeight: '400',
  },
  rowSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
});
