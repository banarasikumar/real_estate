import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  Switch,
  TextInput,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';
import type {
  AmenityFilterKey,
  FilterListingMode,
  FloorPreferenceFilter,
  FurnishingFilter,
  MobileFilterState,
  MoveInWindowFilter,
  PetPolicyFilter,
  PossessionFilter,
  SpaceTypeFilter,
} from '../../utils/propertyFilters';
import { SearchClearCircleIcon } from '../map/MapActionIcons';
import {
  FilterAmenityIcon,
  FilterAnyTypeIcon,
  FilterApartmentIcon,
  FilterCommercialIcon,
  FilterEntireHomeIcon,
  FilterFurnishedIcon,
  FilterHouseIcon,
  FilterNoPetsIcon,
  FilterPenthouseIcon,
  FilterPetAllowedIcon,
  FilterPrivateRoomIcon,
  FilterSemiFurnishedIcon,
  FilterUnfurnishedIcon,
  FilterVillaIcon,
} from './FilterIcons';

export type ArrayFilterKey = 'bedroomValues' | 'propTypes' | 'furnishing' | 'amenities' | 'facing';
export type ScalarSetter = <K extends keyof MobileFilterState>(
  key: K,
  value: MobileFilterState[K],
  toggleOff?: boolean
) => void;
export type ArrayToggler = <T extends string | number>(key: ArrayFilterKey, val: T) => void;

const BEDROOM_PILLS: Array<{ value: number; label: string }> = [
  { value: 0, label: 'Studio' },
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5+' },
];

const BATHROOM_PILLS: Array<{ value: number | undefined; label: string }> = [
  { value: undefined, label: 'Any' },
  { value: 1, label: '1+' },
  { value: 2, label: '2+' },
  { value: 3, label: '3+' },
  { value: 4, label: '4+' },
];

const FURNISHING_CARDS: Array<{ id: FurnishingFilter; label: string }> = [
  { id: 'FURNISHED', label: 'Furnished' },
  { id: 'SEMI_FURNISHED', label: 'Semi-Furnished' },
  { id: 'UNFURNISHED', label: 'Unfurnished' },
];

const TOP_AMENITIES: Array<{ key: AmenityFilterKey; label: string }> = [
  { key: 'AC', label: 'A/C' },
  { key: 'PARKING', label: 'Parking' },
  { key: 'POWER_BACKUP', label: 'Power Backup' },
  { key: 'POOL', label: 'Pool' },
  { key: 'GYM', label: 'Gym' },
  { key: 'SECURITY', label: '24/7 Security' },
];

const MORE_AMENITIES: Array<{ key: AmenityFilterKey; label: string }> = [
  { key: 'LIFT', label: 'Lift' },
  { key: 'CLUBHOUSE', label: 'Clubhouse' },
  { key: 'EV_CHARGING', label: 'EV Charging' },
  { key: 'LAUNDRY', label: 'Laundry' },
  { key: 'DECK', label: 'Sky Deck' },
  { key: 'VAASTU', label: 'Vaastu' },
];

const MOVE_IN_OPTIONS: Array<{ id: MoveInWindowFilter | undefined; label: string }> = [
  { id: undefined, label: 'Anytime' },
  { id: 'IMMEDIATE', label: 'Immediate' },
  { id: '15_DAYS', label: '≤ 15 days' },
  { id: '30_DAYS', label: '≤ 30 days' },
];

const POSSESSION_OPTIONS: Array<{ id: PossessionFilter | undefined; label: string }> = [
  { id: undefined, label: 'Any' },
  { id: 'READY_TO_MOVE', label: 'Ready to Move' },
  { id: 'UNDER_CONSTRUCTION', label: 'Under Construction' },
];

const MAINTENANCE_CAPS: Array<{ value: number | undefined; label: string }> = [
  { value: undefined, label: 'Any' },
  { value: 5000, label: '≤ ₹5K' },
  { value: 10000, label: '≤ ₹10K' },
  { value: 20000, label: '≤ ₹20K' },
  { value: 35000, label: '≤ ₹35K' },
];

const MIN_AREA_OPTIONS: Array<{ value: number | undefined; label: string }> = [
  { value: undefined, label: 'Any' },
  { value: 600, label: '600+' },
  { value: 1000, label: '1,000+' },
  { value: 1500, label: '1,500+' },
  { value: 2500, label: '2,500+' },
  { value: 4000, label: '4,000+' },
];

const MAX_AREA_OPTIONS: Array<{ value: number | undefined; label: string }> = [
  { value: undefined, label: 'Any' },
  { value: 1200, label: '1,200' },
  { value: 2000, label: '2,000' },
  { value: 3500, label: '3,500' },
  { value: 5000, label: '5,000' },
];

const FACING_OPTIONS = ['North', 'East', 'North-East', 'West', 'South'] as const;

const PARKING_OPTIONS: Array<{ value: number | undefined; label: string }> = [
  { value: undefined, label: 'Any' },
  { value: 1, label: '1+' },
  { value: 2, label: '2+' },
  { value: 3, label: '3+' },
];

