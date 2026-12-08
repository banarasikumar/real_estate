import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ALL_DEMO_PROPERTIES } from '../../data/mockProperties';
import type { EnrichedPropertyDetails } from '../../types/propertyDetails';
import type { RecentlyViewedProperty } from '../../utils/localPersistence';
import {
  formatPerSqftInCurrency,
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertyRecentlyViewedCompareProps {
  currentProperty: EnrichedPropertyDetails;
  recentItems: RecentlyViewedProperty[];
  currency: DisplayCurrency;
  onPressProperty: (property: any) => void;
}

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80';

export const PropertyRecentlyViewedCompare = React.memo<PropertyRecentlyViewedCompareProps>(
  ({ currentProperty, recentItems, currency, onPressProperty }) => {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const [sheetVisible, setSheetVisible] = useState(false);

    const peers = useMemo(() => {
      const seen = new Set<string>([currentProperty.id]);
      const list: any[] = [];

      for (const item of recentItems) {
        if (!item?.id || seen.has(item.id)) continue;
        seen.add(item.id);
        list.push(item);
        if (list.length >= 3) break;
      }

      if (list.length < 3) {
        const sameCity = ALL_DEMO_PROPERTIES.filter(
          (p) =>
            !seen.has(p.id) &&
            p.city.toLowerCase() === currentProperty.city.toLowerCase()
        );
        for (const p of sameCity) {
          seen.add(p.id);
          list.push({
            id: p.id,
            title: p.title,
            price: p.price,
            list_type: p.list_type,
            prop_type: p.prop_type,
            bedrooms: p.bedrooms,
            bathrooms: p.bathrooms,
            area_sqft: p.area_sqft,
            address: p.address,
            city: p.city,
            imageUrl: p.property_media?.[0]?.url || FALLBACK_IMAGE,
          });
          if (list.length >= 3) break;
        }
      }

      return list;
    }, [currentProperty.id, currentProperty.city, recentItems]);

    if (peers.length === 0) return null;

    const currentEntry = {
      id: currentProperty.id,
      title: currentProperty.title,
      price: currentProperty.price,
      list_type: currentProperty.list_type,
      prop_type: currentProperty.prop_type,
      bedrooms: currentProperty.bedrooms,
      bathrooms: currentProperty.bathrooms,
      area_sqft: currentProperty.area_sqft,
      address: currentProperty.address,
      city: currentProperty.city,
      imageUrl: currentProperty.categorizedMedia[0]?.url || FALLBACK_IMAGE,
      isCurrent: true,
    };

    const rows = [currentEntry, ...peers.map((p) => ({ ...p, isCurrent: false }))];

    return (
      <View style={styles.container}>
        <Text style={[styles.heading, { color: colors.inkPrimary }]}>
          Compared to recently viewed
        </Text>

        <View
          style={[
            styles.tableCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderHairline,
            },
          ]}
        >
          <View style={[styles.colHeaderRow, { borderBottomColor: colors.borderHairline }]}>
            <Text style={[styles.colLabel, { flex: 1.7, color: colors.inkMuted }]}>
              Residence
            </Text>
            <Text style={[styles.colLabel, { flex: 1, textAlign: 'right', color: colors.inkMuted }]}>
              Price
            </Text>
            <Text style={[styles.colLabel, { flex: 0.55, textAlign: 'right', color: colors.inkMuted }]}>
              Beds
            </Text>
          </View>

          {rows.map((row, idx) => (
            <TouchableOpacity
              key={`${row.id}-${idx}`}
              activeOpacity={row.isCurrent ? 1 : 0.8}
              disabled={row.isCurrent}
              onPress={() => {
                triggerSelectionHaptic();
                onPressProperty(row);
              }}
              style={[
                styles.rowItem,
                idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
                row.isCurrent && { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <View style={styles.leftCell}>
                <Image
                  source={{ uri: row.imageUrl || FALLBACK_IMAGE }}
                  style={[styles.thumb, { backgroundColor: colors.surfaceSubtle }]}
                  resizeMode="cover"
                />
                <View style={styles.titleWrap}>
                  {row.isCurrent && (
                    <View style={[styles.currentPill, { backgroundColor: colors.brandSoft }]}>
                      <Text style={[styles.currentPillText, { color: colors.brandPrimary }]}>
                        Current
                      </Text>
                    </View>
                  )}
                  <Text style={[styles.rowTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                    {row.title}
                  </Text>
                  <Text style={[styles.rowSub, { color: colors.inkSecondary }]} numberOfLines={1}>
                    {row.city || row.address}
                  </Text>
                </View>
              </View>

              <View style={styles.priceCell}>
                <Text style={[styles.rowPrice, { color: colors.inkPrimary }]} numberOfLines={1}>
                  {formatPriceInCurrency(row.price, currency, row.list_type, true)}
                </Text>
                {row.area_sqft ? (
                  <Text style={[styles.rowPsf, { color: colors.inkMuted }]} numberOfLines={1}>
                    {formatPerSqftInCurrency(row.price, row.area_sqft, currency, row.list_type)}
                  </Text>
                ) : null}
              </View>

              <Text style={[styles.bedsCell, { color: colors.inkPrimary }]}>
                {row.bedrooms ?? '—'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => {
            triggerSelectionHaptic();
            setSheetVisible(true);
          }}
          style={[
            styles.exploreBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderHairline,
            },
          ]}
        >
          <Text style={[styles.exploreBtnText, { color: colors.brandPrimary }]}>
            Explore side-by-side comparison
          </Text>
        </TouchableOpacity>

        {/* Full Side-by-Side Comparison Sheet Modal */}
        <Modal
          visible={sheetVisible}
          animationType="slide"
          transparent
          statusBarTranslucent
          onRequestClose={() => setSheetVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <TouchableOpacity
              style={styles.modalDismiss}
              activeOpacity={1}
              onPress={() => setSheetVisible(false)}
            />
            <View
              style={[
                styles.modalSheet,
                {
                  backgroundColor: colors.surface,
                  paddingBottom: Math.max(insets.bottom, 16) + 8,
                },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.inkPrimary }]}>
                  Side-by-Side Comparison
                </Text>
                <TouchableOpacity
                  onPress={() => setSheetVisible(false)}
                  style={[styles.closeCircle, { backgroundColor: colors.surfaceSubtle }]}
                >
                  <Ionicons name="close" size={19} color={colors.inkPrimary} />
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.compareRail}>
                {rows.map((item) => (
                  <View
                    key={`cmp-${item.id}`}
                    style={[
                      styles.compareCol,
                      {
                        backgroundColor: item.isCurrent ? colors.surfaceSubtle : colors.surface,
                        borderColor: item.isCurrent ? colors.brandPrimary : colors.borderHairline,
                      },
                    ]}
                  >
                    <Image
                      source={{ uri: item.imageUrl || FALLBACK_IMAGE }}
                      style={styles.comparePhoto}
                      resizeMode="cover"
                    />
                    <Text style={[styles.compareTitle, { color: colors.inkPrimary }]} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <View style={[styles.metricRow, { borderTopColor: colors.borderHairline }]}>
                      <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Price</Text>
                      <Text style={[styles.metricVal, { color: colors.inkPrimary }]}>
                        {formatPriceInCurrency(item.price, currency, item.list_type, true)}
                      </Text>
                    </View>
                    <View style={[styles.metricRow, { borderTopColor: colors.borderHairline }]}>
                      <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Rate</Text>
                      <Text style={[styles.metricVal, { color: colors.inkPrimary }]}>
                        {formatPerSqftInCurrency(item.price, item.area_sqft, currency, item.list_type) || '—'}
                      </Text>
                    </View>
                    <View style={[styles.metricRow, { borderTopColor: colors.borderHairline }]}>
                      <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Size</Text>
                      <Text style={[styles.metricVal, { color: colors.inkPrimary }]}>
                        {item.area_sqft ? `${Number(item.area_sqft).toLocaleString('en-IN')} sqft` : '—'}
                      </Text>
                    </View>
                    <View style={[styles.metricRow, { borderTopColor: colors.borderHairline }]}>
                      <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Config</Text>
                      <Text style={[styles.metricVal, { color: colors.inkPrimary }]}>
                        {item.bedrooms ?? 3}B · {item.bathrooms ?? 3}Ba
                      </Text>
                    </View>
                    {!item.isCurrent && (
                      <TouchableOpacity
                        activeOpacity={0.82}
                        onPress={() => {
                          setSheetVisible(false);
                          onPressProperty(item);
                        }}
                        style={[styles.openColBtn, { backgroundColor: colors.brandSoft }]}
                      >
                        <Text style={[styles.openColBtnText, { color: colors.brandPrimary }]}>
                          Open listing
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }
);

PropertyRecentlyViewedCompare.displayName = 'PropertyRecentlyViewedCompare';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  heading: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
    marginBottom: 12,
  },
  tableCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  colHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  colLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 8,
  },
  leftCell: {
    flex: 1.7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  titleWrap: {
    flex: 1,
  },
  currentPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    marginBottom: 2,
  },
  currentPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  rowTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 11,
    marginTop: 1,
  },
  priceCell: {
    flex: 1,
    alignItems: 'flex-end',
  },
  rowPrice: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rowPsf: {
    fontSize: 10.5,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  bedsCell: {
    flex: 0.55,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  exploreBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
  },
  exploreBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  modalDismiss: {
    flex: 1,
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 18,
    maxHeight: '78%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareRail: {
    paddingHorizontal: 20,
    gap: 12,
    paddingBottom: 10,
  },
  compareCol: {
    width: 176,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 10,
  },
  comparePhoto: {
    width: '100%',
    height: 98,
    borderRadius: 10,
    marginBottom: 8,
  },
  compareTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    minHeight: 34,
    marginBottom: 8,
  },
  metricRow: {
    borderTopWidth: 1,
    paddingVertical: 7,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
  },
  metricVal: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  openColBtn: {
    marginTop: 8,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  openColBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
