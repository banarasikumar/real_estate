import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { NeighborhoodData, SchoolData } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { useAppTheme } from '../../theme/ThemeProvider';

export interface NeighborhoodScoresSectionProps {
  neighborhood?: NeighborhoodData;
  schools?: SchoolData[];
  address?: string;
  city?: string;
  onExploreMap?: () => void;
}

const DEFAULT_NEIGHBORHOOD: NeighborhoodData = {
  walkScore: 92,
  walkDescription: "Walker's Paradise — Promenades, cafés, and daily conveniences within 500 m",
  transitScore: 90,
  transitDescription: 'Prime Connectivity — Metro & express arterial road access',
  bikeScore: 76,
  bikeDescription: 'Coastal Cycling — Dedicated morning promenade & leafy lanes',
  highlights: [
    'Metro Station & Rapid Transit (0.7 km)',
    'Fine Dining & Artisanal Cafés (0.4 km)',
    'Botanical Park & Promenade (0.5 km)',
    'Gourmet Organic Markets (0.6 km)',
  ],
};

const DEFAULT_SCHOOLS: SchoolData[] = [
  {
    id: 'sch-1',
    name: 'Dhirubhai Ambani International School',
    rating: 10,
    type: 'Private',
    distance: '2.4 km',
    grades: 'LKG - XII (IB)',
  },
  {
    id: 'sch-2',
    name: 'The Cathedral & John Connon School',
    rating: 9,
    type: 'Private',
    distance: '3.1 km',
    grades: 'ICSE / ISC',
  },
];

const SCORE_CARD_WIDTH = 244;
const SCORE_CARD_GAP = 12;