const FLOOR_PREF_OPTIONS: Array<{ id: FloorPreferenceFilter | undefined; label: string }> = [
  { id: undefined, label: 'Any' },
  { id: 'SINGLE_STORY', label: 'Single-story' },
  { id: 'MID_FLOOR', label: 'Mid Floor' },
  { id: 'HIGH_RISE', label: 'High Rise' },
];

const PROPERTY_AGE_OPTIONS: Array<{ value: number | undefined; label: string }> = [
  { value: undefined, label: 'Any' },
  { value: 2, label: 'New (<2 yrs)' },
  { value: 5, label: '<5 yrs' },
  { value: 10, label: '<10 yrs' },
];

const LISTED_WITHIN_OPTIONS: Array<{ value: number | undefined; label: string }> = [
  { value: undefined, label: 'Any' },
  { value: 1, label: '24 hours' },
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
];

function useIOSCardColors() {
  const { colors, isDark, shadows } = useAppTheme();
  return {
    colors,
    isDark,
    shadows,
    cardBg: isDark ? '#151E22' : '#FFFFFF',
    cardBorder: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.04)',
    subtleTileBg: isDark ? 'rgba(255,255,255,0.05)' : '#F5F7F8',
    subtlePillBg: isDark ? 'rgba(255,255,255,0.06)' : '#F2F4F6',
    insetDivider: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
  };
}

interface PillChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  subtleBg: string;
  brandSoft: string;
  brandPrimary: string;
  inkSecondary: string;
}

const IOSPillChip: React.FC<PillChipProps> = React.memo(
  ({ label, selected, onPress, subtleBg, brandSoft, brandPrimary, inkSecondary }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.pillChip,
        {
          backgroundColor: selected ? brandSoft : subtleBg,
          borderColor: selected ? brandPrimary : 'transparent',
        },
        pressed && styles.pressedItem,
      ]}
    >
      <Text
        style={[
          styles.pillText,
          {
            color: selected ? brandPrimary : inkSecondary,
            fontWeight: selected ? '700' : '600',
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  )
);
IOSPillChip.displayName = 'IOSPillChip';

interface IOSSwitchRowProps {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (nextVal: boolean) => void;
  showDivider?: boolean;
}

const IOSSwitchRow: React.FC<IOSSwitchRowProps> = React.memo(
  ({ title, subtitle, value, onChange, showDivider = false }) => {
    const { colors, insetDivider } = useIOSCardColors();
    return (
      <View
        style={[
          styles.switchRow,
          showDivider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: insetDivider },
        ]}
      >
        <View style={styles.switchTextWrap}>
          <Text style={[styles.switchLabel, { color: colors.inkPrimary }]}>{title}</Text>
          <Text style={[styles.switchSub, { color: colors.inkSecondary }]}>{subtitle}</Text>
        </View>
        <Switch
          value={value}
          onValueChange={(nextVal) => {
            triggerSelectionHaptic();
            onChange(nextVal);
          }}
          trackColor={{ false: colors.borderHairline, true: colors.brandPrimary }}
          thumbColor="#FFFFFF"
        />
      </View>
    );
  }
);
IOSSwitchRow.displayName = 'IOSSwitchRow';

// -----------------------------------------------------------------------------
// 1. Rooms Card (Bedrooms BHK Multi-Select + Bathrooms)
// -----------------------------------------------------------------------------
interface RoomsFilterCardProps {
  bedroomValues?: number[];
  legacyBedrooms?: number;
  bathrooms?: number;
  onToggleArray: ArrayToggler;
  onSetScalar: ScalarSetter;
  onResetBedrooms: () => void;
}

export const RoomsFilterCard: React.FC<RoomsFilterCardProps> = React.memo(
  ({ bedroomValues, legacyBedrooms, bathrooms, onToggleArray, onSetScalar, onResetBedrooms }) => {
    const { colors, shadows, cardBg, cardBorder, subtlePillBg, insetDivider } = useIOSCardColors();
    const isAnyBeds = !bedroomValues?.length && !legacyBedrooms;

    return (
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>Bedrooms (BHK)</Text>
          <Text style={[styles.sectionHint, { color: colors.inkSecondary }]}>Multi-select</Text>
        </View>

        <View style={styles.pillRow}>
          <IOSPillChip
            label="Any"
            selected={isAnyBeds}
            onPress={onResetBedrooms}
            subtleBg={subtlePillBg}
            brandSoft={colors.brandSoft}
            brandPrimary={colors.brandPrimary}
            inkSecondary={colors.inkSecondary}
          />
          {BEDROOM_PILLS.map((item) => (
            <IOSPillChip
              key={item.value}
              label={item.label}
              selected={bedroomValues?.includes(item.value) ?? false}
              onPress={() => onToggleArray('bedroomValues', item.value)}
              subtleBg={subtlePillBg}
              brandSoft={colors.brandSoft}
              brandPrimary={colors.brandPrimary}
              inkSecondary={colors.inkSecondary}
            />
          ))}
        </View>

        <View style={[styles.insetDividerLine, { backgroundColor: insetDivider }]} />

        <Text style={[styles.cardTitle, { color: colors.inkPrimary, marginBottom: 11 }]}>
          Bathrooms
        </Text>
        <View style={styles.pillRow}>
          {BATHROOM_PILLS.map((item) => (
            <IOSPillChip
              key={item.label}
              label={item.label}
              selected={item.value === undefined ? !bathrooms : bathrooms === item.value}
              onPress={() => onSetScalar('bathrooms', item.value, item.value !== undefined)}
              subtleBg={subtlePillBg}
              brandSoft={colors.brandSoft}
              brandPrimary={colors.brandPrimary}
              inkSecondary={colors.inkSecondary}
            />
          ))}
        </View>
      </View>
    );
  }
);
RoomsFilterCard.displayName = 'RoomsFilterCard';

