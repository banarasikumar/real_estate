import React, { useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import type { PreferredCityFilter } from '../../utils/localPersistence';
import { RADII, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export type ForYouMarketSelection = 'auto' | PreferredCityFilter;

export interface MarketPickerModalProps {
  visible: boolean;
  selection: ForYouMarketSelection;
  inferredCityLabel: string;
  onSelect: (next: ForYouMarketSelection) => void;
  onClose: () => void;
}

const MANUAL_MARKETS: readonly {
  id: PreferredCityFilter;
  label: string;
  subtitle: string;
}[] = [
  { id: 'mumbai', label: 'Mumbai', subtitle: 'Worli, Bandra West, Altamount & Malabar Hill' },
  { id: 'bangalore', label: 'Bangalore', subtitle: 'Indiranagar, Koramangala & Devanahalli' },
  { id: 'delhi', label: 'New Delhi', subtitle: 'Lutyens, Vasant Vihar & Golf Course Road' },
  { id: 'goa', label: 'Goa', subtitle: 'Assagao, Anjuna & heritage coastal estates' },
  { id: 'ranchi', label: 'Ranchi', subtitle: 'Kanke Lake, Morabadi & premier enclaves' },
  { id: 'all', label: 'All India', subtitle: 'Curated highlights across all 5 luxury cities' },
];

export const MarketPickerModal: React.FC<MarketPickerModalProps> = ({
  visible,
  selection,
  inferredCityLabel,
  onSelect,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.topBar}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.topTitle}>For You Market</Text>
              <Text style={styles.topSubtitle}>
                Choose automatic activity-based matching or pin a city
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close market picker"
            >
              <Ionicons name="close" size={20} color={colors.inkPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <TouchableOpacity
              style={[styles.optionCard, selection === 'auto' && styles.optionCardActive]}
              activeOpacity={0.82}
              onPress={() => {
                triggerSelectionHaptic();
                onSelect('auto');
                onClose();
              }}
            >
              <View style={styles.autoBadge}>
                <Ionicons name="sparkles" size={16} color={colors.brandPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>Auto · {inferredCityLabel}</Text>
                <Text style={styles.optionDesc}>
                  Adapts automatically from homes you view, save, and search
                </Text>
              </View>
              <Ionicons
                name={selection === 'auto' ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={selection === 'auto' ? colors.brandPrimary : colors.inkSubtle}
              />
            </TouchableOpacity>

            <Text style={styles.groupTitle}>Pin a Specific Market</Text>

            {MANUAL_MARKETS.map((item) => {
              const active = selection === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.optionCard, active && styles.optionCardActive]}
                  activeOpacity={0.82}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onSelect(item.id);
                    onClose();
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitle}>{item.label}</Text>
                    <Text style={styles.optionDesc}>{item.subtitle}</Text>
                  </View>
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={active ? colors.brandPrimary : colors.inkSubtle}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
      backgroundColor: colors.surface,
    },
    topTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    topSubtitle: {
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 2,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      padding: 16,
      paddingBottom: 40,
      gap: 10,
    },
    groupTitle: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.inkMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginTop: 8,
      marginBottom: 2,
      marginLeft: 2,
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: RADII.button,
      padding: 14,
    },
    optionCardActive: {
      backgroundColor: colors.brandSoft,
      borderColor: colors.brandPrimary,
    },
    autoBadge: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionTitle: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    optionDesc: {
      fontSize: 12,
      color: colors.inkSecondary,
      marginTop: 2,
    },
  });
