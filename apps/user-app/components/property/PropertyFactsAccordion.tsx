import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type {
  FactSectionGroup,
  LivingEssentialItem,
} from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertyFactsAccordionProps {
  sections: FactSectionGroup[];
  livingEssentials: LivingEssentialItem[];
}

export const PropertyFactsAccordion = React.memo<PropertyFactsAccordionProps>(
  ({ sections, livingEssentials }) => {
    const { colors } = useAppTheme();
    const [openIds, setOpenIds] = useState<Record<string, boolean>>({
      area: true,
      legal: true,
    });

    const toggleSection = (id: string) => {
      triggerSelectionHaptic();
      setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    return (
      <View style={styles.container}>
        {/* Living Essentials Strip (Zillow Pet/Home Essentials style, monochrome + emerald status) */}
        {livingEssentials.length > 0 && (
          <View style={styles.essentialsBlock}>
            <Text style={[styles.subHeading, { color: colors.inkPrimary }]}>
              Living essentials
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.essentialsRow}
            >
              {livingEssentials.map((item, idx) => (
                <View
                  key={`ess-${idx}`}
                  style={[
                    styles.essentialCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.borderHairline,
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon as any}
                    size={16}
                    color={colors.inkPrimary}
                  />
                  <Text style={[styles.essentialLabel, { color: colors.inkPrimary }]}>
                    {item.label}
                  </Text>
                  <View
                    style={[
                      styles.essentialBadge,
                      {
                        backgroundColor: item.allowed ? colors.brandSoft : colors.surfaceSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.essentialStatus,
                        { color: item.allowed ? colors.brandPrimary : colors.inkSecondary },
                      ]}
                    >
                      {item.status}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Categorized Facts & Features Accordions */}
        <Text style={[styles.heading, { color: colors.inkPrimary }]}>
          Facts &amp; features
        </Text>

        <View
          style={[
            styles.accordionGroup,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderHairline,
            },
          ]}
        >
          {sections.map((section, sIdx) => {
            const isOpen = Boolean(openIds[section.id]);
            return (
              <View
                key={section.id}
                style={
                  sIdx > 0
                    ? { borderTopWidth: 1, borderTopColor: colors.borderHairline }
                    : undefined
                }
              >
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={() => toggleSection(section.id)}
                  style={styles.accordionHeader}
                >
                  <View style={styles.accordionTitleLeft}>
                    <Ionicons
                      name={section.icon as any}
                      size={17}
                      color={colors.inkPrimary}
                    />
                    <Text style={[styles.accordionTitle, { color: colors.inkPrimary }]}>
                      {section.title}
                    </Text>
                  </View>
                  <Ionicons
                    name={isOpen ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={colors.inkSecondary}
                  />
                </TouchableOpacity>

                {isOpen && (
                  <View
                    style={[
                      styles.rowsContainer,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    {section.rows.map((row, rIdx) => (
                      <View
                        key={`${section.id}-r-${rIdx}`}
                        style={[
                          styles.factRow,
                          rIdx > 0 && {
                            borderTopWidth: 1,
                            borderTopColor: colors.borderHairline,
                          },
                        ]}
                      >
                        <Text style={[styles.factLabel, { color: colors.inkSecondary }]}>
                          {row.label}
                        </Text>
                        <Text style={[styles.factValue, { color: colors.inkPrimary }]}>
                          {row.value}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>
    );
  }
);

PropertyFactsAccordion.displayName = 'PropertyFactsAccordion';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  essentialsBlock: {
    marginBottom: 22,
  },
  subHeading: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 10,
  },
  essentialsRow: {
    gap: 9,
  },
  essentialCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  essentialLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  essentialBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  essentialStatus: {
    fontSize: 11,
    fontWeight: '700',
  },
  heading: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
    marginBottom: 12,
  },
  accordionGroup: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  accordionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  accordionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowsContainer: {
    paddingHorizontal: 15,
    paddingVertical: 4,
  },
  factRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  factLabel: {
    fontSize: 12.5,
    fontWeight: '500',
    flex: 1,
  },
  factValue: {
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
});