// -----------------------------------------------------------------------------
// 2. Property Type Card
// -----------------------------------------------------------------------------
interface PropertyTypeCardProps {
  mode: FilterListingMode;
  propTypes?: string[];
  legacyPropType?: string;
  onToggleArray: ArrayToggler;
  onResetPropTypes: () => void;
}

export const PropertyTypeCard: React.FC<PropertyTypeCardProps> = React.memo(
  ({ mode, propTypes, legacyPropType, onToggleArray, onResetPropTypes }) => {
    const { colors, shadows, cardBg, cardBorder, subtleTileBg } = useIOSCardColors();

    const items = useMemo(() => {
      const base = [
        { id: 'ANY', label: 'Any' },
        { id: 'APARTMENT', label: 'Apartment' },
        { id: 'VILLA', label: 'Villa' },
        { id: 'HOUSE', label: 'House' },
        { id: 'PENTHOUSE', label: 'Penthouse' },
      ];
      if (mode === 'SALE') base.push({ id: 'COMMERCIAL', label: 'Commercial' });
      return base;
    }, [mode]);

    const renderIcon = (id: string, color: string) => {
      switch (id) {
        case 'APARTMENT':
          return <FilterApartmentIcon color={color} size={22} />;
        case 'VILLA':
          return <FilterVillaIcon color={color} size={22} />;
        case 'HOUSE':
          return <FilterHouseIcon color={color} size={22} />;
        case 'PENTHOUSE':
          return <FilterPenthouseIcon color={color} size={22} />;
        case 'COMMERCIAL':
          return <FilterCommercialIcon color={color} size={22} />;
        default:
          return <FilterAnyTypeIcon color={color} size={22} />;
      }
    };

    return (
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>Property Type</Text>
          <Text style={[styles.sectionHint, { color: colors.inkSecondary }]}>Multi-select</Text>
        </View>
        <View style={styles.grid3Row}>
          {items.map((typeItem) => {
            const isAny = typeItem.id === 'ANY';
            const isSelected = isAny
              ? !propTypes?.length && !legacyPropType
              : Boolean(propTypes?.includes(typeItem.id));
            const iconColor = isSelected ? colors.brandPrimary : colors.inkPrimary;
            return (
              <Pressable
                key={typeItem.id}
                onPress={() =>
                  isAny ? onResetPropTypes() : onToggleArray('propTypes', typeItem.id)
                }
                style={({ pressed }) => [
                  styles.iconTile3,
                  {
                    backgroundColor: isSelected ? colors.brandSoft : subtleTileBg,
                    borderColor: isSelected ? colors.brandPrimary : 'transparent',
                  },
                  pressed && styles.pressedItem,
                ]}
              >
                {renderIcon(typeItem.id, iconColor)}
                <Text
                  style={[
                    styles.iconTileLabel,
                    {
                      color: isSelected ? colors.brandPrimary : colors.inkPrimary,
                      fontWeight: isSelected ? '700' : '600',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {typeItem.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
);
PropertyTypeCard.displayName = 'PropertyTypeCard';

// -----------------------------------------------------------------------------
// 3. Furnishing Card
// -----------------------------------------------------------------------------
interface FurnishingFilterCardProps {
  furnishing?: FurnishingFilter[];
  onToggleArray: ArrayToggler;
}

export const FurnishingFilterCard: React.FC<FurnishingFilterCardProps> = React.memo(
  ({ furnishing, onToggleArray }) => {
    const { colors, shadows, cardBg, cardBorder, subtleTileBg } = useIOSCardColors();

    return (
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
        <Text style={[styles.cardTitle, { color: colors.inkPrimary, marginBottom: 12 }]}>
          Furnishing
        </Text>
        <View style={styles.grid3Row}>
          {FURNISHING_CARDS.map((item) => {
            const isSelected = furnishing?.includes(item.id) ?? false;
            const iconColor = isSelected ? colors.brandPrimary : colors.inkPrimary;
            return (
              <Pressable
                key={item.id}
                onPress={() => onToggleArray('furnishing', item.id)}
                style={({ pressed }) => [
                  styles.iconTile3,
                  {
                    backgroundColor: isSelected ? colors.brandSoft : subtleTileBg,
                    borderColor: isSelected ? colors.brandPrimary : 'transparent',
                  },
                  pressed && styles.pressedItem,
                ]}
              >
                {item.id === 'FURNISHED' ? (
                  <FilterFurnishedIcon color={iconColor} size={21} />
                ) : item.id === 'SEMI_FURNISHED' ? (
                  <FilterSemiFurnishedIcon color={iconColor} size={21} />
                ) : (
                  <FilterUnfurnishedIcon color={iconColor} size={21} />
                )}
                <Text
                  style={[
                    styles.iconTileLabel,
                    {
                      color: isSelected ? colors.brandPrimary : colors.inkPrimary,
                      fontWeight: isSelected ? '700' : '600',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
);
FurnishingFilterCard.displayName = 'FurnishingFilterCard';

// -----------------------------------------------------------------------------
// 4. Rent Preferences Card (Space, Move-in, Pets & Lease Terms)
// -----------------------------------------------------------------------------
interface RentPreferencesCardProps {
  spaceType?: SpaceTypeFilter;
  moveInWindow?: MoveInWindowFilter;
  petPolicy?: PetPolicyFilter;
  zeroBrokerage?: boolean;
  shortTermLease?: boolean;
  dealsOnly?: boolean;
  onSetScalar: ScalarSetter;
}

export const RentPreferencesCard: React.FC<RentPreferencesCardProps> = React.memo(
  ({
    spaceType,
    moveInWindow,
    petPolicy,
    zeroBrokerage,
    shortTermLease,
    dealsOnly,
    onSetScalar,
  }) => {
    const { colors, shadows, cardBg, cardBorder, subtleTileBg, subtlePillBg, insetDivider } =
      useIOSCardColors();

    return (
      <>
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
          <Text style={[styles.cardTitle, { color: colors.inkPrimary, marginBottom: 12 }]}>
            Space
          </Text>
          <View style={styles.grid3Row}>
            {[
              { id: undefined as SpaceTypeFilter | undefined, label: 'Any' },
              { id: 'ENTIRE_HOME' as SpaceTypeFilter, label: 'Entire Home' },
              { id: 'PRIVATE_ROOM' as SpaceTypeFilter, label: 'Private Room' },
            ].map((sp) => {
              const isSelected = sp.id === undefined ? !spaceType : spaceType === sp.id;
              const iconColor = isSelected ? colors.brandPrimary : colors.inkPrimary;
              return (
                <Pressable
                  key={sp.label}
                  onPress={() => onSetScalar('spaceType', sp.id, sp.id !== undefined)}
                  style={({ pressed }) => [
                    styles.iconTile3,
                    {
                      backgroundColor: isSelected ? colors.brandSoft : subtleTileBg,
                      borderColor: isSelected ? colors.brandPrimary : 'transparent',
                    },
                    pressed && styles.pressedItem,
                  ]}
                >
                  {sp.id === 'PRIVATE_ROOM' ? (
                    <FilterPrivateRoomIcon color={iconColor} size={21} />
                  ) : sp.id === 'ENTIRE_HOME' ? (
                    <FilterEntireHomeIcon color={iconColor} size={21} />
                  ) : (
                    <FilterAnyTypeIcon color={iconColor} size={21} />
                  )}
                  <Text
                    style={[
                      styles.iconTileLabel,
                      {
                        color: isSelected ? colors.brandPrimary : colors.inkPrimary,
                        fontWeight: isSelected ? '700' : '600',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {sp.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.insetDividerLine, { backgroundColor: insetDivider }]} />

          <Text style={[styles.subLabel, { color: colors.inkPrimary, marginTop: 0 }]}>
            Move-in Availability
          </Text>
          <View style={styles.pillRow}>
            {MOVE_IN_OPTIONS.map((opt) => (
              <IOSPillChip
                key={opt.label}
                label={opt.label}
                selected={opt.id === undefined ? !moveInWindow : moveInWindow === opt.id}
                onPress={() => onSetScalar('moveInWindow', opt.id, opt.id !== undefined)}
                subtleBg={subtlePillBg}
                brandSoft={colors.brandSoft}
                brandPrimary={colors.brandPrimary}
                inkSecondary={colors.inkSecondary}
              />
            ))}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
          <Text style={[styles.cardTitle, { color: colors.inkPrimary, marginBottom: 12 }]}>
            Pets &amp; Lease Terms
          </Text>
          <View style={styles.grid2Row}>
            {[
              { id: 'ALLOWED' as PetPolicyFilter, label: 'Pet Friendly' },
              { id: 'NO_PETS' as PetPolicyFilter, label: 'No Pets' },
            ].map((petOpt) => {
              const isSelected = petPolicy === petOpt.id;
              const iconColor = isSelected ? colors.brandPrimary : colors.inkPrimary;
              return (
                <Pressable
                  key={petOpt.id}
                  onPress={() => onSetScalar('petPolicy', petOpt.id)}
                  style={({ pressed }) => [
                    styles.iconTile2,
                    {
                      backgroundColor: isSelected ? colors.brandSoft : subtleTileBg,
                      borderColor: isSelected ? colors.brandPrimary : 'transparent',
                    },
                    pressed && styles.pressedItem,
                  ]}
                >
                  {petOpt.id === 'ALLOWED' ? (
                    <FilterPetAllowedIcon color={iconColor} size={21} />
                  ) : (
                    <FilterNoPetsIcon color={iconColor} size={21} />
                  )}
                  <Text
                    style={[
                      styles.iconTileLabel,
                      {
                        color: isSelected ? colors.brandPrimary : colors.inkPrimary,
                        fontWeight: isSelected ? '700' : '600',
                      },
                    ]}
                  >
                    {petOpt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.switchGroup}>
            <IOSSwitchRow
              title="Zero Brokerage / Owner Direct"
              subtitle="Skip agent fees on direct owner leases"
              value={Boolean(zeroBrokerage)}
              onChange={(v) => onSetScalar('zeroBrokerage', v ? true : undefined, false)}
            />
            <IOSSwitchRow
              title="Short-term Lease"
              subtitle="3–6 month flexible stay options"
              value={Boolean(shortTermLease)}
              onChange={(v) => onSetScalar('shortTermLease', v ? true : undefined, false)}
              showDivider
            />
            <IOSSwitchRow
              title="Deals & Special Offers"
              subtitle="Rent-free months or waived move-in fees"
              value={Boolean(dealsOnly)}
              onChange={(v) => onSetScalar('dealsOnly', v ? true : undefined, false)}
              showDivider
            />
          </View>
        </View>
      </>
    );
  }
);
RentPreferencesCard.displayName = 'RentPreferencesCard';

// -----------------------------------------------------------------------------
// 5. Sale Preferences Card (Possession, Maintenance Cap & RERA)
// -----------------------------------------------------------------------------
interface SalePreferencesCardProps {
  possessionStatus?: PossessionFilter;
  maxMaintenance?: number;
  reraOnly?: boolean;
  zeroBrokerage?: boolean;
  onSetScalar: ScalarSetter;
}

export const SalePreferencesCard: React.FC<SalePreferencesCardProps> = React.memo(
  ({ possessionStatus, maxMaintenance, reraOnly, zeroBrokerage, onSetScalar }) => {
    const { colors, shadows, cardBg, cardBorder, subtlePillBg, insetDivider } = useIOSCardColors();

    return (
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
        <Text style={[styles.cardTitle, { color: colors.inkPrimary, marginBottom: 12 }]}>
          Possession &amp; Buyer Assurance
        </Text>

        <Text style={[styles.subLabel, { color: colors.inkSecondary, marginTop: 0 }]}>
          Possession Status
        </Text>
        <View style={styles.pillRow}>
          {POSSESSION_OPTIONS.map((opt) => (
            <IOSPillChip
              key={opt.label}
              label={opt.label}
              selected={opt.id === undefined ? !possessionStatus : possessionStatus === opt.id}
              onPress={() => onSetScalar('possessionStatus', opt.id, opt.id !== undefined)}
              subtleBg={subtlePillBg}
              brandSoft={colors.brandSoft}
              brandPrimary={colors.brandPrimary}
              inkSecondary={colors.inkSecondary}
            />
          ))}
        </View>

        <View style={[styles.insetDividerLine, { backgroundColor: insetDivider }]} />

        <Text style={[styles.subLabel, { color: colors.inkSecondary, marginTop: 0 }]}>
          Max Monthly Maintenance / HOA
        </Text>
        <View style={styles.pillRow}>
          {MAINTENANCE_CAPS.map((cap) => (
            <IOSPillChip
              key={cap.label}
              label={cap.label}
              selected={cap.value === undefined ? !maxMaintenance : maxMaintenance === cap.value}
              onPress={() => onSetScalar('maxMaintenance', cap.value, cap.value !== undefined)}
              subtleBg={subtlePillBg}
              brandSoft={colors.brandSoft}
              brandPrimary={colors.brandPrimary}
              inkSecondary={colors.inkSecondary}
            />
          ))}
        </View>

        <View style={[styles.insetDividerLine, { backgroundColor: insetDivider }]} />

        <View style={styles.switchGroup}>
          <IOSSwitchRow
            title="RERA Registered Only"
            subtitle="Verified RERA registration & title compliance"
            value={Boolean(reraOnly)}
            onChange={(v) => onSetScalar('reraOnly', v ? true : undefined, false)}
          />
          <IOSSwitchRow
            title="Zero Brokerage / Direct"
            subtitle="Owner or developer direct purchase"
            value={Boolean(zeroBrokerage)}
            onChange={(v) => onSetScalar('zeroBrokerage', v ? true : undefined, false)}
            showDivider
          />
        </View>
      </View>
    );
  }
);
SalePreferencesCard.displayName = 'SalePreferencesCard';

// -----------------------------------------------------------------------------
// 6. Amenities Card
// -----------------------------------------------------------------------------
interface AmenitiesFilterCardProps {
  amenities?: AmenityFilterKey[];
  onToggleArray: ArrayToggler;
  defaultShowMore?: boolean;
}

export const AmenitiesFilterCard: React.FC<AmenitiesFilterCardProps> = React.memo(
  ({ amenities, onToggleArray, defaultShowMore = false }) => {
    const { colors, shadows, cardBg, cardBorder, subtleTileBg } = useIOSCardColors();
    const [showMore, setShowMore] = useState(defaultShowMore);

    const visibleItems = showMore ? [...TOP_AMENITIES, ...MORE_AMENITIES] : TOP_AMENITIES;

    return (
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>Top Amenities</Text>
          {amenities && amenities.length > 0 && (
            <Text style={[styles.sectionHint, { color: colors.brandPrimary, fontWeight: '700' }]}>
              {amenities.length} selected
            </Text>
          )}
        </View>

        <View style={styles.grid3Row}>
          {visibleItems.map((am) => {
            const isSelected = amenities?.includes(am.key) ?? false;
            const iconColor = isSelected ? colors.brandPrimary : colors.inkPrimary;
            return (
              <Pressable
                key={am.key}
                onPress={() => onToggleArray('amenities', am.key)}
                style={({ pressed }) => [
                  styles.iconTile3,
                  {
                    backgroundColor: isSelected ? colors.brandSoft : subtleTileBg,
                    borderColor: isSelected ? colors.brandPrimary : 'transparent',
                  },
                  pressed && styles.pressedItem,
                ]}
              >
                <FilterAmenityIcon amenity={am.key} color={iconColor} size={20} />
                <Text
                  style={[
                    styles.iconTileLabel,
                    {
                      color: isSelected ? colors.brandPrimary : colors.inkPrimary,
                      fontWeight: isSelected ? '700' : '600',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {am.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setShowMore((prev) => !prev);
          }}
          style={({ pressed }) => [styles.expandToggleBtn, pressed && styles.pressedItem]}
        >
          <Ionicons
            name={showMore ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={colors.brandPrimary}
          />
          <Text style={[styles.expandToggleText, { color: colors.brandPrimary }]}>
            {showMore ? 'Show fewer amenities' : 'More amenities'}
          </Text>
        </Pressable>
      </View>
    );
  }
);
AmenitiesFilterCard.displayName = 'AmenitiesFilterCard';

// -----------------------------------------------------------------------------
// 7. Property Details Accordion Card
// -----------------------------------------------------------------------------
interface PropertyDetailsAccordionCardProps {
  minAreaSqft?: number;
  maxAreaSqft?: number;
  facing?: string[];
  minParking?: number;
  floorPreference?: FloorPreferenceFilter;
  maxPropertyAgeYears?: number;
  onToggleArray: ArrayToggler;
  onSetScalar: ScalarSetter;
  defaultExpanded?: boolean;
}

export const PropertyDetailsAccordionCard: React.FC<PropertyDetailsAccordionCardProps> = React.memo(
  ({
    minAreaSqft,
    maxAreaSqft,
    facing,
    minParking,
    floorPreference,
    maxPropertyAgeYears,
    onToggleArray,
    onSetScalar,
    defaultExpanded = false,
  }) => {
    const { colors, shadows, cardBg, cardBorder, subtlePillBg, insetDivider } = useIOSCardColors();
    const [expanded, setExpanded] = useState(defaultExpanded);

    const badgeCount = useMemo(() => {
      let n = 0;
      if (minAreaSqft || maxAreaSqft) n++;
      if (facing && facing.length > 0) n++;
      if (minParking) n++;
      if (floorPreference) n++;
      if (maxPropertyAgeYears) n++;
      return n;
    }, [minAreaSqft, maxAreaSqft, facing, minParking, floorPreference, maxPropertyAgeYears]);

    return (
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setExpanded((prev) => !prev);
          }}
          style={({ pressed }) => [styles.accordionHeader, pressed && styles.pressedItem]}
        >
          <View style={styles.accordionTitleWrap}>
            <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>Property Details</Text>
            {badgeCount > 0 && (
              <View style={[styles.miniBadge, { backgroundColor: colors.brandSoft }]}>
                <Text style={[styles.miniBadgeText, { color: colors.brandPrimary }]}>
                  {badgeCount}
                </Text>
              </View>
            )}
          </View>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={19}
            color={colors.inkSecondary}
          />
        </Pressable>

        {expanded && (
          <View style={styles.accordionBody}>
            <View style={[styles.insetDividerLine, { backgroundColor: insetDivider, marginTop: 12 }]} />

            <Text style={[styles.subLabel, { color: colors.inkSecondary, marginTop: 0 }]}>
              Min Home Size (sq.ft.)
            </Text>
            <View style={styles.pillRow}>
              {MIN_AREA_OPTIONS.map((opt) => (
                <IOSPillChip
                  key={`min-${opt.label}`}
                  label={opt.label}
                  selected={opt.value === undefined ? !minAreaSqft : minAreaSqft === opt.value}
                  onPress={() => onSetScalar('minAreaSqft', opt.value, opt.value !== undefined)}
                  subtleBg={subtlePillBg}
                  brandSoft={colors.brandSoft}
                  brandPrimary={colors.brandPrimary}
                  inkSecondary={colors.inkSecondary}
                />
              ))}
            </View>

            <Text style={[styles.subLabel, { color: colors.inkSecondary }]}>
              Max Home Size (sq.ft.)
            </Text>
            <View style={styles.pillRow}>
              {MAX_AREA_OPTIONS.map((opt) => (
                <IOSPillChip
                  key={`max-${opt.label}`}
                  label={opt.label}
                  selected={opt.value === undefined ? !maxAreaSqft : maxAreaSqft === opt.value}
                  onPress={() => onSetScalar('maxAreaSqft', opt.value, opt.value !== undefined)}
                  subtleBg={subtlePillBg}
                  brandSoft={colors.brandSoft}
                  brandPrimary={colors.brandPrimary}
                  inkSecondary={colors.inkSecondary}
                />
              ))}
            </View>

            <Text style={[styles.subLabel, { color: colors.inkSecondary }]}>Facing / Vaastu</Text>
            <View style={styles.pillRow}>
              {FACING_OPTIONS.map((dir) => (
                <IOSPillChip
                  key={dir}
                  label={dir}
                  selected={facing?.includes(dir) ?? false}
                  onPress={() => onToggleArray('facing', dir)}
                  subtleBg={subtlePillBg}
                  brandSoft={colors.brandSoft}
                  brandPrimary={colors.brandPrimary}
                  inkSecondary={colors.inkSecondary}
                />
              ))}
            </View>

            <Text style={[styles.subLabel, { color: colors.inkSecondary }]}>Parking Spots</Text>
            <View style={styles.pillRow}>
              {PARKING_OPTIONS.map((opt) => (
                <IOSPillChip
                  key={`park-${opt.label}`}
                  label={opt.label}
                  selected={opt.value === undefined ? !minParking : minParking === opt.value}
                  onPress={() => onSetScalar('minParking', opt.value, opt.value !== undefined)}
                  subtleBg={subtlePillBg}
                  brandSoft={colors.brandSoft}
                  brandPrimary={colors.brandPrimary}
                  inkSecondary={colors.inkSecondary}
                />
              ))}
            </View>

            <Text style={[styles.subLabel, { color: colors.inkSecondary }]}>Floor Preference</Text>
            <View style={styles.pillRow}>
              {FLOOR_PREF_OPTIONS.map((opt) => (
                <IOSPillChip
                  key={opt.label}
                  label={opt.label}
                  selected={opt.id === undefined ? !floorPreference : floorPreference === opt.id}
                  onPress={() => onSetScalar('floorPreference', opt.id, opt.id !== undefined)}
                  subtleBg={subtlePillBg}
                  brandSoft={colors.brandSoft}
                  brandPrimary={colors.brandPrimary}
                  inkSecondary={colors.inkSecondary}
                />
              ))}
            </View>

            <Text style={[styles.subLabel, { color: colors.inkSecondary }]}>Property Age</Text>
            <View style={styles.pillRow}>
              {PROPERTY_AGE_OPTIONS.map((opt) => (
                <IOSPillChip
                  key={opt.label}
                  label={opt.label}
                  selected={
                    opt.value === undefined
                      ? !maxPropertyAgeYears
                      : maxPropertyAgeYears === opt.value
                  }
                  onPress={() =>
                    onSetScalar('maxPropertyAgeYears', opt.value, opt.value !== undefined)
                  }
                  subtleBg={subtlePillBg}
                  brandSoft={colors.brandSoft}
                  brandPrimary={colors.brandPrimary}
                  inkSecondary={colors.inkSecondary}
                />
              ))}
            </View>
          </View>
        )}
      </View>
    );
  }
);
PropertyDetailsAccordionCard.displayName = 'PropertyDetailsAccordionCard';

// -----------------------------------------------------------------------------
// 8. Media & Listing Details Accordion Card
// -----------------------------------------------------------------------------
interface MediaListingAccordionCardProps {
  hasVideoTour?: boolean;
  has3DTour?: boolean;
  hasFloorPlan?: boolean;
  isVerified?: boolean;
  maxDaysListed?: number;
  onSetScalar: ScalarSetter;
  defaultExpanded?: boolean;
}

export const MediaListingAccordionCard: React.FC<MediaListingAccordionCardProps> = React.memo(
  ({
    hasVideoTour,
    has3DTour,
    hasFloorPlan,
    isVerified,
    maxDaysListed,
    onSetScalar,
    defaultExpanded = false,
  }) => {
    const { colors, shadows, cardBg, cardBorder, subtlePillBg, insetDivider } = useIOSCardColors();
    const [expanded, setExpanded] = useState(defaultExpanded);

    const badgeCount = useMemo(() => {
      let n = 0;
      if (hasVideoTour) n++;
      if (has3DTour) n++;
      if (hasFloorPlan) n++;
      if (isVerified) n++;
      if (maxDaysListed) n++;
      return n;
    }, [hasVideoTour, has3DTour, hasFloorPlan, isVerified, maxDaysListed]);

    return (
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setExpanded((prev) => !prev);
          }}
          style={({ pressed }) => [styles.accordionHeader, pressed && styles.pressedItem]}
        >
          <View style={styles.accordionTitleWrap}>
            <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
              Media &amp; Listing Details
            </Text>
            {badgeCount > 0 && (
              <View style={[styles.miniBadge, { backgroundColor: colors.brandSoft }]}>
                <Text style={[styles.miniBadgeText, { color: colors.brandPrimary }]}>
                  {badgeCount}
                </Text>
              </View>
            )}
          </View>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={19}
            color={colors.inkSecondary}
          />
        </Pressable>

        {expanded && (
          <View style={styles.accordionBody}>
            <View style={[styles.insetDividerLine, { backgroundColor: insetDivider, marginTop: 12 }]} />
            <IOSSwitchRow
              title="Video Walkthrough"
              subtitle="Listings with native owner video tours"
              value={Boolean(hasVideoTour)}
              onChange={(v) => onSetScalar('hasVideoTour', v ? true : undefined, false)}
            />
            <IOSSwitchRow
              title="3D / 360° Tour"
              subtitle="Interactive Matterport or 360° walkthrough"
              value={Boolean(has3DTour)}
              onChange={(v) => onSetScalar('has3DTour', v ? true : undefined, false)}
              showDivider
            />
            <IOSSwitchRow
              title="Floor Plan Available"
              subtitle="Verified room dimensions & layout blueprint"
              value={Boolean(hasFloorPlan)}
              onChange={(v) => onSetScalar('hasFloorPlan', v ? true : undefined, false)}
              showDivider
            />
            <IOSSwitchRow
              title="Verified Listings Only"
              subtitle="Properties inspected and approved by admins"
              value={Boolean(isVerified)}
              onChange={(v) => onSetScalar('isVerified', v ? true : undefined, false)}
              showDivider
            />

            <View style={[styles.insetDividerLine, { backgroundColor: insetDivider }]} />

            <Text style={[styles.subLabel, { color: colors.inkSecondary, marginTop: 0 }]}>
              Listed Within
            </Text>
            <View style={styles.pillRow}>
              {LISTED_WITHIN_OPTIONS.map((opt) => (
                <IOSPillChip
                  key={opt.label}
                  label={opt.label}
                  selected={opt.value === undefined ? !maxDaysListed : maxDaysListed === opt.value}
                  onPress={() => onSetScalar('maxDaysListed', opt.value, opt.value !== undefined)}
                  subtleBg={subtlePillBg}
                  brandSoft={colors.brandSoft}
                  brandPrimary={colors.brandPrimary}
                  inkSecondary={colors.inkSecondary}
                />
              ))}
            </View>
          </View>
        )}
      </View>
    );
  }
);
MediaListingAccordionCard.displayName = 'MediaListingAccordionCard';

// -----------------------------------------------------------------------------
// 9. Keyword Search Card
// -----------------------------------------------------------------------------
interface KeywordSearchCardProps {
  keyword?: string;
  onChangeKeyword: (txt: string | undefined) => void;
}

export const KeywordSearchCard: React.FC<KeywordSearchCardProps> = React.memo(
  ({ keyword, onChangeKeyword }) => {
    const { colors, isDark, shadows, cardBg, cardBorder, subtlePillBg } = useIOSCardColors();

    const handleClear = useCallback(() => {
      triggerSelectionHaptic();
      onChangeKeyword(undefined);
    }, [onChangeKeyword]);

    return (
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, shadows.card]}>
        <Text style={[styles.cardTitle, { color: colors.inkPrimary, marginBottom: 11 }]}>
          Keywords
        </Text>
        <View style={[styles.keywordBox, { backgroundColor: subtlePillBg }]}>
          <Ionicons
            name="search-outline"
            size={17}
            color={colors.inkSecondary}
            style={{ marginRight: 8 }}
          />
          <TextInput
            style={[styles.keywordInput, { color: colors.inkPrimary }]}
            value={keyword || ''}
            onChangeText={(txt) => onChangeKeyword(txt.length > 0 ? txt : undefined)}
            placeholder="Sea view, balcony, corner unit, gated…"
            placeholderTextColor={colors.inkSecondary}
            returnKeyType="done"
          />
          {Boolean(keyword && keyword.length > 0) && (
            <Pressable
              onPress={handleClear}
              hitSlop={12}
              style={({ pressed }) => [pressed && styles.pressedItem]}
            >
              <SearchClearCircleIcon
                size={20}
                backgroundColor={
                  isDark ? 'rgba(151, 168, 174, 0.2)' : 'rgba(62, 72, 75, 0.12)'
                }
                iconColor={isDark ? '#C5D1D5' : colors.inkMuted}
              />
            </Pressable>
          )}
        </View>
      </View>
    );
  }
);
KeywordSearchCard.displayName = 'KeywordSearchCard';

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  sectionHint: {
    fontSize: 12,
    fontWeight: '600',
  },
  subLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 9,
  },
  insetDividerLine: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 15,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillChip: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.3,
    minWidth: 48,
    alignItems: 'center',
  },
  pillText: {
    fontSize: 13.5,
  },
  grid3Row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  iconTile3: {
    width: '31.5%',
    minHeight: 74,
    borderRadius: 15,
    borderWidth: 1.35,
    paddingHorizontal: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  grid2Row: {
    flexDirection: 'row',
    gap: 10,
  },
  iconTile2: {
    flex: 1,
    minHeight: 68,
    borderRadius: 15,
    borderWidth: 1.35,
    paddingHorizontal: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  iconTileLabel: {
    fontSize: 12.5,
    textAlign: 'center',
  },
  switchGroup: {
    marginTop: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  switchTextWrap: {
    flex: 1,
    paddingRight: 14,
  },
  switchLabel: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  switchSub: {
    fontSize: 12,
    marginTop: 2,
  },
  expandToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 13,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  expandToggleText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  accordionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  accordionBody: {
    marginTop: 2,
  },
  keywordBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
  },
  keywordInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
    paddingVertical: 0,
  },
  pressedItem: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
});
