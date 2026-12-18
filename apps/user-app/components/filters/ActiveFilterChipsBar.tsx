import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';
import type { ActiveFilterChipItem } from '../../utils/propertyFilters';

export const FILTER_CHIPS_ROW_HEIGHT = 44;

export interface ActiveFilterChipsBarProps {
  chips: ActiveFilterChipItem[];
  expandedChipId: string | null;
  isMapOverlay: boolean;
  onRemoveChip: (chip: ActiveFilterChipItem) => void;
  onPressChip: (chip: ActiveFilterChipItem) => void;
}

const ActiveFilterChipsBarComponent: React.FC<ActiveFilterChipsBarProps> = ({
  chips,
  expandedChipId,
  isMapOverlay,
  onRemoveChip,
  onPressChip,
}) => {
  const { colors, isDark, shadows } = useAppTheme();

  if (chips.length === 0) {
    return null;
  }

  return (
    <View style={styles.rowContainer} pointerEvents="box-none">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {chips.map((chip) => {
          const isExpanded = expandedChipId === chip.id;
          return (
            <View
              key={chip.id}
              style={[
                styles.chipShell,
                {
                  backgroundColor: isExpanded ? colors.brandSoft : colors.surface,
                  borderColor: colors.brandPrimary,
                },
                isMapOverlay && shadows.floating,
              ]}
            >
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  onRemoveChip(chip);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${chip.label} filter`}
                style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}
              >
                <View
                  style={[
                    styles.removeCircle,
                    { backgroundColor: isDark ? colors.inkPrimary : '#161A1B' },
                  ]}
                >
                  <Ionicons
                    name="close"
                    size={11}
                    color={isDark ? colors.canvas : '#FFFFFF'}
                  />
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  onPressChip(chip);
                }}
                hitSlop={{ top: 6, bottom: 6, left: 2, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${chip.label} filter`}
                accessibilityState={{ expanded: isExpanded }}
                style={({ pressed }) => [
                  styles.labelBtn,
                  !chip.expandable && styles.labelBtnCompactRight,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[styles.chipLabel, { color: colors.inkPrimary }]}
                  numberOfLines={1}
                >
                  {chip.label}
                </Text>
                {chip.expandable && (
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color={colors.inkPrimary}
                    style={styles.chevronIcon}
                  />
                )}
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

export const ActiveFilterChipsBar = React.memo(ActiveFilterChipsBarComponent);
ActiveFilterChipsBar.displayName = 'ActiveFilterChipsBar';

const styles = StyleSheet.create({
  rowContainer: {
    height: FILTER_CHIPS_ROW_HEIGHT,
    width: '100%',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  chipShell: {
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  removeBtn: {
    height: '100%',
    paddingLeft: 9,
    paddingRight: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelBtn: {
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
  },
  labelBtnCompactRight: {
    paddingRight: 12,
  },
  chipLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  chevronIcon: {
    marginLeft: 4,
  },
  pressed: {
    opacity: 0.72,
  },
});

export default ActiveFilterChipsBar;
