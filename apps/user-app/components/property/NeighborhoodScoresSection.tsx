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
  const getHighlightIcon = (tag: string) => {
    const lower = tag.toLowerCase();
    if (lower.includes('market') || lower.includes('store') || lower.includes('basket') || lower.includes('mall')) {
      return <Ionicons name="cart-outline" size={14} color="#059669" />;
    }
    if (lower.includes('dining') || lower.includes('café') || lower.includes('cafe') || lower.includes('roastery')) {
      return <Ionicons name="restaurant-outline" size={14} color="#e11d48" />;
    }
    if (lower.includes('park') || lower.includes('garden') || lower.includes('trail') || lower.includes('promenade')) {
      return <Ionicons name="leaf-outline" size={14} color="#16a34a" />;
    }
    if (lower.includes('metro') || lower.includes('transit') || lower.includes('airport') || lower.includes('sea link')) {
      return <Ionicons name="subway-outline" size={14} color="#2563eb" />;
    }
    if (lower.includes('hospital') || lower.includes('club') || lower.includes('golf')) {
      return <Ionicons name="fitness-outline" size={14} color="#d97706" />;
    }
    return <Ionicons name="sparkles-outline" size={14} color="#e11d48" />;
  };

  const getSchoolRatingColor = (rating: number) => {
    if (rating >= 9) return { bg: '#ecfdf5', text: '#059669', ring: '#10b981' };
    if (rating >= 7) return { bg: '#eff6ff', text: '#2563eb', ring: '#3b82f6' };
    return { bg: '#fffbeb', text: '#d97706', ring: '#f59e0b' };
  };

  return (
    <View style={styles.container}>
      {/* Compact Context Overline (Section title owned by parent screen) */}
      <View style={styles.contextRow}>
        <View style={styles.badgeLabelRow}>
          <Ionicons name="navigate-circle-outline" size={15} color="#0284c7" />
          <Text style={styles.badgeLabelText}>LIVABILITY & COMMUTE</Text>
        </View>
        <Text style={styles.subAddressText} numberOfLines={1}>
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
        {/* Walk Score */}
        <View style={[styles.widgetCard, { borderColor: '#a7f3d0', backgroundColor: '#fafdfb' }]}>
          <View style={styles.widgetTopRow}>
            <View style={[styles.widgetIconCircle, { backgroundColor: '#ecfdf5' }]}>
              <Ionicons name="walk" size={19} color="#059669" />
            </View>
            <View style={[styles.widgetRatingBadge, { backgroundColor: '#ecfdf5' }]}>
              <Text style={[styles.widgetRatingBadgeText, { color: '#059669' }]}>
                Walker&apos;s Paradise
              </Text>
            </View>
          </View>

          <View style={styles.scoreRow}>
            <Text style={[styles.widgetScoreNumber, { color: '#059669' }]}>
              {neighborhood.walkScore}
            </Text>
            <Text style={styles.widgetScoreMax}>/100</Text>
          </View>

          <Text style={styles.widgetTitle}>Walk Score</Text>

          <View style={styles.meterTrack}>
            <View
              style={[
                styles.meterFill,
                { width: `${neighborhood.walkScore}%`, backgroundColor: '#10b981' },
              ]}
            />
          </View>

          <Text style={styles.widgetDescription} numberOfLines={2}>
            {neighborhood.walkDescription}
          </Text>
        </View>

        {/* Transit Score */}
        <View style={[styles.widgetCard, { borderColor: '#bfdbfe', backgroundColor: '#fafcff' }]}>
          <View style={styles.widgetTopRow}>
            <View style={[styles.widgetIconCircle, { backgroundColor: '#eff6ff' }]}>
              <Ionicons name="subway" size={18} color="#2563eb" />
            </View>
            <View style={[styles.widgetRatingBadge, { backgroundColor: '#eff6ff' }]}>
              <Text style={[styles.widgetRatingBadgeText, { color: '#2563eb' }]}>
                Prime Transit
              </Text>
            </View>
          </View>

          <View style={styles.scoreRow}>
            <Text style={[styles.widgetScoreNumber, { color: '#2563eb' }]}>
              {neighborhood.transitScore}
            </Text>
            <Text style={styles.widgetScoreMax}>/100</Text>
          </View>

          <Text style={styles.widgetTitle}>Transit Score</Text>

          <View style={styles.meterTrack}>
            <View
              style={[
                styles.meterFill,
                { width: `${neighborhood.transitScore}%`, backgroundColor: '#3b82f6' },
              ]}
            />
          </View>

          <Text style={styles.widgetDescription} numberOfLines={2}>
            {neighborhood.transitDescription}
          </Text>
        </View>

        {/* Bike Score */}
        <View style={[styles.widgetCard, { borderColor: '#fde68a', backgroundColor: '#fffdfa' }]}>
          <View style={styles.widgetTopRow}>
            <View style={[styles.widgetIconCircle, { backgroundColor: '#fffbeb' }]}>
              <Ionicons name="bicycle" size={19} color="#d97706" />
            </View>
            <View style={[styles.widgetRatingBadge, { backgroundColor: '#fffbeb' }]}>
              <Text style={[styles.widgetRatingBadgeText, { color: '#d97706' }]}>
                Very Bikeable
              </Text>
            </View>
          </View>

          <View style={styles.scoreRow}>
            <Text style={[styles.widgetScoreNumber, { color: '#d97706' }]}>
              {neighborhood.bikeScore}
            </Text>
            <Text style={styles.widgetScoreMax}>/100</Text>
          </View>

          <Text style={styles.widgetTitle}>Bike Score</Text>

          <View style={styles.meterTrack}>
            <View
              style={[
                styles.meterFill,
                { width: `${neighborhood.bikeScore}%`, backgroundColor: '#f59e0b' },
              ]}
            />
          </View>

          <Text style={styles.widgetDescription} numberOfLines={2}>
            {neighborhood.bikeDescription}
          </Text>
        </View>
      </ScrollView>

      {/* 2. Nearby Rated Schools List */}
      <View style={styles.schoolsSection}>
        <View style={styles.subSectionHeader}>
          <View style={styles.schoolHeaderTitleGroup}>
            <MaterialCommunityIcons name="school-outline" size={19} color="#0f172a" />
            <Text style={styles.subSectionTitle}>Nearby Rated Schools</Text>
          </View>
          <View style={styles.verifiedSchoolBadge}>
            <Ionicons name="shield-checkmark" size={12} color="#059669" />
            <Text style={styles.verifiedSchoolBadgeText}>Verified Proximity</Text>
          </View>
        </View>

        <View style={styles.schoolsList}>
          {schools.map((school) => {
            const ratingColor = getSchoolRatingColor(school.rating);
            return (
              <View key={school.id} style={styles.schoolCard}>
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
                  <Text style={styles.schoolName} numberOfLines={1}>
                    {school.name}
                  </Text>
                  <View style={styles.schoolMetaRow}>
                    <View style={styles.schoolMetaPill}>
                      <Ionicons
                        name={school.type === 'Public' ? 'business-outline' : 'ribbon-outline'}
                        size={12}
                        color="#64748b"
                      />
                      <Text style={styles.schoolMetaText}>{school.type}</Text>
                    </View>

                    <Text style={styles.metaBullet}>•</Text>

                    <View style={styles.schoolMetaPill}>
                      <Ionicons name="location-outline" size={12} color="#64748b" />
                      <Text style={styles.schoolMetaText}>{school.distance}</Text>
                    </View>

                    <Text style={styles.metaBullet}>•</Text>

                    <View style={styles.schoolMetaPill}>
                      <Ionicons name="book-outline" size={12} color="#64748b" />
                      <Text style={styles.schoolMetaText}>{school.grades}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.schoolRightBadge}>
                  <Ionicons name="checkmark-circle" size={16} color="#059669" />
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
            <Ionicons name="compass-outline" size={18} color="#0f172a" />
            <Text style={styles.subSectionTitle}>Landmarks & Lifestyle</Text>
          </View>
          <Text style={styles.highlightsCountText}>
            {neighborhood.highlights.length} nearby
          </Text>
        </View>

        <View style={styles.highlightsTagsContainer}>
          {neighborhood.highlights.map((tag, idx) => (
            <View key={`highlight-${idx}`} style={styles.highlightChip}>
              {getHighlightIcon(tag)}
              <Text style={styles.highlightChipText}>{tag}</Text>
            </View>
          ))}
        </View>

        {onExploreMap && (
          <TouchableOpacity
            style={styles.exploreMapButton}
            onPress={() => {
              triggerSelectionHaptic();
              onExploreMap();
            }}
            activeOpacity={0.82}
          >
            <Ionicons name="map-outline" size={17} color="#0f172a" style={{ marginRight: 8 }} />
            <Text style={styles.exploreMapButtonText}>Explore Area on Interactive Map</Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color="#64748b"
              style={{ marginLeft: 'auto' }}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
  },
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
    color: '#0284c7',
    letterSpacing: 0.7,
  },
  subAddressText: {
    fontSize: 13,
    color: '#64748b',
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
    borderWidth: 1.5,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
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
    color: '#94a3b8',
    marginLeft: 2,
  },
  widgetTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  meterTrack: {
    width: '100%',
    height: 6,
    backgroundColor: '#e2e8f0',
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
    color: '#64748b',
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
    color: '#0f172a',
  },
  verifiedSchoolBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    gap: 4,
  },
  verifiedSchoolBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  schoolsList: {
    gap: 10,
  },
  schoolCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
    color: '#0f172a',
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
    color: '#64748b',
    fontWeight: '500',
  },
  metaBullet: {
    fontSize: 10,
    color: '#cbd5e1',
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
    color: '#64748b',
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
    backgroundColor: '#f8fafc',
    paddingHorizontal: 11,
    paddingVertical: 7.5,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  highlightChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  exploreMapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  exploreMapButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
});

export default NeighborhoodScoresSection;
