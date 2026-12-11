import React, { useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { getEnrichedPropertyDetails, isPropertyReraVerified } from '../../types/propertyDetails';
import {
  estimateMonthlyPayment,
  formatPerSqftInCurrency,
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';
import { extractCardPhotos } from '../ui/SwipeableCardPhotoCarousel';
import { RADII, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface SavedCompareSheetModalProps {
  visible: boolean;
  items: any[];
  currency: DisplayCurrency;
  onRemoveItem: (propertyId: string) => void;
  onOpenProperty: (item: any) => void;
  onClose: () => void;
}

const FALLBACK_PHOTO =
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=600&q=80';

export const SavedCompareSheetModal: React.FC<SavedCompareSheetModalProps> = ({
  visible,
  items,
  currency,
  onRemoveItem,
  onOpenProperty,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const enrichedItems = useMemo(
    () =>
      items.map((raw) => {
        const details = getEnrichedPropertyDetails(raw);
        const photos = extractCardPhotos(raw, 1);
        const reraVerified = isPropertyReraVerified(raw);
        const estMonthly = estimateMonthlyPayment(details.price, details.list_type, {
          hoaMonthly: details.hoaMonthly,
          bedrooms: details.bedrooms,
          parkingSpaces: details.parkingSpaces,
        });
        return {
          raw,
          details,
          photo: photos[0] || raw.imageUrl || FALLBACK_PHOTO,
          reraVerified,
          estMonthly,
        };
      }),
    [items]
  );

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
            <View style={{ flex: 1 }}>
              <Text style={styles.topTitle}>Compare Residences</Text>
              <Text style={styles.topSub}>
                {enrichedItems.length} selected · Valuations shown in {currency}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.inkPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.vScroll}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.columnsWrap}
            >
              {enrichedItems.map(({ raw, details, photo, reraVerified, estMonthly }) => {
                const priceStr = formatPriceInCurrency(
                  details.price,
                  currency,
                  details.list_type,
                  true
                );
                const psfStr =
                  formatPerSqftInCurrency(
                    details.price,
                    details.area_sqft,
                    currency,
                    details.list_type
                  ) || '—';
                const emiStr = formatPriceInCurrency(
                  estMonthly,
                  currency,
                  details.list_type,
                  true
                );
                const hoaStr = formatPriceInCurrency(
                  details.hoaMonthly,
                  currency,
                  'RENT',
                  true
                );

                return (
                  <View key={`cmp-col-${details.id}`} style={styles.columnCard}>
                    <View style={styles.photoBox}>
                      <Image
                        source={{ uri: photo }}
                        style={styles.photo}
                        fadeDuration={0}
                        resizeMode="cover"
                      />
                      {enrichedItems.length > 2 ? (
                        <TouchableOpacity
                          style={styles.removeChip}
                          onPress={() => {
                            triggerSelectionHaptic();
                            onRemoveItem(String(details.id));
                          }}
                        >
                          <Ionicons name="close" size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                      ) : null}
                      {reraVerified ? (
                        <View style={styles.reraPill}>
                          <Ionicons
                            name="shield-checkmark"
                            size={11}
                            color={colors.success}
                            style={{ marginRight: 3 }}
                          />
                          <Text style={styles.reraText}>RERA</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.cardHead}>
                      <Text style={styles.cardPrice}>{priceStr}</Text>
                      <Text style={styles.cardTitle} numberOfLines={2}>
                        {details.title}
                      </Text>
                      <Text style={styles.cardCity} numberOfLines={1}>
                        {details.city}
                      </Text>
                    </View>

                    <View style={styles.metricsWrap}>
                      <MetricRow label="Rate / sq.ft." value={psfStr} colors={colors} />
                      <MetricRow
                        label={details.list_type === 'RENT' ? 'Est. Total/mo' : 'Est. EMI/mo'}
                        value={emiStr}
                        colors={colors}
                      />
                      <MetricRow
                        label="Built-up Area"
                        value={`${details.area_sqft.toLocaleString('en-IN')} sq.ft`}
                        colors={colors}
                      />
                      <MetricRow
                        label="Carpet Area"
                        value={`${details.carpetAreaSqft.toLocaleString('en-IN')} sq.ft`}
                        colors={colors}
                      />
                      <MetricRow
                        label="Config"
                        value={`${details.bedrooms} Bed · ${details.bathrooms} Bath`}
                        colors={colors}
                      />
                      <MetricRow
                        label="Furnishing"
                        value={details.furnishing.replace('_', ' ')}
                        colors={colors}
                      />
                      <MetricRow
                        label="Possession"
                        value={details.possessionStatus}
                        colors={colors}
                      />
                      <MetricRow label="Facing" value={details.facing} colors={colors} />
                      <MetricRow label="Maintenance" value={hoaStr} colors={colors} />
                    </View>

                    <TouchableOpacity
                      style={styles.openBtn}
                      activeOpacity={0.85}
                      onPress={() => {
                        triggerSelectionHaptic();
                        onClose();
                        onOpenProperty(raw);
                      }}
                    >
                      <Text style={styles.openBtnText}>Open Listing</Text>
                      <Ionicons
                        name="arrow-forward"
                        size={14}
                        color={colors.brandForeground}
                        style={{ marginLeft: 5 }}
                      />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>
          </ScrollView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const MetricRow = ({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: ThemePalette;
}) => (
  <View
    style={{
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.borderHairline,
      gap: 8,
    }}
  >
    <Text style={{ fontSize: 11.5, color: colors.inkMuted, fontWeight: '600' }}>{label}</Text>
    <Text
      style={{
        fontSize: 12,
        color: colors.inkPrimary,
        fontWeight: '700',
        flexShrink: 1,
        textAlign: 'right',
      }}
      numberOfLines={1}
    >
      {value}
    </Text>
  </View>
);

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
    topSub: {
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
    vScroll: {
      paddingVertical: 18,
    },
    columnsWrap: {
      paddingHorizontal: 16,
      gap: 14,
    },
    columnCard: {
      width: 244,
      backgroundColor: colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      paddingBottom: 14,
    },
    photoBox: {
      width: '100%',
      height: 136,
      backgroundColor: colors.surfaceSubtle,
      position: 'relative',
    },
    photo: {
      width: '100%',
      height: '100%',
    },
    removeChip: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: 'rgba(22, 26, 27, 0.72)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    reraPill: {
      position: 'absolute',
      bottom: 8,
      left: 8,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.successSoft,
      borderWidth: 1,
      borderColor: colors.successBorder,
      paddingHorizontal: 7,
      paddingVertical: 2.5,
      borderRadius: RADII.pill,
    },
    reraText: {
      fontSize: 10.5,
      fontWeight: '800',
      color: colors.success,
    },
    cardHead: {
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 8,
    },
    cardPrice: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.brandPrimary,
      marginBottom: 2,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 2,
      minHeight: 36,
    },
    cardCity: {
      fontSize: 11.5,
      color: colors.inkMuted,
      fontWeight: '600',
    },
    metricsWrap: {
      paddingHorizontal: 14,
      marginBottom: 12,
    },
    openBtn: {
      marginHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.brandPrimary,
      paddingVertical: 10,
      borderRadius: 12,
    },
    openBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.brandForeground,
    },
  });