export const NeighborhoodScoresSection: React.FC<NeighborhoodScoresSectionProps> = ({
  neighborhood = DEFAULT_NEIGHBORHOOD,
  schools = DEFAULT_SCHOOLS,
  address,
  city = 'Mumbai',
  onExploreMap,
}) => {
  const { colors, tonalRamp, shadows } = useAppTheme();

  const getHighlightIcon = (tag: string) => {
    const lower = tag.toLowerCase();
    if (lower.includes('market') || lower.includes('store') || lower.includes('basket') || lower.includes('mall')) {
      return <Ionicons name="cart-outline" size={14} color={colors.inkPrimary} />;
    }
    if (lower.includes('dining') || lower.includes('café') || lower.includes('cafe') || lower.includes('roastery')) {
      return <Ionicons name="restaurant-outline" size={14} color={colors.inkPrimary} />;
    }
    if (lower.includes('park') || lower.includes('garden') || lower.includes('trail') || lower.includes('promenade')) {
      return <Ionicons name="leaf-outline" size={14} color={colors.inkPrimary} />;
    }
    if (lower.includes('metro') || lower.includes('transit') || lower.includes('airport') || lower.includes('sea link')) {
      return <Ionicons name="subway-outline" size={14} color={colors.inkPrimary} />;
    }
    if (lower.includes('hospital') || lower.includes('club') || lower.includes('golf')) {
      return <Ionicons name="fitness-outline" size={14} color={colors.inkPrimary} />;
    }
    return <Ionicons name="sparkles-outline" size={14} color={colors.inkPrimary} />;
  };

  const getSchoolRatingStyle = (rating: number) => {
    if (rating >= 9) {
      return {
        bg: colors.brandSoft,
        text: colors.brandPrimary,
        ring: colors.brandBorder,
      };
    }
    if (rating >= 7) {
      return {
        bg: colors.surface,
        text: colors.inkPrimary,
        ring: colors.borderHairline,
      };
    }
    return {
      bg: colors.luxurySoft,
      text: colors.luxuryAccent,
      ring: colors.luxuryBorder,
    };
  };

  const scoreCards = [
    {
      key: 'walk',
      icon: 'walk' as const,
      badge: "Walker's Paradise",
      score: neighborhood.walkScore,
      title: 'Walk Score',
      desc: neighborhood.walkDescription,
      barColor: tonalRamp.high,
    },
    {
      key: 'transit',
      icon: 'subway' as const,
      badge: 'Prime Transit',
      score: neighborhood.transitScore,
      title: 'Transit Score',
      desc: neighborhood.transitDescription,
      barColor: tonalRamp.mid,
    },
    {
      key: 'bike',
      icon: 'bicycle' as const,
      badge: 'Very Bikeable',
      score: neighborhood.bikeScore,
      title: 'Bike Score',
      desc: neighborhood.bikeDescription,
      barColor: tonalRamp.low,
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      {/* Compact Context Overline */}
      <View style={styles.contextRow}>
        <View style={styles.badgeLabelRow}>
          <Ionicons name="navigate-circle-outline" size={15} color={colors.brandPrimary} />
          <Text style={[styles.badgeLabelText, { color: colors.brandPrimary }]}>
            LIVABILITY & COMMUTE
          </Text>
        </View>
        <Text style={[styles.subAddressText, { color: colors.inkSecondary }]} numberOfLines={1}>
          {address || `Prime ${city} Enclave • High Livability Index`}
        </Text>
      </View>

      {/* 1. Edge-to-Edge Snapping Walk / Transit / Bike Score Cards */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.widgetsBleedScroll}
        contentContainerStyle={styles.widgetsScrollContainer}
        snapToInterval={SCORE_CARD_WIDTH + SCORE_CARD_GAP}
        decelerationRate="fast"
      >
        {scoreCards.map((item) => (
          <View
            key={item.key}
            style={[
              styles.widgetCard,
              {
                borderColor: colors.borderHairline,
                backgroundColor: colors.surfaceSubtle,
              },
              shadows.card,
            ]}
          >
            <View style={styles.widgetTopRow}>
              <View style={[styles.widgetIconCircle, { backgroundColor: colors.surface }]}>
                <Ionicons name={item.icon} size={18} color={colors.inkPrimary} />
              </View>
              <View
                style={[
                  styles.widgetRatingBadge,
                  {
                    backgroundColor: colors.brandSoft,
                    borderColor: colors.brandBorder,
                  },
                ]}
              >
                <Text style={[styles.widgetRatingBadgeText, { color: colors.brandPrimary }]}>
                  {item.badge}
                </Text>
              </View>
            </View>

            <View style={styles.scoreRow}>
              <Text style={[styles.widgetScoreNumber, { color: colors.brandPrimary }]}>
                {item.score}
              </Text>
              <Text style={[styles.widgetScoreMax, { color: colors.inkMuted }]}>/100</Text>
            </View>

            <Text style={[styles.widgetTitle, { color: colors.inkPrimary }]}>{item.title}</Text>

            <View style={[styles.meterTrack, { backgroundColor: tonalRamp.track }]}>
              <View
                style={[
                  styles.meterFill,
                  { width: `${item.score}%`, backgroundColor: item.barColor },
                ]}
              />
            </View>

            <Text
              style={[styles.widgetDescription, { color: colors.inkSecondary }]}
              numberOfLines={2}
            >
              {item.desc}
            </Text>
          </View>
        ))}
      </ScrollView>

      {/* 2. Nearby Rated Schools List */}
      <View style={styles.schoolsSection}>
        <View style={styles.subSectionHeader}>
          <View style={styles.schoolHeaderTitleGroup}>
            <MaterialCommunityIcons name="school-outline" size={19} color={colors.inkPrimary} />
            <Text style={[styles.subSectionTitle, { color: colors.inkPrimary }]}>
              Nearby Rated Schools
            </Text>
          </View>
          <View style={[styles.verifiedSchoolBadge, { backgroundColor: colors.brandSoft }]}>
            <Ionicons name="shield-checkmark" size={12} color={colors.brandPrimary} />
            <Text style={[styles.verifiedSchoolBadgeText, { color: colors.brandPrimary }]}>
              Verified Proximity
            </Text>
          </View>
        </View>

        <View style={styles.schoolsList}>
          {schools.map((school) => {
            const ratingColor = getSchoolRatingStyle(school.rating);
            return (
              <View
                key={school.id}
                style={[
                  styles.schoolCard,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderHairline,
                  },
                ]}
              >
                <View
                  style={[
                    styles.schoolRatingBadge,
                    { backgroundColor: ratingColor.bg, borderColor: ratingColor.ring },
                  ]}
                >
                  <Text style={[styles.schoolRatingNumber, { color: ratingColor.text }]}>
                    {school.rating}
                  </Text>
                  <Text style={[styles.schoolRatingScale, { color: ratingColor.text }]}>
                    /10
                  </Text>
                </View>

                <View style={styles.schoolInfo}>
                  <Text style={[styles.schoolName, { color: colors.inkPrimary }]} numberOfLines={1}>
                    {school.name}
                  </Text>
                  <View style={styles.schoolMetaRow}>
                    <View style={styles.schoolMetaPill}>
                      <Ionicons
                        name={school.type === 'Public' ? 'business-outline' : 'ribbon-outline'}
                        size={12}
                        color={colors.inkSecondary}
                      />
                      <Text style={[styles.schoolMetaText, { color: colors.inkSecondary }]}>
                        {school.type}
                      </Text>
                    </View>

                    <Text style={[styles.metaBullet, { color: colors.inkMuted }]}>•</Text>

                    <View style={styles.schoolMetaPill}>
                      <Ionicons name="location-outline" size={12} color={colors.inkSecondary} />
                      <Text style={[styles.schoolMetaText, { color: colors.inkSecondary }]}>
                        {school.distance}
                      </Text>
                    </View>

                    <Text style={[styles.metaBullet, { color: colors.inkMuted }]}>•</Text>

                    <View style={styles.schoolMetaPill}>
                      <Ionicons name="book-outline" size={12} color={colors.inkSecondary} />
                      <Text style={[styles.schoolMetaText, { color: colors.inkSecondary }]}>
                        {school.grades}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.schoolRightBadge}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.brandPrimary} />
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* 3. Local Highlights Tags */}
      <View style={styles.highlightsSection}>
        <View style={styles.subSectionHeader}>
          <View style={styles.schoolHeaderTitleGroup}>
            <Ionicons name="compass-outline" size={18} color={colors.inkPrimary} />
            <Text style={[styles.subSectionTitle, { color: colors.inkPrimary }]}>
              Landmarks & Lifestyle
            </Text>
          </View>
          <Text style={[styles.highlightsCountText, { color: colors.inkSecondary }]}>
            {neighborhood.highlights.length} nearby
          </Text>
        </View>

        <View style={styles.highlightsTagsContainer}>
          {neighborhood.highlights.map((tag, idx) => (
            <View
              key={`highlight-${idx}`}
              style={[
                styles.highlightChip,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              {getHighlightIcon(tag)}
              <Text style={[styles.highlightChipText, { color: colors.inkPrimary }]}>{tag}</Text>
            </View>
          ))}
        </View>

        {onExploreMap && (
          <TouchableOpacity
            style={[
              styles.exploreMapButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderHairline,
              },
            ]}
            onPress={() => {
              triggerSelectionHaptic();
              onExploreMap();
            }}
            activeOpacity={0.82}
          >
            <Ionicons
              name="map-outline"
              size={17}
              color={colors.inkPrimary}
              style={{ marginRight: 8 }}
            />
            <Text style={[styles.exploreMapButtonText, { color: colors.inkPrimary }]}>
              Explore Area on Interactive Map
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.inkSecondary}
              style={{ marginLeft: 'auto' }}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {},
  contextRow: {
    marginBottom: 14,
  },
  badgeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  badgeLabelText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  subAddressText: {
    fontSize: 13,
    fontWeight: '500',
  },
  widgetsBleedScroll: {
    marginHorizontal: -20,
  },
  widgetsScrollContainer: {
    paddingHorizontal: 20,
    paddingBottom: 6,
    gap: SCORE_CARD_GAP,
  },
  widgetCard: {
    width: SCORE_CARD_WIDTH,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
  },
  widgetTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  widgetIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetRatingBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  widgetRatingBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 2,
  },
  widgetScoreNumber: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  widgetScoreMax: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 2,
  },
  widgetTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  meterTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 9,
  },
  meterFill: {
    height: '100%',
    borderRadius: 3,
  },
  widgetDescription: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  schoolsSection: {
    marginTop: 20,
  },
  subSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  schoolHeaderTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  subSectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  verifiedSchoolBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    gap: 4,
  },
  verifiedSchoolBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  schoolsList: {
    gap: 10,
  },
  schoolCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
  },
  schoolRatingBadge: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    marginRight: 12,
  },
  schoolRatingNumber: {
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 18,
  },
  schoolRatingScale: {
    fontSize: 9,
    fontWeight: '700',
    marginTop: -1,
  },
  schoolInfo: {
    flex: 1,
  },
  schoolName: {
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  schoolMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  schoolMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  schoolMetaText: {
    fontSize: 11,
    fontWeight: '500',
  },
  metaBullet: {
    fontSize: 10,
  },
  schoolRightBadge: {
    paddingLeft: 8,
  },
  highlightsSection: {
    marginTop: 20,
  },
  highlightsCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  highlightsTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7.5,
    borderRadius: 18,
    borderWidth: 1,
    gap: 6,
  },
  highlightChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  exploreMapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 14,
    borderWidth: 1,
  },
  exploreMapButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
});

export default NeighborhoodScoresSection;
