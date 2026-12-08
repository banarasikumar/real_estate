import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertyRarityCalloutCardProps {
  rarityHighlight: {
    badge: string;
    headline: string;
    description: string;
    percentileLabel: string;
  };
  whatsSpecialTags: string[];
  description: string;
  expanded: boolean;
  onToggleExpanded: () => void;
}

export const PropertyRarityCalloutCard = React.memo<PropertyRarityCalloutCardProps>(
  ({ rarityHighlight, whatsSpecialTags, description, expanded, onToggleExpanded }) => {
    const { colors } = useAppTheme();

    return (
      <View style={styles.container}>
        <Text style={[styles.sectionHeading, { color: colors.inkPrimary }]}>
          What&apos;s special
        </Text>

        {/* Data-Driven Rarity Highlight Card (Champagne Bronze micro-accent) */}
        <View
          style={[
            styles.rarityCard,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderHairline,
            },
          ]}
        >
          <View style={styles.rarityTopRow}>
            <View
              style={[
                styles.rarityBadge,
                {
                  backgroundColor: colors.luxurySoft,
                  borderColor: colors.luxuryBorder,
                },
              ]}
            >
              <Ionicons name="sparkles" size={11} color={colors.luxuryAccent} />
              <Text style={[styles.rarityBadgeText, { color: colors.luxuryAccent }]}>
                {rarityHighlight.badge}
              </Text>
            </View>
            <Text style={[styles.percentileText, { color: colors.inkSecondary }]}>
              {rarityHighlight.percentileLabel}
            </Text>
          </View>

          <Text style={[styles.rarityHeadline, { color: colors.inkPrimary }]}>
            {rarityHighlight.headline}
          </Text>
          <Text style={[styles.rarityBody, { color: colors.inkSecondary }]}>
            {rarityHighlight.description}
          </Text>
        </View>

        {/* Monochrome Architectural USP Pills */}
        {whatsSpecialTags.length > 0 && (
          <View style={styles.tagsRow}>
            {whatsSpecialTags.map((tag, idx) => (
              <View
                key={`usp-${idx}`}
                style={[
                  styles.uspTag,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderHairline,
                  },
                ]}
              >
                <Text style={[styles.uspTagText, { color: colors.inkPrimary }]}>{tag}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Editorial Description */}
        <Text
          style={[styles.description, { color: colors.inkSecondary }]}
          numberOfLines={expanded ? undefined : 4}
        >
          {description}
        </Text>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => {
            triggerSelectionHaptic();
            onToggleExpanded();
          }}
          style={styles.readMoreBtn}
        >
          <Text style={[styles.readMoreText, { color: colors.brandPrimary }]}>
            {expanded ? 'Show less' : 'Read full narrative'}
          </Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={14}
            color={colors.brandPrimary}
          />
        </TouchableOpacity>
      </View>
    );
  }
);

PropertyRarityCalloutCard.displayName = 'PropertyRarityCalloutCard';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  sectionHeading: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
    marginBottom: 14,
  },
  rarityCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    marginBottom: 14,
  },
  rarityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  rarityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  rarityBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  percentileText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  rarityHeadline: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  rarityBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 14,
  },
  uspTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  uspTagText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  description: {
    fontSize: 14.5,
    lineHeight: 22.5,
  },
  readMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingTop: 8,
  },
  readMoreText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
