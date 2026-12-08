import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
} from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  ALL_DEMO_PROPERTIES,
  adaptPropertyForListType,
} from '../../data/mockProperties';
import {
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertySimilarHomesRailProps {
  currentId: string;
  city: string;
  listType: 'SALE' | 'RENT';
  currency: DisplayCurrency;
  onPressProperty: (property: any) => void;
}

const SIMILAR_CARD_WIDTH = 228;
const SIMILAR_CARD_GAP = 12;

export const PropertySimilarHomesRail = React.memo<PropertySimilarHomesRailProps>(
  ({ currentId, city, listType, currency, onPressProperty }) => {
    const { colors } = useAppTheme();

    const similarList = useMemo(() => {
      const normalizedCity = city.toLowerCase();
      const sameCity = ALL_DEMO_PROPERTIES.filter(
        (p) =>
          p.id !== currentId &&
          p.city.toLowerCase().includes(normalizedCity)
      );
      const pool = sameCity.length >= 3
        ? sameCity
        : ALL_DEMO_PROPERTIES.filter((p) => p.id !== currentId);

      return pool.slice(0, 6).map((p) => adaptPropertyForListType(p, listType));
    }, [currentId, city, listType]);

    if (similarList.length === 0) return null;

    return (
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Text style={[styles.heading, { color: colors.inkPrimary }]}>
            Similar residences in {city}
          </Text>
          <Text style={[styles.subheading, { color: colors.inkSecondary }]}>
            Curated {listType === 'RENT' ? 'luxury leases' : 'comparable homes'} nearby
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.railContent}
          snapToInterval={SIMILAR_CARD_WIDTH + SIMILAR_CARD_GAP}
          decelerationRate="fast"
        >
          {similarList.map((item) => {
            const photoUrl =
              item.property_media?.[0]?.url ||
              'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80';
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.88}
                onPress={() => {
                  triggerSelectionHaptic();
                  onPressProperty(item);
                }}
                style={[
                  styles.card,
                  {
                    width: SIMILAR_CARD_WIDTH,
                    backgroundColor: colors.surface,
                    borderColor: colors.borderHairline,
                  },
                ]}
              >
                <Image
                  source={{ uri: photoUrl }}
                  style={[styles.photo, { backgroundColor: colors.surfaceSubtle }]}
                  resizeMode="cover"
                />
                <View style={styles.cardBody}>
                  <Text style={[styles.price, { color: colors.inkPrimary }]} numberOfLines={1}>
                    {formatPriceInCurrency(item.price, currency, item.list_type, true)}
                  </Text>
                  <Text style={[styles.specs, { color: colors.inkSecondary }]} numberOfLines={1}>
                    {item.bedrooms} bd · {item.bathrooms} ba ·{' '}
                    {Number(item.area_sqft).toLocaleString('en-IN')} sq.ft.
                  </Text>
                  <Text style={[styles.title, { color: colors.inkPrimary }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.address, { color: colors.inkMuted }]} numberOfLines={1}>
                    {item.address}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  }
);

PropertySimilarHomesRail.displayName = 'PropertySimilarHomesRail';

const styles = StyleSheet.create({
  container: {
    paddingVertical: 22,
  },
  headerRow: {
    paddingHorizontal: 20,
    marginBottom: 14,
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
  railContent: {
    paddingHorizontal: 20,
    gap: SIMILAR_CARD_GAP,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: 146,
  },
  cardBody: {
    padding: 12,
  },
  price: {
    fontSize: 16,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  specs: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontSize: 13.5,
    fontWeight: '700',
    marginTop: 5,
  },
  address: {
    fontSize: 11.5,
    marginTop: 2,
  },
});
