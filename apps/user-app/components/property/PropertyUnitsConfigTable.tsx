import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { PropertyUnitOption } from '../../types/propertyDetails';
import { formatPriceInCurrency, type DisplayCurrency } from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertyUnitsConfigTableProps {
  units: PropertyUnitOption[];
  isRent: boolean;
  currency: DisplayCurrency;
  floorPlanUrl: string;
  onInspectFloorPlan: (url: string) => void;
  onMissingFloorPlan?: () => void;
  onEnquireUnit: (unitLabel: string) => void;
}

export const PropertyUnitsConfigTable = React.memo<PropertyUnitsConfigTableProps>(
  ({
    units,
    isRent,
    currency,
    floorPlanUrl,
    onInspectFloorPlan,
    onMissingFloorPlan,
    onEnquireUnit,
  }) => {
    const { colors } = useAppTheme();
    const [selectedBeds, setSelectedBeds] = useState<number | 'ALL'>('ALL');
    const [sortAsc, setSortAsc] = useState(true);

    const bedOptions = useMemo(() => {
      const set = new Set<number>();
      units.forEach((u) => set.add(u.bedrooms));
      return Array.from(set).sort((a, b) => a - b);
    }, [units]);

    const filteredUnits = useMemo(() => {
      const base =
        selectedBeds === 'ALL'
          ? units
          : units.filter((u) => u.bedrooms === selectedBeds);
      return [...base].sort((a, b) => (sortAsc ? a.price - b.price : b.price - a.price));
    }, [units, selectedBeds, sortAsc]);

    if (!units || units.length === 0) return null;

    return (
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.heading, { color: colors.inkPrimary }]}>
              Pricing &amp; available configurations
            </Text>
            <Text style={[styles.subheading, { color: colors.inkSecondary }]}>
              Tap a configuration to request availability or inspect its plan
            </Text>
          </View>
        </View>

        {/* Bed Filter Chips */}
        <View style={styles.filtersRow}>
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => {
              triggerSelectionHaptic();
              setSelectedBeds('ALL');
            }}
            style={[
              styles.filterChip,
              {
                backgroundColor: selectedBeds === 'ALL' ? colors.brandSoft : colors.surface,
                borderColor: selectedBeds === 'ALL' ? colors.brandPrimary : colors.borderHairline,
              },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                { color: selectedBeds === 'ALL' ? colors.brandPrimary : colors.inkPrimary },
              ]}
            >
              All ({units.length})
            </Text>
          </TouchableOpacity>

          {bedOptions.map((bed) => {
            const active = selectedBeds === bed;
            return (
              <TouchableOpacity
                key={`bed-${bed}`}
                activeOpacity={0.78}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSelectedBeds(bed);
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.brandSoft : colors.surface,
                    borderColor: active ? colors.brandPrimary : colors.borderHairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? colors.brandPrimary : colors.inkPrimary },
                  ]}
                >
                  {bed} BHK
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Sortable Table Header */}
        <View
          style={[
            styles.tableHeader,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderHairline,
            },
          ]}
        >
          <Text style={[styles.colHeader, { flex: 1.5, color: colors.inkSecondary }]}>
            Unit / Plan
          </Text>
          <Text style={[styles.colHeader, { flex: 0.9, color: colors.inkSecondary }]}>
            Sq.Ft.
          </Text>
          <Text style={[styles.colHeader, { flex: 0.85, color: colors.inkSecondary }]}>
            Status
          </Text>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              triggerSelectionHaptic();
              setSortAsc((prev) => !prev);
            }}
            style={[styles.sortHeaderBtn, { flex: 1.15 }]}
          >
            <Text style={[styles.colHeader, { color: colors.brandPrimary }]}>
              {isRent ? 'Rent' : 'Price'} {sortAsc ? '↑' : '↓'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Rows */}
        <View style={[styles.rowsWrap, { borderColor: colors.borderHairline }]}>
          {filteredUnits.map((unit, idx) => {
            const thumbUrl = unit.floorPlanUrl || floorPlanUrl;
            const isAvail = unit.availability.toUpperCase().includes('AVAIL') || unit.availability.includes('Left');
            return (
              <View
                key={unit.id}
                style={[
                  styles.unitRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onEnquireUnit(unit.unitLabel);
                  }}
                  style={styles.unitMainTap}
                >
                  <View style={styles.unitPlanCell}>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => {
                        triggerSelectionHaptic();
                        if (thumbUrl) {
                          onInspectFloorPlan(thumbUrl);
                        } else if (onMissingFloorPlan) {
                          onMissingFloorPlan();
                        } else {
                          onEnquireUnit(unit.unitLabel);
                        }
                      }}
                      style={[
                        styles.planThumbWrap,
                        { borderColor: colors.borderHairline, backgroundColor: colors.surfaceSubtle },
                      ]}
                    >
                      {thumbUrl ? (
                        <Image source={{ uri: thumbUrl }} style={styles.planThumb} resizeMode="cover" />
                      ) : (
                        <View style={styles.planThumbFallback}>
                          <MaterialCommunityIcons
                            name="floor-plan"
                            size={16}
                            color={colors.inkMuted}
                          />
                        </View>
                      )}
                    </TouchableOpacity>
                    <View style={styles.unitMeta}>
                      <Text style={[styles.unitName, { color: colors.inkPrimary }]} numberOfLines={1}>
                        {unit.unitLabel}
                      </Text>
                      <Text style={[styles.unitSpecs, { color: colors.inkSecondary }]} numberOfLines={1}>
                        {unit.bedrooms} bd · {unit.bathrooms} ba{unit.floorNumber ? ` · Fl ${unit.floorNumber}` : ''}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.sqftCell, { color: colors.inkPrimary }]}>
                    {unit.areaSqft.toLocaleString('en-IN')}
                  </Text>

                  <View style={styles.statusCell}>
                    <View
                      style={[
                        styles.availBadge,
                        {
                          backgroundColor: isAvail ? colors.brandSoft : colors.surfaceSubtle,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.availText,
                          { color: isAvail ? colors.brandPrimary : colors.inkSecondary },
                        ]}
                      >
                        {unit.availability === 'AVAILABLE' ? 'Now' : unit.availability}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.priceCell}>
                    <Text style={[styles.priceValue, { color: colors.inkPrimary }]} numberOfLines={1}>
                      {formatPriceInCurrency(unit.price, currency, isRent ? 'RENT' : 'SALE', true)}
                    </Text>
                    <Ionicons name="chevron-forward" size={13} color={colors.inkMuted} />
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </View>
    );
  }
);

PropertyUnitsConfigTable.displayName = 'PropertyUnitsConfigTable';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  headerRow: {
    marginBottom: 12,
  },
  heading: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  subheading: {
    fontSize: 12.5,
    marginTop: 2,
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderWidth: 1,
  },
  colHeader: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sortHeaderBtn: {
    alignItems: 'flex-end',
  },
  rowsWrap: {
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderWidth: 1,
    borderTopWidth: 0,
    overflow: 'hidden',
  },
  unitRow: {
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  unitMainTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unitPlanCell: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  planThumbWrap: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  planThumb: {
    width: '100%',
    height: '100%',
  },
  planThumbFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitMeta: {
    flex: 1,
  },
  unitName: {
    fontSize: 13,
    fontWeight: '700',
  },
  unitSpecs: {
    fontSize: 11,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  sqftCell: {
    flex: 0.9,
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  statusCell: {
    flex: 0.85,
    alignItems: 'flex-start',
  },
  availBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  availText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  priceCell: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
  },
  priceValue: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
