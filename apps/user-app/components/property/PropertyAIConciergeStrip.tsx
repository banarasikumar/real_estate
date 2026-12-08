import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { EnrichedPropertyDetails } from '../../types/propertyDetails';
import {
  estimateIndianClosingCosts,
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertyAIConciergeStripProps {
  property: EnrichedPropertyDetails;
  currency: DisplayCurrency;
  onAskAdvisor: (prefillPrompt: string) => void;
}

interface PromptItem {
  id: string;
  label: string;
  answer: string;
  chatDraft: string;
}

export const PropertyAIConciergeStrip = React.memo<PropertyAIConciergeStripProps>(
  ({ property, currency, onAskAdvisor }) => {
    const { colors } = useAppTheme();
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const isRent = property.list_type === 'RENT';

    const prompts: PromptItem[] = useMemo(() => {
      const closing = estimateIndianClosingCosts(property.price, property.state || property.city, false);
      const nearestCommute = property.commutePresets[0];
      if (isRent) {
        const deposit = property.price * 3;
        return [
          {
            id: 'movein',
            label: 'Total move-in cost?',
            answer: `Approx. ${formatPriceInCurrency(deposit + property.price, currency)} upfront (3-month refundable deposit ${formatPriceInCurrency(deposit, currency)} + 1st month rent). Zero platform brokerage.`,
            chatDraft: `Hi ${property.agent.name.split(' ')[0]}, could you confirm the exact security deposit and move-in charges for ${property.title}?`,
          },
          {
            id: 'pets',
            label: 'Are pets & families allowed?',
            answer: `${property.livingEssentials.map((e) => `${e.label}: ${e.status}`).join(' · ')}.`,
            chatDraft: `Hi, I wanted to confirm pet and lease rules for ${property.title}.`,
          },
          {
            id: 'commute',
            label: 'Nearest metro & hub?',
            answer: nearestCommute
              ? `${nearestCommute.label} is ${nearestCommute.distanceKm} away (~${nearestCommute.driveMin} min drive / ${nearestCommute.transitMin} min transit). Walk Score: ${property.neighborhood.walkScore}/100.`
              : property.neighborhood.transitDescription,
            chatDraft: `Hi, what is the daily commute like from ${property.title} to nearby metro/business hubs?`,
          },
          {
            id: 'carpet',
            label: 'Carpet vs Super area?',
            answer: `RERA Carpet Area is ${property.carpetAreaSqft.toLocaleString('en-IN')} sq.ft. out of ${property.superBuiltUpAreaSqft.toLocaleString('en-IN')} sq.ft. super built-up (~${Math.round((property.carpetAreaSqft / Math.max(1, property.superBuiltUpAreaSqft)) * 100)}% efficiency).`,
            chatDraft: `Hi, could you share the floor plan with room dimensions for ${property.title}?`,
          },
        ];
      }

      return [
        {
          id: 'stamp',
          label: 'Total cost with Stamp Duty?',
          answer: `${closing.stateLabel} estimate: Stamp Duty (${closing.stampDutyRatePct}%) ${formatPriceInCurrency(closing.stampDutyAmount, currency, undefined, true)} + Reg. ${formatPriceInCurrency(closing.registrationFee, currency, undefined, true)} → All-in ${formatPriceInCurrency(closing.totalAllInCost, currency, undefined, true)}.`,
          chatDraft: `Hi ${property.agent.name.split(' ')[0]}, can you share the all-inclusive cost sheet with stamp duty & floor rise for ${property.title}?`,
        },
        {
          id: 'carpet',
          label: 'Carpet vs Super Built-up?',
          answer: `RERA Carpet Area is ${property.carpetAreaSqft.toLocaleString('en-IN')} sq.ft. (Built-up ${property.builtUpAreaSqft.toLocaleString('en-IN')} sq.ft. · Super Built-up ${property.superBuiltUpAreaSqft.toLocaleString('en-IN')} sq.ft.).`,
          chatDraft: `Hi, please share the exact RERA carpet area breakup and floor plan for ${property.title}.`,
        },
        {
          id: 'rera',
          label: 'RERA & OC status?',
          answer: `${property.reraId} · ${property.ownershipType}. ${property.societyInsights.ocStatus}.`,
          chatDraft: `Hi, could you share the RERA registration and Occupancy Certificate copy for ${property.title}?`,
        },
        {
          id: 'commute',
          label: 'Commute & metro access?',
          answer: nearestCommute
            ? `${nearestCommute.label} is ${nearestCommute.distanceKm} (~${nearestCommute.driveMin} min drive / ${nearestCommute.transitMin} min metro). Transit Score: ${property.neighborhood.transitScore}/100.`
            : property.neighborhood.transitDescription,
          chatDraft: `Hi, how is the metro and airport connectivity around ${property.title}?`,
        },
      ];
    }, [property, currency, isRent]);

    const activePrompt = prompts.find((p) => p.id === selectedId) || null;

    return (
      <View style={styles.wrapper}>
        <View style={styles.headerRow}>
          <Ionicons name="sparkles" size={14} color={colors.brandPrimary} />
          <Text style={[styles.headerText, { color: colors.inkPrimary }]}>
            Try asking about
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {prompts.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.8}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSelectedId((prev) => (prev === item.id ? null : item.id));
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected ? colors.brandSoft : colors.surface,
                    borderColor: isSelected ? colors.brandPrimary : colors.borderHairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: isSelected ? colors.brandPrimary : colors.inkPrimary },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {activePrompt && (
          <View
            style={[
              styles.answerCard,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderHairline,
              },
            ]}
          >
            <Text style={[styles.answerText, { color: colors.inkPrimary }]}>
              {activePrompt.answer}
            </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                triggerSelectionHaptic();
                onAskAdvisor(activePrompt.chatDraft);
              }}
              style={styles.askAdvisorLink}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={13}
                color={colors.brandPrimary}
              />
              <Text style={[styles.askAdvisorText, { color: colors.brandPrimary }]}>
                Ask {property.agent.name.split(' ')[0]} in live chat
              </Text>
              <Ionicons name="chevron-forward" size={13} color={colors.brandPrimary} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }
);

PropertyAIConciergeStrip.displayName = 'PropertyAIConciergeStrip';

const styles = StyleSheet.create({
  wrapper: {
    paddingTop: 14,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  headerText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  chipsRow: {
    paddingHorizontal: 20,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  answerCard: {
    marginHorizontal: 20,
    marginTop: 12,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  answerText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  askAdvisorLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  askAdvisorText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
